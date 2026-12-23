"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import { getBmsSignedUrl } from "@/lib/bms/storage";
import { notifyOrgUsers } from "@/lib/bms/notifications";
import type { BmsExpense } from "@/lib/bms/types";

const expenseSchema = z.object({
  fecha: z.string().min(1, "La fecha es requerida"),
  monto: z.coerce.number().positive("El monto debe ser mayor a 0"),
  tipo: z.string().min(1, "La categoría es requerida"),
  proveedor: z.string().optional().or(z.literal("")),
  descripcion: z.string().min(2, "La descripción es requerida"),
  metodo_pago: z.string().default("Transferencia"),
  es_deducible: z.boolean().default(false),
  proyecto_id: z.string().optional().or(z.literal("")),
  comprobante_url: z.string().optional().or(z.literal("")),
});

export async function getBmsExpenses(): Promise<BmsExpense[]> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("pro_gastos")
    .select("*, proyecto:proyectos(id, nombre)")
    .eq("organization_id", ctx.organizationId)
    .neq("estado", "anulado")
    .order("fecha", { ascending: false });

  if (error) {
    console.error("Error cargando gastos:", error);
    return [];
  }

  return ((data || []) as unknown as BmsExpense[]).map((g) => ({
    ...g,
    monto: Number(g.monto) || 0,
    es_deducible: Boolean(g.es_deducible),
  }));
}

export async function createBmsExpense(
  raw: z.infer<typeof expenseSchema>,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext({ requireAdmin: true });
    const parsed = expenseSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const receiptPath = parsed.data.comprobante_url?.trim() || null;
    if (receiptPath && !ctx.isSuperAdmin && !receiptPath.startsWith(`${ctx.organizationId}/`)) {
      return { error: "Ruta de factura no autorizada." };
    }

    const supabase = await createClient();
    const { error } = await supabase.from("pro_gastos").insert({
      organization_id: ctx.organizationId,
      fecha: new Date(`${parsed.data.fecha}T12:00:00`).toISOString(),
      monto: parsed.data.monto,
      tipo: parsed.data.tipo,
      proveedor: parsed.data.proveedor?.trim() || null,
      descripcion: parsed.data.descripcion.trim(),
      metodo_pago: parsed.data.metodo_pago,
      es_deducible: parsed.data.es_deducible,
      proyecto_id: parsed.data.proyecto_id || null,
      comprobante_url: receiptPath,
      usuario_id: ctx.userId,
      estado: "activo",
    });

    if (error) return { error: error.message };

    await notifyOrgUsers({
      organizationId: ctx.organizationId,
      module: "expenses",
      title: `Nuevo gasto: ${parsed.data.tipo}`,
      message: `${parsed.data.descripcion.trim()} (${parsed.data.monto.toFixed(2)})`,
      actionUrl: "/kore/gastos",
      excludeUserId: ctx.userId,
      adminsOnly: true,
    });

    revalidatePath("/kore/gastos");
    revalidatePath("/kore/finanzas");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al registrar gasto.",
    };
  }
}

export async function updateBmsExpense(
  id: string,
  raw: z.infer<typeof expenseSchema>,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext({ requireAdmin: true });
    const parsed = expenseSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("pro_gastos")
      .update({
        fecha: new Date(`${parsed.data.fecha}T12:00:00`).toISOString(),
        monto: parsed.data.monto,
        tipo: parsed.data.tipo,
        proveedor: parsed.data.proveedor?.trim() || null,
        descripcion: parsed.data.descripcion.trim(),
        metodo_pago: parsed.data.metodo_pago,
        es_deducible: parsed.data.es_deducible,
        proyecto_id: parsed.data.proyecto_id || null,
        comprobante_url: parsed.data.comprobante_url?.trim() || null,
      })
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath("/kore/gastos");
    revalidatePath("/kore/finanzas");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al actualizar gasto.",
    };
  }
}

export async function deleteBmsExpense(
  id: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext({ requireAdmin: true });
    const supabase = await createClient();
    const { error } = await supabase
      .from("pro_gastos")
      .delete()
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath("/kore/gastos");
    revalidatePath("/kore/finanzas");
    revalidatePath("/kore");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar gasto.",
    };
  }
}

export async function openExpenseReceipt(
  path: string,
): Promise<{ url?: string; error?: string }> {
  return getBmsSignedUrl(path, 3600);
}
