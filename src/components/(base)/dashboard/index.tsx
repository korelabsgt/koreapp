"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  CalendarClock,
  ChevronRight,
  Clock,
  FolderKanban as FolderIcon,
  Receipt as ReceiptIcon,
  TrendingUp as TrendingIcon,
  Wallet,
} from "lucide-react";
import type { IconNode } from "lucide";
import {
  Banknote,
  Calendar,
  CalendarDays,
  ChartBar,
  CheckSquare,
  ClipboardList,
  Clock as ClockNode,
  DollarSign,
  FileSpreadsheet,
  FolderKanban,
  GitBranch,
  Inbox,
  ListChecks,
  Receipt,
  TrendingUp,
  User,
  UserRoundCheck,
  Users,
} from "lucide";

import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { MorphHoverIcon } from "@/components/ui/morph-hover-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { MODULE_LABELS, formatCurrency } from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import { getDashboardSummary } from "./bms-actions";

type ModuleFeature = {
  label: string;
  iconFrom: IconNode;
  iconTo: IconNode;
};

type ModuleConfig = {
  id: string;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  cta: string;
  icon: IconNode;
  iconActive: IconNode;
  href: string;
  features: ModuleFeature[];
  allowedRoles?: string[];
  requiresAdmin?: boolean;
};

const MODULES: ModuleConfig[] = [
  {
    id: "proyectos",
    title: "Proyectos",
    subtitle: "Gestión de",
    desc: "Fichas, hitos con avance automático, adjuntos y seguimiento de entrega.",
    badge: "Operación y entregables",
    cta: "Entrar a Proyectos",
    icon: FolderKanban,
    iconActive: ClipboardList,
    href: "/kore/proyectos",
    allowedRoles: ["super", "admin", "proyectos", "member"],
    features: [
      { label: "Hitos y entregables", iconFrom: CheckSquare, iconTo: ListChecks },
      { label: "Archivos y enlaces", iconFrom: FolderKanban, iconTo: ClipboardList },
      { label: "Control financiero", iconFrom: DollarSign, iconTo: TrendingUp },
    ],
  },
  {
    id: "clientes",
    title: "Clientes",
    subtitle: "CRM de",
    desc: "Directorio comercial con razón social, NIT, contacto y notas.",
    badge: "CRM comercial",
    cta: "Entrar a Clientes",
    icon: Users,
    iconActive: UserRoundCheck,
    href: "/kore/clientes",
    allowedRoles: ["super", "admin", "proyectos", "member"],
    features: [
      { label: "Directorio de clientes", iconFrom: Users, iconTo: UserRoundCheck },
      { label: "Contactos principales", iconFrom: User, iconTo: UserRoundCheck },
      { label: "Proyectos asociados", iconFrom: FolderKanban, iconTo: ClipboardList },
    ],
  },
  {
    id: "pipeline",
    title: "Pipeline",
    subtitle: "Tablero de",
    desc: "Oportunidades desde prospecto hasta propuesta enviada, negociación y cierre.",
    badge: "Ventas y cierre",
    cta: "Entrar a Pipeline",
    icon: GitBranch,
    iconActive: TrendingUp,
    href: "/kore/pipeline",
    allowedRoles: ["super", "admin", "proyectos", "member"],
    features: [
      { label: "Tablero de 5 etapas", iconFrom: GitBranch, iconTo: CheckSquare },
      { label: "Montos estimados", iconFrom: DollarSign, iconTo: TrendingUp },
      { label: "Responsable comercial", iconFrom: User, iconTo: UserRoundCheck },
    ],
  },
  {
    id: "cotizaciones",
    title: "Cotizaciones",
    subtitle: "Módulo de",
    desc: "Propuestas con ítems dinámicos, PDF descargable y conversión en un clic.",
    badge: "Propuestas y PDF",
    cta: "Entrar a Cotizaciones",
    icon: FileSpreadsheet,
    iconActive: ClipboardList,
    href: "/kore/cotizaciones",
    allowedRoles: ["super", "admin", "proyectos", "member"],
    features: [
      { label: "Ítems y descuentos", iconFrom: ListChecks, iconTo: CheckSquare },
      { label: "PDF con tu marca", iconFrom: FileSpreadsheet, iconTo: ClipboardList },
      { label: "Convertir a proyecto", iconFrom: TrendingUp, iconTo: FolderKanban },
    ],
  },
  {
    id: "finanzas",
    title: "Cobros y Finanzas",
    subtitle: "Módulo de",
    desc: "Plan de pagos, vencimientos, comprobantes y flujo de caja.",
    badge: "Cuentas por cobrar",
    cta: "Entrar a Cobros",
    icon: Banknote,
    iconActive: ChartBar,
    href: "/kore/finanzas",
    allowedRoles: ["super", "admin", "finanzas"],
    features: [
      { label: "Plan de pagos 50/50", iconFrom: DollarSign, iconTo: Banknote },
      { label: "Comprobantes en Storage", iconFrom: Receipt, iconTo: Banknote },
      { label: "Flujo de caja", iconFrom: ChartBar, iconTo: TrendingUp },
    ],
  },
  {
    id: "gastos",
    title: "Gastos",
    subtitle: "Control de",
    desc: "Facturas, categorías, deducibles y rentabilidad por proyecto.",
    badge: "Egresos y facturas",
    cta: "Entrar a Gastos",
    icon: Receipt,
    iconActive: Banknote,
    href: "/kore/gastos",
    allowedRoles: ["super", "admin", "finanzas"],
    features: [
      { label: "Facturas y recibos", iconFrom: Receipt, iconTo: ClipboardList },
      { label: "Control deducible", iconFrom: CheckSquare, iconTo: ListChecks },
      { label: "Rentabilidad por proyecto", iconFrom: TrendingUp, iconTo: ChartBar },
    ],
  },
  {
    id: "inbox",
    title: "Bandeja",
    subtitle: "Alertas y",
    desc: "Historial permanente de notificaciones por módulo y preferencias push.",
    badge: "Notificaciones",
    cta: "Entrar a Bandeja",
    icon: Inbox,
    iconActive: CalendarDays,
    href: "/kore/inbox",
    features: [
      { label: "Historial persistente", iconFrom: Inbox, iconTo: ClipboardList },
      { label: "Filtros por módulo", iconFrom: ListChecks, iconTo: CheckSquare },
      { label: "Web Push configurable", iconFrom: ClockNode, iconTo: CalendarDays },
    ],
  },
  {
    id: "calendario",
    title: "Calendario",
    subtitle: "Módulo de",
    desc: "Agenda, fechas clave y seguimiento de actividades del equipo.",
    badge: "Agenda y fechas",
    cta: "Entrar a Calendario",
    icon: Calendar,
    iconActive: CalendarDays,
    href: "/kore/calendario",
    allowedRoles: ["super", "admin", "proyectos", "finanzas", "member"],
    features: [
      { label: "Agenda del equipo", iconFrom: Calendar, iconTo: CalendarDays },
      { label: "Fechas clave y entregas", iconFrom: ClockNode, iconTo: CalendarDays },
      { label: "Seguimiento diario", iconFrom: ClipboardList, iconTo: CheckSquare },
    ],
  },
];

function DashboardModuleCardDesktop({
  mod,
  hovered,
  onHoverChange,
  onNavigate,
}: {
  mod: ModuleConfig;
  hovered: boolean;
  onHoverChange: (active: boolean) => void;
  onNavigate: (href: string) => void;
}) {
  return (
    <article
      id={`${mod.id}-card`}
      role="link"
      tabIndex={0}
      onClick={() => onNavigate(mod.href)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onNavigate(mod.href);
        }
      }}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      onFocus={() => onHoverChange(true)}
      onBlur={() => onHoverChange(false)}
      className="group flex h-full cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-primary/25 bg-white p-0 shadow-lg ring-1 ring-primary/15 transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-xl dark:bg-zinc-900"
    >
      <div className="bg-primary py-2 text-center text-[10px] font-black uppercase tracking-widest text-primary-foreground">
        {mod.badge}
      </div>

      <div className="flex h-full flex-col px-5 py-6">
        <div className="mb-5 flex flex-col gap-3">
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 transition-transform duration-300 group-hover:scale-110",
                hovered && "scale-110",
              )}
            >
              <MorphHoverIcon
                from={mod.icon}
                to={mod.iconActive}
                hovered={hovered}
                size={32}
                color="var(--primary)"
                spring="snappy"
              />
            </div>
            <h2 className="min-w-0 text-xl font-black leading-[1.08] text-foreground">
              {mod.subtitle}
              <br />
              <span className="text-primary">{mod.title}</span>
            </h2>
          </div>
          <p className="text-xs font-medium leading-snug text-muted-foreground">
            {mod.desc}
          </p>
        </div>

        <div
          className="pointer-events-none mb-5 w-full rounded-xl bg-primary py-2.5 text-center text-xs font-bold text-primary-foreground shadow-sm transition-opacity duration-300 group-hover:opacity-95"
          aria-hidden
        >
          {mod.cta}
        </div>

        <ul className="mt-auto w-full space-y-2.5">
          {mod.features.map((feature) => (
            <li
              key={feature.label}
              className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground"
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center text-primary">
                <MorphHoverIcon
                  from={feature.iconFrom}
                  to={feature.iconTo}
                  hovered={hovered}
                  size={15}
                  color="var(--primary)"
                  spring="snappy"
                />
              </span>
              {feature.label}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function DashboardModuleCardMobile({
  mod,
  onNavigate,
}: {
  mod: ModuleConfig;
  onNavigate: (href: string) => void;
}) {
  return (
    <article
      id={`${mod.id}-card-mobile`}
      role="link"
      tabIndex={0}
      onClick={() => onNavigate(mod.href)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onNavigate(mod.href);
        }
      }}
      className="flex cursor-pointer items-center gap-4 rounded-2xl border border-primary/25 bg-white p-4 shadow-md transition-all active:scale-[0.98] dark:bg-zinc-900"
    >
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15">
        <MorphHoverIcon
          from={mod.icon}
          to={mod.iconActive}
          size={24}
          color="var(--primary)"
          spring="snappy"
        />
      </div>

      <div className="min-w-0 flex-1">
        <h2 className="text-base font-bold leading-tight text-foreground">
          {mod.title}
        </h2>
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted-foreground">
          {mod.desc}
        </p>
      </div>

      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-secondary/40 text-muted-foreground">
        <ChevronRight className="size-4" />
      </div>
    </article>
  );
}

export function Dashboard() {
  const { effectiveRole, organization } = useUserContext();
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const router = useRouter();

  const { data: summary, isLoading: loadingSummary } = useQuery({
    queryKey: ["bms-dashboard-summary", organization?.id],
    queryFn: () => getDashboardSummary(),
  });

  const currency = summary?.currency || organization?.currency || "GTQ";
  const isSuperOrAdmin = ["super", "admin"].includes(effectiveRole);
  const roleLoaded = effectiveRole !== "authenticated";

  const visibleModules = MODULES.filter((mod) => {
    if (!roleLoaded) return true;
    if (mod.requiresAdmin && !isSuperOrAdmin) return false;
    if (mod.allowedRoles && !mod.allowedRoles.includes(effectiveRole))
      return false;
    return true;
  });

  return (
    <div className="relative flex w-full flex-1 flex-col gap-6 px-3 py-5 md:px-8 lg:px-10">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        {/* Encabezado */}
        <header className="space-y-1">
          <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary">
            Business Management Suite
          </p>
          <h1 className="text-2xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
            Panel de <span className="text-primary">{organization?.name || "kore"}</span>
          </h1>
        </header>

        {/* 3 Tarjetas KPI Principales estilo Origin UI */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <div className="h-1 w-full bg-emerald-500" aria-hidden />
            <div className="flex items-start justify-between p-5">
              <div className="space-y-1">
                <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                  Cobrado del mes
                </p>
                {loadingSummary ? (
                  <Skeleton className="mt-2 h-8 w-36" />
                ) : (
                  <p className="text-2xl font-black tabular-nums text-emerald-500">
                    {formatCurrency(summary?.cobradoMes || 0, currency)}
                  </p>
                )}
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-500">
                <Wallet className="size-5" />
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <div className="h-1 w-full bg-amber-500" aria-hidden />
            <div className="flex items-start justify-between p-5">
              <div className="space-y-1">
                <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                  Por cobrar
                </p>
                {loadingSummary ? (
                  <Skeleton className="mt-2 h-8 w-36" />
                ) : (
                  <>
                    <p className="text-2xl font-black tabular-nums text-foreground">
                      {formatCurrency(summary?.porCobrarTotal || 0, currency)}
                    </p>
                    <p className="inline-flex items-center gap-1 text-xs font-bold text-destructive">
                      <AlertCircle className="size-3.5" />
                      Vencido: {formatCurrency(summary?.porCobrarVencido || 0, currency)}
                    </p>
                  </>
                )}
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-500">
                <CalendarClock className="size-5" />
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <div className="h-1 w-full bg-primary" aria-hidden />
            <div className="flex items-start justify-between p-5">
              <div className="space-y-1">
                <p className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                  Gastos y Utilidad neta del mes
                </p>
                {loadingSummary ? (
                  <Skeleton className="mt-2 h-8 w-36" />
                ) : (
                  <>
                    <p className="text-2xl font-black tabular-nums text-primary">
                      {formatCurrency(summary?.utilidadNetaMes || 0, currency)}
                    </p>
                    <p className="text-xs font-semibold text-muted-foreground">
                      Gastos: {formatCurrency(summary?.gastosMes || 0, currency)}
                    </p>
                  </>
                )}
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                <TrendingIcon className="size-5" />
              </div>
            </div>
          </div>
        </div>

        {/* Resumen Operativo Compacto */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Próximos cobros y entregables */}
          <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-border px-5 py-3 dark:border-zinc-800">
              <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
                <Clock className="size-4 text-primary" />
                Próximos cobros y entregables
              </span>
              <Link href="/kore/finanzas" className="text-[11px] font-bold text-primary hover:underline">
                Ver todo
              </Link>
            </div>
            <div className="divide-y divide-border/60 px-5 dark:divide-zinc-800">
              {(summary?.proximosCobros || []).slice(0, 3).map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-foreground">{c.concept}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {c.proyecto_nombre} · Vence {c.due_date}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 font-black tabular-nums",
                      c.status === "Vencido" ? "text-destructive" : "text-foreground",
                    )}
                  >
                    {formatCurrency(c.amount, currency)}
                  </span>
                </div>
              ))}
              {(summary?.proximosEntregables || []).slice(0, 3).map((m) => (
                <Link
                  key={m.id}
                  href={`/kore/proyectos/ver/${m.proyecto_id}`}
                  className="flex items-center justify-between py-2.5 text-xs hover:text-primary"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-foreground">{m.title}</p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Hito · {m.proyecto_nombre}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold uppercase text-primary">
                    {m.due_date || m.status}
                  </span>
                </Link>
              ))}
              {!loadingSummary &&
              (summary?.proximosCobros?.length || 0) === 0 &&
              (summary?.proximosEntregables?.length || 0) === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Sin cobros ni entregables pendientes.
                </p>
              ) : null}
            </div>
          </div>

          {/* Proyectos activos, últimos gastos y alertas */}
          <div className="grid grid-cols-1 gap-4">
            <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
              <div className="flex items-center justify-between border-b border-border px-5 py-3 dark:border-zinc-800">
                <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
                  <FolderIcon className="size-4 text-primary" />
                  Proyectos activos
                </span>
                <Link href="/kore/proyectos" className="text-[11px] font-bold text-primary hover:underline">
                  Ver proyectos
                </Link>
              </div>
              <div className="divide-y divide-border/60 px-5 dark:divide-zinc-800">
                {(summary?.proyectosActivos || []).slice(0, 3).map((p) => (
                  <Link
                    key={p.id}
                    href={`/kore/proyectos/ver/${p.id}`}
                    className="flex items-center justify-between py-2.5 text-xs hover:text-primary"
                  >
                    <span className="truncate font-bold text-foreground">{p.nombre}</span>
                    <span className="shrink-0 text-[10px] font-bold uppercase text-muted-foreground">
                      {p.estado}
                    </span>
                  </Link>
                ))}
                {!loadingSummary && (summary?.proyectosActivos?.length || 0) === 0 ? (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    Sin proyectos activos.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
                <div className="flex items-center justify-between border-b border-border px-4 py-2.5 dark:border-zinc-800">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider">
                    <ReceiptIcon className="size-3.5 text-primary" />
                    Últimos gastos
                  </span>
                  <Link href="/kore/gastos" className="text-[10px] font-bold text-primary hover:underline">
                    Ver
                  </Link>
                </div>
                <div className="divide-y divide-border/60 px-4 dark:divide-zinc-800">
                  {(summary?.ultimosGastos || []).slice(0, 3).map((g) => (
                    <div key={g.id} className="flex items-center justify-between py-2 text-[11px]">
                      <span className="truncate font-semibold text-foreground">{g.descripcion}</span>
                      <span className="shrink-0 font-bold tabular-nums text-primary">
                        {formatCurrency(g.monto, currency)}
                      </span>
                    </div>
                  ))}
                  {!loadingSummary && (summary?.ultimosGastos?.length || 0) === 0 ? (
                    <p className="py-3 text-center text-[11px] text-muted-foreground">
                      Sin gastos recientes.
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
                <div className="flex items-center justify-between border-b border-border px-4 py-2.5 dark:border-zinc-800">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider">
                    <Bell className="size-3.5 text-primary" />
                    Alertas no leídas
                  </span>
                  <Link href="/kore/inbox" className="text-[10px] font-bold text-primary hover:underline">
                    Bandeja
                  </Link>
                </div>
                <div className="divide-y divide-border/60 px-4 dark:divide-zinc-800">
                  {(summary?.alertasRecientes || []).slice(0, 3).map((a) => (
                    <Link
                      key={a.id}
                      href={a.action_url || "/kore/inbox"}
                      className="block py-2 text-[11px] hover:text-primary"
                    >
                      <p className="truncate font-bold text-foreground">{a.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {MODULE_LABELS[a.module]}
                      </p>
                    </Link>
                  ))}
                  {!loadingSummary && (summary?.alertasRecientes?.length || 0) === 0 ? (
                    <p className="py-3 text-center text-[11px] text-muted-foreground">
                      Sin alertas pendientes.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tarjetas de acceso a módulos */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="flex flex-col gap-3 md:hidden"
        >
          {visibleModules.map((mod) => (
            <DashboardModuleCardMobile
              key={mod.id}
              mod={mod}
              onNavigate={(href) => router.push(href)}
            />
          ))}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="hidden grid-cols-1 gap-6 md:grid md:grid-cols-2 xl:grid-cols-4"
        >
          {visibleModules.map((mod) => (
            <DashboardModuleCardDesktop
              key={mod.id}
              mod={mod}
              hovered={hoveredCard === mod.id}
              onHoverChange={(active) =>
                setHoveredCard(active ? mod.id : null)
              }
              onNavigate={(href) => router.push(href)}
            />
          ))}
        </motion.div>
      </div>
    </div>
  );
}
