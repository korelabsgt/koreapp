"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import type { IconNode } from "lucide";
import {
  Banknote,
  ChartBar,
  ClipboardList,
  FolderKanban,
  GitBranch,
  TrendingUp,
} from "lucide";

import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { MorphHoverIcon } from "@/components/ui/morph-hover-icon";
import { DashboardCalendar } from "./DashboardCalendar";

type ModuleConfig = {
  id: string;
  title: string;
  badge: string;
  desc: string;
  cta: string;
  icon: IconNode;
  iconActive: IconNode;
  href: string;
  allowedRoles?: string[];
  requiresAdmin?: boolean;
};

const MODULES: ModuleConfig[] = [
  {
    id: "comercial",
    title: "Gestión Comercial",
    badge: "Ventas y clientes",
    desc: "Seguimiento de ventas, cotizaciones en PDF y directorio de clientes en un solo lugar.",
    cta: "Entrar a Comercial",
    icon: GitBranch,
    iconActive: TrendingUp,
    href: "/kore/comercial",
    allowedRoles: ["super", "admin", "proyectos", "member"],
  },
  {
    id: "proyectos",
    title: "Gestión de Proyectos",
    badge: "Operación y entregables",
    desc: "Fichas, hitos con avance automático, mantenimiento mensual y calendario de entregas.",
    cta: "Entrar a Proyectos",
    icon: FolderKanban,
    iconActive: ClipboardList,
    href: "/kore/proyectos",
    allowedRoles: ["super", "admin", "proyectos", "member"],
  },
  {
    id: "finanzas",
    title: "Cobros y Finanzas",
    badge: "Ingresos y egresos",
    desc: "Plan de pagos, flujo de caja, comprobantes y control de gastos deducibles.",
    cta: "Entrar a Finanzas",
    icon: Banknote,
    iconActive: ChartBar,
    href: "/kore/finanzas",
    allowedRoles: ["super", "admin", "finanzas"],
  },
];

export function Dashboard() {
  const { effectiveRole, organization } = useUserContext();
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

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
            Panel de{" "}
            <span className="text-primary">{organization?.name || "kore"}</span>
          </h1>
        </header>

        {/* Disposición principal: calendario primero en móvil; módulos a la izquierda y calendario a la derecha en escritorio */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-stretch lg:gap-6">
          {/* Calendario de acontecimientos */}
          <div className="order-1 lg:order-2">
            <DashboardCalendar />
          </div>

          {/* Tarjetas principales en columna */}
          <section className="order-2 flex flex-col gap-3 lg:order-1">
            <div className="flex items-center gap-3">
              <span
                className="size-2.5 shrink-0 rounded-full bg-primary"
                aria-hidden
              />
              <h2 className="shrink-0 text-xs font-black uppercase tracking-[0.22em] text-foreground/90 sm:text-sm">
                Módulos
              </h2>
              <div className="h-px flex-1 bg-gradient-to-r from-primary/60 to-transparent" />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="flex flex-1 flex-col gap-3 sm:gap-4"
            >
            {visibleModules.map((mod) => {
              const hovered = hoveredCard === mod.id;
              return (
                <Link
                  key={mod.id}
                  id={`${mod.id}-card`}
                  href={mod.href}
                  onMouseEnter={() => setHoveredCard(mod.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                  onFocus={() => setHoveredCard(mod.id)}
                  onBlur={() => setHoveredCard(null)}
                  className="group flex flex-1 items-center gap-4 rounded-2xl border border-primary/25 bg-white p-4 shadow-md transition-all duration-200 hover:border-primary/50 active:scale-[0.99] dark:border-primary/25 dark:bg-zinc-900 lg:flex-col lg:items-start lg:justify-between lg:rounded-3xl lg:p-5 lg:hover:-translate-y-0.5 lg:hover:shadow-xl"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4 lg:w-full lg:gap-3.5">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 transition-transform duration-200 group-hover:scale-105 lg:rounded-2xl">
                      <MorphHoverIcon
                        from={mod.icon}
                        to={mod.iconActive}
                        hovered={hovered}
                        size={24}
                        color="var(--primary)"
                        spring="snappy"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="mb-0.5 hidden text-[10px] font-black uppercase tracking-widest text-muted-foreground lg:block">
                        {mod.badge}
                      </p>
                      <h2 className="text-base font-black leading-tight text-foreground">
                        {mod.title}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted-foreground">
                        {mod.desc}
                      </p>
                    </div>
                  </div>

                  {/* Mobile chevron */}
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-secondary/40 text-muted-foreground transition-colors group-hover:border-primary/40 group-hover:text-primary lg:hidden">
                    <ChevronRight className="size-4" />
                  </div>

                  {/* Desktop footer */}
                  <div className="mt-4 hidden w-full items-center justify-between border-t border-border/60 pt-3 text-xs font-bold text-primary dark:border-zinc-800 lg:flex">
                    <span>{mod.cta}</span>
                    <ChevronRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
            </motion.div>
          </section>
        </div>
      </div>
    </div>
  );
}
