"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import { notifyOrgUsers } from "@/lib/bms/notifications";
import type { CrmOpportunity, OpportunityStage } from "@/lib/bms/types";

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
    const { data, error } = await supabase
      .from("crm_opportunities")
      .insert({
        organization_id: ctx.organizationId,
        title: parsed.data.title.trim(),
        cliente_id: parsed.data.cliente_id || null,
        stage: parsed.data.stage,
        estimated_amount: parsed.data.estimated_amount,
        expected_close_date: parsed.data.expected_close_date || null,
        owner_id: parsed.data.owner_id || ctx.userId,
        notes: parsed.data.notes?.trim() || null,
      })
      .select("*")
      .single();

    if (error) return { error: error.message };

    await notifyOrgUsers({
      organizationId: ctx.organizationId,
      module: "clients",
      title: "Nueva oportunidad en pipeline",
      message: `${parsed.data.title.trim()} (${parsed.data.stage})`,
      actionUrl: "/kore/pipeline",
      excludeUserId: ctx.userId,
    });

    revalidatePath("/kore/pipeline");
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

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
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

    const { error } = await supabase
      .from("crm_opportunities")
      .update(patch)
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };

    if (raw.stage) {
      await notifyOrgUsers({
        organizationId: ctx.organizationId,
        module: "clients",
        title: "Oportunidad actualizada",
        message: `Movida a etapa: ${raw.stage}`,
        actionUrl: "/kore/pipeline",
        excludeUserId: ctx.userId,
      });
    }

    revalidatePath("/kore/pipeline");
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
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar.",
    };
  }
}
