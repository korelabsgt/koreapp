"use server";

import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import type {
  BmsNotification,
  DashboardKpiData,
  MilestoneStatus,
  PaymentPlanStatus,
} from "@/lib/bms/types";

export async function getDashboardSummary(): Promise<DashboardKpiData | null> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const today = now.toISOString().split("T")[0];

    const [
      { data: ingresosMes },
      { data: gastosMes },
      { data: pendingPlans },
      { data: milestones },
      { data: proyectos },
      { data: ultimosGastos },
      { data: alertas },
    ] = await Promise.all([
      supabase
        .from("pro_ingresos")
        .select("monto, estado, fecha")
        .eq("organization_id", ctx.organizationId)
        .gte("fecha", monthStart),
      supabase
        .from("pro_gastos")
        .select("monto, estado, fecha")
        .eq("organization_id", ctx.organizationId)
        .gte("fecha", monthStart),
      supabase
        .from("payment_plans")
        .select("id, concept, amount, due_date, status, proyecto_id, proyecto:proyectos(nombre)")
        .eq("organization_id", ctx.organizationId)
        .neq("status", "Pagado")
        .order("due_date", { ascending: true }),
      supabase
        .from("project_milestones")
        .select("id, title, due_date, status, proyecto_id, proyecto:proyectos(nombre)")
        .eq("organization_id", ctx.organizationId)
        .neq("status", "Completado")
        .order("due_date", { ascending: true })
        .limit(5),
      supabase
        .from("proyectos")
        .select("id, nombre, estado, valor, fecha_entrega")
        .eq("organization_id", ctx.organizationId)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("pro_gastos")
        .select("id, tipo, descripcion, proveedor, monto, fecha, es_deducible")
        .eq("organization_id", ctx.organizationId)
        .neq("estado", "anulado")
        .order("fecha", { ascending: false })
        .limit(5),
      supabase
        .from("notifications")
        .select("*")
        .eq("organization_id", ctx.organizationId)
        .eq("user_id", ctx.userId)
        .eq("is_read", false)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    const cobradoMes = (ingresosMes || []).reduce((acc, row) => {
      if ((row as { estado?: string | null }).estado === "anulado") return acc;
      return acc + (Number(row.monto) || 0);
    }, 0);

    const totalGastosMes = (gastosMes || []).reduce((acc, row) => {
      if ((row as { estado?: string | null }).estado === "anulado") return acc;
      return acc + (Number(row.monto) || 0);
    }, 0);

    let porCobrarTotal = 0;
    let porCobrarVencido = 0;
    const proximosCobros = ((pendingPlans || []) as unknown as Array<{
      id: string;
      concept: string;
      amount: number;
      due_date: string;
      status: PaymentPlanStatus;
      proyecto_id: string;
      proyecto?: { nombre?: string } | Array<{ nombre?: string }> | null;
    }>).map((p) => {
      const amt = Number(p.amount) || 0;
      const isOverdue = Boolean(p.due_date && p.due_date < today);
      porCobrarTotal += amt;
      if (isOverdue) porCobrarVencido += amt;
      const pr = Array.isArray(p.proyecto) ? p.proyecto[0] : p.proyecto;
      return {
        id: p.id,
        concept: p.concept,
        amount: amt,
        due_date: p.due_date,
        status: (isOverdue ? "Vencido" : "Pendiente") as PaymentPlanStatus,
        proyecto_id: p.proyecto_id,
        proyecto_nombre: pr?.nombre || "Proyecto",
      };
    });

    const proximosEntregables = ((milestones || []) as unknown as Array<{
      id: string;
      title: string;
      due_date: string | null;
      status: MilestoneStatus;
      proyecto_id: string;
      proyecto?: { nombre?: string } | Array<{ nombre?: string }> | null;
    }>).map((m) => {
      const pr = Array.isArray(m.proyecto) ? m.proyecto[0] : m.proyecto;
      return {
        id: m.id,
        title: m.title,
        due_date: m.due_date,
        status: m.status,
        proyecto_id: m.proyecto_id,
        proyecto_nombre: pr?.nombre || "Proyecto",
      };
    });

    return {
      currency: ctx.organization.currency || "GTQ",
      cobradoMes,
      porCobrarTotal,
      porCobrarVencido,
      gastosMes: totalGastosMes,
      utilidadNetaMes: cobradoMes - totalGastosMes,
      proximosCobros: proximosCobros.slice(0, 5),
      proximosEntregables,
      proyectosActivos: (proyectos || []).map((p) => ({
        ...p,
        valor: Number(p.valor) || 0,
      })),
      ultimosGastos: (ultimosGastos || []).map((g) => ({
        ...g,
        monto: Number(g.monto) || 0,
        es_deducible: Boolean(g.es_deducible),
      })),
      alertasRecientes: (alertas || []) as BmsNotification[],
    };
  } catch (err) {
    console.error("Error cargando resumen dashboard:", err);
    return null;
  }
}
