"use server";

import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import type {
  BmsNotification,
  CurrencyCode,
  DashboardKpiData,
  MilestoneStatus,
  PaymentPlanStatus,
} from "@/lib/bms/types";
import { formatCurrency } from "@/lib/bms/types";

export type CalendarEventCategory =
  | "cobro"
  | "proyecto"
  | "entrega"
  | "seguimiento";

export interface DashboardCalendarEvent {
  id: string;
  category: CalendarEventCategory;
  date: string; // YYYY-MM-DD
  title: string;
  subtitle: string;
  badge: string;
  meta: string;
  href: string;
}

export interface DashboardCalendarData {
  currency: CurrencyCode;
  events: DashboardCalendarEvent[];
}

function normalizeDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export async function getDashboardCalendarEvents(
  fromDate: string,
  toDate: string,
): Promise<DashboardCalendarData> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const currency: CurrencyCode = ctx.organization.currency || "GTQ";
    const today = new Date().toISOString().slice(0, 10);

    const fromTimestamp = `${fromDate}T00:00:00.000Z`;
    const toTimestamp = `${toDate}T23:59:59.999Z`;

    const role = (ctx.profile?.rol || "").toLowerCase();
    const isSuperOrAdmin = Boolean(
      ctx.isSuperAdmin || role === "super" || role === "admin",
    );

    const seguimientosQuery = supabase
      .from("crm_opportunities")
      .select(
        "id, title, stage, estimated_amount, expected_close_date, owner_id, cliente:pro_clientes(nombre), owner:profiles(nombre)",
      )
      .eq("organization_id", ctx.organizationId)
      .not("stage", "in", '("Ganado","Perdido")')
      .gte("expected_close_date", fromDate)
      .lte("expected_close_date", toDate)
      .order("expected_close_date", { ascending: true });

    if (!isSuperOrAdmin) {
      seguimientosQuery.eq("owner_id", ctx.userId);
    }

    const [
      { data: paymentPlans },
      { data: proyectosCreados },
      { data: proyectosEntregas },
      { data: seguimientos },
    ] = await Promise.all([
      supabase
        .from("payment_plans")
        .select(
          "id, concept, amount, due_date, status, proyecto_id, proyecto:proyectos(nombre)",
        )
        .eq("organization_id", ctx.organizationId)
        .gte("due_date", fromDate)
        .lte("due_date", toDate)
        .order("due_date", { ascending: true }),
      supabase
        .from("proyectos")
        .select("id, nombre, estado, valor, created_at")
        .eq("organization_id", ctx.organizationId)
        .gte("created_at", fromTimestamp)
        .lte("created_at", toTimestamp)
        .order("created_at", { ascending: true }),
      supabase
        .from("proyectos")
        .select("id, nombre, estado, valor, fecha_entrega")
        .eq("organization_id", ctx.organizationId)
        .gte("fecha_entrega", fromDate)
        .lte("fecha_entrega", toDate)
        .order("fecha_entrega", { ascending: true }),
      seguimientosQuery,
    ]);

    const events: DashboardCalendarEvent[] = [];

    for (const row of (paymentPlans || []) as unknown as Array<{
      id: string;
      concept: string;
      amount: number;
      due_date: string;
      status: PaymentPlanStatus;
      proyecto_id: string;
      proyecto?: { nombre?: string } | Array<{ nombre?: string }> | null;
    }>) {
      const dateKey = normalizeDateKey(row.due_date);
      if (!dateKey) continue;
      const pr = Array.isArray(row.proyecto) ? row.proyecto[0] : row.proyecto;
      const isOverdue = row.status !== "Pagado" && dateKey < today;
      const statusLabel = isOverdue ? "Vencido" : row.status;
      events.push({
        id: `cobro-${row.id}`,
        category: "cobro",
        date: dateKey,
        title: row.concept,
        subtitle: pr?.nombre || "Proyecto",
        badge: isOverdue ? "COBRO VENCIDO" : "COBRO",
        meta: `${formatCurrency(Number(row.amount) || 0, currency)} · ${statusLabel}`,
        href: `/kore/finanzas/cobros`,
      });
    }

    for (const row of (proyectosCreados || []) as unknown as Array<{
      id: string;
      nombre: string;
      estado: string;
      valor: number;
      created_at: string | null;
    }>) {
      const dateKey = normalizeDateKey(row.created_at);
      if (!dateKey) continue;
      events.push({
        id: `proyecto-${row.id}`,
        category: "proyecto",
        date: dateKey,
        title: row.nombre,
        subtitle: "Proyecto creado",
        badge: "PROYECTO",
        meta: row.estado || "En progreso",
        href: `/kore/proyectos/ver/${row.id}`,
      });
    }

    for (const row of (proyectosEntregas || []) as unknown as Array<{
      id: string;
      nombre: string;
      estado: string;
      valor: number;
      fecha_entrega: string | null;
    }>) {
      const dateKey = normalizeDateKey(row.fecha_entrega);
      if (!dateKey) continue;
      events.push({
        id: `entrega-${row.id}`,
        category: "entrega",
        date: dateKey,
        title: row.nombre,
        subtitle: "Fecha de entrega del proyecto",
        badge: "ENTREGA",
        meta: row.estado || "En progreso",
        href: `/kore/proyectos/ver/${row.id}`,
      });
    }

    for (const row of (seguimientos || []) as unknown as Array<{
      id: string;
      title: string;
      stage: string;
      estimated_amount: number;
      expected_close_date: string | null;
      owner_id: string | null;
      cliente?: { nombre?: string } | Array<{ nombre?: string }> | null;
      owner?: { nombre?: string | null } | Array<{ nombre?: string | null }> | null;
    }>) {
      const dateKey = normalizeDateKey(row.expected_close_date);
      if (!dateKey) continue;
      const cl = Array.isArray(row.cliente) ? row.cliente[0] : row.cliente;
      const ow = Array.isArray(row.owner) ? row.owner[0] : row.owner;
      const isOverdue = dateKey < today;
      events.push({
        id: `seguimiento-${row.id}`,
        category: "seguimiento",
        date: dateKey,
        title: row.title,
        subtitle: `${cl?.nombre || "Sin cliente"}${ow?.nombre ? ` · ${ow.nombre}` : ""}`,
        badge: isOverdue ? "SEGUIMIENTO VENCIDO" : "SEGUIMIENTO",
        meta: formatCurrency(Number(row.estimated_amount) || 0, currency),
        href: "/kore/comercial?tab=ventas",
      });
    }

    return { currency, events };
  } catch (err) {
    console.error("Error cargando eventos del calendario:", err);
    return { currency: "GTQ", events: [] };
  }
}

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
