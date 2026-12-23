"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import { getBmsSignedUrl } from "@/lib/bms/storage";
import { notifyOrgUsers } from "@/lib/bms/notifications";
import type {
  PaymentMethod,
  PaymentPlan,
  PaymentPlanStatus,
} from "@/lib/bms/types";

const createPlanSchema = z.object({
  proyecto_id: z.string().uuid("Selecciona un proyecto válido"),
  concept: z.string().min(2, "El concepto es requerido"),
  amount: z.coerce.number().positive("El monto debe ser mayor a 0"),
  due_date: z.string().min(1, "La fecha de vencimiento es requerida"),
  notes: z.string().optional().or(z.literal("")),
});

const markPaidSchema = z.object({
  paid_at: z.string().min(1, "La fecha de pago es requerida"),
  payment_method: z.enum(["Transferencia", "Depósito", "Efectivo"]),
  reference_number: z.string().optional().or(z.literal("")),
  receipt_path: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
});

function computeStatus(
  status: string,
  dueDate: string,
): PaymentPlanStatus {
  if (status === "Pagado") return "Pagado";
  const today = new Date().toISOString().split("T")[0];
  if (dueDate && dueDate < today) return "Vencido";
  return "Pendiente";
}

export async function getPaymentPlans(): Promise<PaymentPlan[]> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("payment_plans")
    .select(
      "*, proyecto:proyectos(id, nombre, cliente:pro_clientes(id, nombre))",
    )
    .eq("organization_id", ctx.organizationId)
    .order("due_date", { ascending: true });

  if (error) {
    console.error("Error cargando plan de pagos:", error);
    return [];
  }

  return ((data || []) as unknown as Array<PaymentPlan & { status: PaymentPlanStatus }>).map(
    (row) => ({
      ...row,
      amount: Number(row.amount) || 0,
      computed_status: computeStatus(row.status, row.due_date),
    }),
  );
}

export async function getProjectsForBilling(): Promise<
  Array<{ id: string; nombre: string; valor: number }>
> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();
  const { data } = await supabase
    .from("proyectos")
    .select("id, nombre, valor")
    .eq("organization_id", ctx.organizationId)
    .order("nombre", { ascending: true });

  return ((data || []) as Array<{ id: string; nombre: string; valor: number }>).map(
    (p) => ({
      ...p,
      valor: Number(p.valor) || 0,
    }),
  );
}

export async function createPaymentPlan(
  raw: z.infer<typeof createPlanSchema>,
): Promise<{ data?: PaymentPlan; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = createPlanSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("payment_plans")
      .insert({
        organization_id: ctx.organizationId,
        proyecto_id: parsed.data.proyecto_id,
        concept: parsed.data.concept.trim(),
        amount: parsed.data.amount,
        due_date: parsed.data.due_date,
        status: "Pendiente",
        notes: parsed.data.notes?.trim() || null,
        created_by: ctx.userId,
      })
      .select("*")
      .single();

    if (error) return { error: error.message };

    revalidatePath("/kore/finanzas");
    revalidatePath("/kore");
    return { data: data as PaymentPlan };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al crear cobro.",
    };
  }
}

export async function createSplit5050Plan(input: {
  proyecto_id: string;
  total: number;
  first_due_date: string;
  second_due_date: string;
}): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    if (!input.proyecto_id || input.total <= 0) {
      return { error: "Selecciona un proyecto con monto mayor a 0." };
    }
    const half = Math.round((input.total / 2) * 100) / 100;
    const remainder = Math.round((input.total - half) * 100) / 100;

    const supabase = await createClient();
    const { error } = await supabase.from("payment_plans").insert([
      {
        organization_id: ctx.organizationId,
        proyecto_id: input.proyecto_id,
        concept: "Anticipo 50%",
        amount: half,
        due_date: input.first_due_date,
        status: "Pendiente",
        created_by: ctx.userId,
      },
      {
        organization_id: ctx.organizationId,
        proyecto_id: input.proyecto_id,
        concept: "Saldo contra entrega 50%",
        amount: remainder,
        due_date: input.second_due_date,
        status: "Pendiente",
        created_by: ctx.userId,
      },
    ]);

    if (error) return { error: error.message };
    revalidatePath("/kore/finanzas");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error creando plan 50/50.",
    };
  }
}

export async function markPaymentPlanPaid(
  planId: string,
  raw: {
    paid_at: string;
    payment_method: PaymentMethod;
    reference_number?: string;
    receipt_path?: string;
    notes?: string;
  },
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = markPaidSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const { data: plan, error: fetchErr } = await supabase
      .from("payment_plans")
      .select("id, proyecto_id, concept, amount, status")
      .eq("id", planId)
      .eq("organization_id", ctx.organizationId)
      .single();

    if (fetchErr || !plan) {
      return { error: "Registro de cobro no encontrado." };
    }

    const receiptPath = parsed.data.receipt_path?.trim() || null;
    if (receiptPath && !ctx.isSuperAdmin && !receiptPath.startsWith(`${ctx.organizationId}/`)) {
      return { error: "Ruta de comprobante no autorizada." };
    }

    const { error: updErr } = await supabase
      .from("payment_plans")
      .update({
        status: "Pagado",
        paid_at: new Date(parsed.data.paid_at).toISOString(),
        payment_method: parsed.data.payment_method,
        reference_number: parsed.data.reference_number?.trim() || null,
        receipt_path: receiptPath,
        notes: parsed.data.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", planId)
      .eq("organization_id", ctx.organizationId);

    if (updErr) return { error: updErr.message };

    // Registrar también en pro_ingresos para flujo de caja y KPIs
    await supabase.from("pro_ingresos").insert({
      organization_id: ctx.organizationId,
      proyecto_id: plan.proyecto_id,
      categoria: "Cobro de proyecto",
      descripcion: `${plan.concept}${parsed.data.reference_number ? ` · Ref: ${parsed.data.reference_number}` : ""}`,
      monto: Number(plan.amount) || 0,
      fecha: new Date(parsed.data.paid_at).toISOString(),
      usuario_id: ctx.userId,
      metodo_pago: parsed.data.payment_method,
      referencia: parsed.data.reference_number?.trim() || null,
      comprobante_url: receiptPath,
      estado: "activo",
    });

    await notifyOrgUsers({
      organizationId: ctx.organizationId,
      module: "finance",
      title: `Cobro recibido: ${plan.concept}`,
      message: `Registrado vía ${parsed.data.payment_method} (${Number(plan.amount).toFixed(2)}).`,
      actionUrl: "/kore/finanzas",
      excludeUserId: ctx.userId,
    });

    revalidatePath("/kore/finanzas");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error registrando pago.",
    };
  }
}

export async function deletePaymentPlan(
  planId: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const { error } = await supabase
      .from("payment_plans")
      .delete()
      .eq("id", planId)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath("/kore/finanzas");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar cobro.",
    };
  }
}

export async function openPaymentReceipt(
  path: string,
): Promise<{ url?: string; error?: string }> {
  return getBmsSignedUrl(path, 3600);
}
