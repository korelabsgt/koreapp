"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import { notifyOrgUsers } from "@/lib/bms/notifications";
import type {
  CrmOpportunity,
  OpportunityActivityEntry,
  OpportunityStage,
} from "@/lib/bms/types";

function isMissingColumnError(
  err: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!err) return false;
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    /stage_changed_at|activity_log/i.test(err.message || "")
  );
}

const STAGE_LABELS: Record<OpportunityStage, string> = {
  Prospecto: "Interesado",
  "Propuesta enviada": "Cotizado",
  Negociación: "En pláticas",
  Ganado: "Aceptado",
  Perdido: "Descartado",
};

const ACTIVE_FOLLOWUP_STAGES: ReadonlySet<OpportunityStage> = new Set([
  "Prospecto",
  "Propuesta enviada",
  "Negociación",
]);

function getFiveBusinessDaysFromTodayGT(): string {
  const gtToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()); // YYYY-MM-DD
  const date = new Date(`${gtToday}T12:00:00Z`);
  let added = 0;
  while (added < 5) {
    date.setUTCDate(date.getUTCDate() + 1);
    const day = date.getUTCDay();
    if (day !== 0 && day !== 6) added += 1;
  }
  return date.toISOString().slice(0, 10);
}

const followUpSchema = z.object({
  next_followup_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Selecciona una fecha válida"),
  note: z.string().max(1000).optional().or(z.literal("")),
});

const opportunitySchema = z.object({
  title: z.string().min(2, "El título es requerido"),
  cliente_id: z.string().optional().or(z.literal("")),
  stage: z.enum([
    "Prospecto",
    "Propuesta enviada",
    "Negociación",
    "Ganado",
    "Perdido",
  ]),
  estimated_amount: z.coerce.number().min(0, "Monto inválido"),
  expected_close_date: z.string().optional().or(z.literal("")),
  owner_id: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
});

export async function getOpportunities(): Promise<CrmOpportunity[]> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("crm_opportunities")
    .select(
      "*, cliente:pro_clientes(id, nombre), owner:profiles(id, nombre)",
    )
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error obteniendo oportunidades:", error);
    return [];
  }

  return ((data || []) as unknown as CrmOpportunity[]).map((row) => ({
    ...row,
    estimated_amount: Number(row.estimated_amount) || 0,
    stage_changed_at: row.stage_changed_at || row.updated_at || row.created_at,
    activity_log: Array.isArray(row.activity_log) ? row.activity_log : [],
  }));
}

export async function getPipelineCatalogs(): Promise<{
  clientes: Array<{ id: string; nombre: string }>;
  members: Array<{ id: string; nombre: string | null }>;
}> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();

  const [{ data: clientes }, { data: members }] = await Promise.all([
    supabase
      .from("pro_clientes")
      .select("id, nombre")
      .eq("organization_id", ctx.organizationId)
      .order("nombre", { ascending: true }),
    supabase
      .from("profiles")
      .select("id, nombre")
      .eq("organization_id", ctx.organizationId)
      .neq("activo", false)
      .order("nombre", { ascending: true }),
  ]);

  return {
    clientes: (clientes || []) as Array<{ id: string; nombre: string }>,
    members: (members || []) as Array<{ id: string; nombre: string | null }>,
  };
}

export async function createOpportunity(
  raw: z.infer<typeof opportunitySchema>,
): Promise<{ data?: CrmOpportunity; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = opportunitySchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const nowIso = new Date().toISOString();
    const actorName = ctx.profile?.nombre || ctx.profile?.email || "Usuario";

    const initialEntry: OpportunityActivityEntry = {
      id: randomUUID(),
      type: "created",
      at: nowIso,
      user_id: ctx.userId,
      user_name: actorName,
      to_stage: parsed.data.stage,
      note: "Oportunidad creada",
    };

    const basePayload = {
      organization_id: ctx.organizationId,
      title: parsed.data.title.trim(),
      cliente_id: parsed.data.cliente_id || null,
      stage: parsed.data.stage,
      estimated_amount: parsed.data.estimated_amount,
      expected_close_date: parsed.data.expected_close_date || null,
      owner_id: parsed.data.owner_id || ctx.userId,
      notes: parsed.data.notes?.trim() || null,
    };

    let { data, error } = await supabase
      .from("crm_opportunities")
      .insert({
        ...basePayload,
        stage_changed_at: nowIso,
        activity_log: [initialEntry],
      })
      .select("*")
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await supabase
        .from("crm_opportunities")
        .insert(basePayload)
        .select("*")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) return { error: error.message };

    await notifyOrgUsers({
      organizationId: ctx.organizationId,
      module: "clients",
      title: "Nueva venta registrada",
      message: `${parsed.data.title.trim()} (${STAGE_LABELS[parsed.data.stage]})`,
      actionUrl: "/kore/comercial?tab=ventas",
      excludeUserId: ctx.userId,
    });

    revalidatePath("/kore/pipeline");
    revalidatePath("/kore/comercial");
    return { data: data as CrmOpportunity };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al crear oportunidad.",
    };
  }
}

export async function updateOpportunity(
  id: string,
  raw: Partial<z.infer<typeof opportunitySchema>>,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const nowIso = new Date().toISOString();
    const actorName = ctx.profile?.nombre || ctx.profile?.email || "Usuario";

    type ExistingOppRow = {
      id: string;
      title: string;
      cliente_id: string | null;
      stage: OpportunityStage;
      estimated_amount: number;
      expected_close_date: string | null;
      owner_id: string | null;
      notes: string | null;
      activity_log?: OpportunityActivityEntry[] | null;
    };

    let existing: ExistingOppRow | null = null;
    const existingRes = await supabase
      .from("crm_opportunities")
      .select(
        "id, title, cliente_id, stage, estimated_amount, expected_close_date, owner_id, notes, activity_log",
      )
      .eq("id", id)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle();

    if (existingRes.error && isMissingColumnError(existingRes.error)) {
      const fallbackExisting = await supabase
        .from("crm_opportunities")
        .select(
          "id, title, cliente_id, stage, estimated_amount, expected_close_date, owner_id, notes",
        )
        .eq("id", id)
        .eq("organization_id", ctx.organizationId)
        .maybeSingle();
      existing = (fallbackExisting.data as unknown as ExistingOppRow) ?? null;
    } else {
      existing = (existingRes.data as unknown as ExistingOppRow) ?? null;
    }

    const patch: Record<string, unknown> = {
      updated_at: nowIso,
    };
    if (raw.title !== undefined) patch.title = raw.title.trim();
    if (raw.cliente_id !== undefined) patch.cliente_id = raw.cliente_id || null;
    if (raw.stage !== undefined) patch.stage = raw.stage;
    if (raw.estimated_amount !== undefined) patch.estimated_amount = raw.estimated_amount;
    if (raw.expected_close_date !== undefined) {
      patch.expected_close_date = raw.expected_close_date || null;
    }
    if (raw.owner_id !== undefined) patch.owner_id = raw.owner_id || null;
    if (raw.notes !== undefined) patch.notes = raw.notes?.trim() || null;

    const existingLog: OpportunityActivityEntry[] = Array.isArray(existing?.activity_log)
      ? existing.activity_log
      : [];

    if (raw.stage !== undefined && existing && raw.stage !== existing.stage) {
      patch.stage_changed_at = nowIso;
      const shouldScheduleFollowUp = ACTIVE_FOLLOWUP_STAGES.has(raw.stage);
      const nextFollowUp = shouldScheduleFollowUp
        ? raw.expected_close_date || getFiveBusinessDaysFromTodayGT()
        : null;
      if (shouldScheduleFollowUp && nextFollowUp) {
        patch.expected_close_date = nextFollowUp;
      }
      const entry: OpportunityActivityEntry = {
        id: randomUUID(),
        type: "stage_change",
        at: nowIso,
        user_id: ctx.userId,
        user_name: actorName,
        from_stage: existing.stage,
        to_stage: raw.stage,
        next_followup_date: nextFollowUp,
        note: "Cambio de etapa",
      };
      patch.activity_log = [...existingLog, entry];
    } else if (existing) {
      const changedFields: string[] = [];
      if (raw.title !== undefined && raw.title.trim() !== existing.title) {
        changedFields.push("título");
      }
      if (
        raw.cliente_id !== undefined &&
        (raw.cliente_id || null) !== (existing.cliente_id || null)
      ) {
        changedFields.push("cliente");
      }
      if (
        raw.estimated_amount !== undefined &&
        Number(raw.estimated_amount) !== Number(existing.estimated_amount)
      ) {
        changedFields.push("monto");
      }
      if (
        raw.expected_close_date !== undefined &&
        (raw.expected_close_date || null) !== (existing.expected_close_date || null)
      ) {
        changedFields.push("seguimiento");
      }
      if (
        raw.owner_id !== undefined &&
        (raw.owner_id || null) !== (existing.owner_id || null)
      ) {
        changedFields.push("responsable");
      }
      if (
        raw.notes !== undefined &&
        (raw.notes?.trim() || null) !== (existing.notes || null)
      ) {
        changedFields.push("notas");
      }

      if (changedFields.length > 0) {
        const entry: OpportunityActivityEntry = {
          id: randomUUID(),
          type: "updated",
          at: nowIso,
          user_id: ctx.userId,
          user_name: actorName,
          to_stage: existing.stage,
          note: `Actualizó ${changedFields.join(", ")}`,
        };
        patch.activity_log = [...existingLog, entry];
      }
    }

    let { error } = await supabase
      .from("crm_opportunities")
      .update(patch)
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error && isMissingColumnError(error)) {
      const fallbackPatch = { ...patch };
      delete fallbackPatch.stage_changed_at;
      delete fallbackPatch.activity_log;
      const retry = await supabase
        .from("crm_opportunities")
        .update(fallbackPatch)
        .eq("id", id)
        .eq("organization_id", ctx.organizationId);
      error = retry.error;
    }

    if (error) return { error: error.message };

    if (raw.stage) {
      await notifyOrgUsers({
        organizationId: ctx.organizationId,
        module: "clients",
        title: "Venta actualizada",
        message: `Movida a: ${STAGE_LABELS[raw.stage]}`,
        actionUrl: "/kore/comercial?tab=ventas",
        excludeUserId: ctx.userId,
      });
    }

    revalidatePath("/kore/pipeline");
    revalidatePath("/kore/comercial");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al actualizar.",
    };
  }
}

export async function moveOpportunityStage(
  id: string,
  stage: OpportunityStage,
): Promise<{ success?: boolean; error?: string }> {
  return updateOpportunity(id, { stage });
}

export async function registerOpportunityFollowUp(
  id: string,
  raw: { next_followup_date: string; note?: string },
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = followUpSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const nowIso = new Date().toISOString();
    const actorName = ctx.profile?.nombre || ctx.profile?.email || "Usuario";

    type ExistingFollowUpRow = {
      id: string;
      title: string;
      stage: OpportunityStage;
      activity_log?: OpportunityActivityEntry[] | null;
    };

    let existing: ExistingFollowUpRow | null = null;
    const existingRes = await supabase
      .from("crm_opportunities")
      .select("id, title, stage, activity_log")
      .eq("id", id)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle();

    if (existingRes.error && isMissingColumnError(existingRes.error)) {
      const fallbackExisting = await supabase
        .from("crm_opportunities")
        .select("id, title, stage")
        .eq("id", id)
        .eq("organization_id", ctx.organizationId)
        .maybeSingle();
      existing = (fallbackExisting.data as unknown as ExistingFollowUpRow) ?? null;
    } else {
      existing = (existingRes.data as unknown as ExistingFollowUpRow) ?? null;
    }

    if (!existing) {
      return { error: "Oportunidad no encontrada." };
    }

    const existingLog: OpportunityActivityEntry[] = Array.isArray(existing.activity_log)
      ? existing.activity_log
      : [];

    const entry: OpportunityActivityEntry = {
      id: randomUUID(),
      type: "followup_call",
      at: nowIso,
      user_id: ctx.userId,
      user_name: actorName,
      to_stage: existing.stage,
      next_followup_date: parsed.data.next_followup_date,
      note: parsed.data.note?.trim() || "Llamada de seguimiento registrada",
    };

    const patch: Record<string, unknown> = {
      expected_close_date: parsed.data.next_followup_date,
      updated_at: nowIso,
      activity_log: [...existingLog, entry],
    };

    let { error } = await supabase
      .from("crm_opportunities")
      .update(patch)
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error && isMissingColumnError(error)) {
      const fallbackPatch = { ...patch };
      delete fallbackPatch.activity_log;
      const retry = await supabase
        .from("crm_opportunities")
        .update(fallbackPatch)
        .eq("id", id)
        .eq("organization_id", ctx.organizationId);
      error = retry.error;
    }

    if (error) return { error: error.message };

    revalidatePath("/kore/pipeline");
    revalidatePath("/kore/comercial");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Error al registrar seguimiento.",
    };
  }
}

export async function deleteOpportunity(
  id: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const { error } = await supabase
      .from("crm_opportunities")
      .delete()
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath("/kore/pipeline");
    revalidatePath("/kore/comercial");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar.",
    };
  }
}
