"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUpRight, Eye } from "lucide";
import { ArrowLeft, ChevronDown, RefreshCw } from "lucide-react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  eliminarPagoMantenimiento,
  registrarPagoMantenimiento,
} from "@/components/(Kore)/proyectos/lib/actions";
import {
  getProyectoCode,
  getProyectoMantenimientoPath,
  getProyectoPathSegment,
  getProyectoVerPath,
  matchProyectoFromPathSegment,
} from "@/components/(Kore)/proyectos/lib/helpers";
import {
  useMantenimientoHistorial,
  useProyectos,
} from "@/components/(Kore)/proyectos/lib/hooks";
import type {
  MantenimientoRecord,
  Proyecto,
} from "@/components/(Kore)/proyectos/lib/zod";
import { ProyectoActionButton } from "@/components/(Kore)/proyectos/ui/ProyectoActionButton";
import { koreTableAccentBarClass } from "@/components/ui/kore-table";
import { cn } from "@/lib/utils";

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const YEARS = [2024, 2025, 2026, 2027, 2028];

const CARD_SHELL_CLASS =
  "overflow-hidden rounded-2xl border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900";

function getMaintenanceBaseStartDate(
  proyecto: Proyecto,
  paymentsList: MantenimientoRecord[],
) {
  let baseDateStr =
    proyecto.mantenimiento_fecha_cobro ||
    proyecto.otros_campos?.mantenimiento_fecha_cobro;

  if (!baseDateStr) {
    baseDateStr = proyecto.fecha_entrega;
  }

  if (!baseDateStr) return null;

  let baseDate = new Date(`${baseDateStr.split("T")[0]}T00:00:00`);
  if (isNaN(baseDate.getTime())) return null;

  for (const p of paymentsList) {
    if (p.periodo_pagado) {
      const parts = p.periodo_pagado.split("-");
      if (parts.length === 2) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;

        if (
          year < baseDate.getFullYear() ||
          (year === baseDate.getFullYear() && month < baseDate.getMonth())
        ) {
          baseDate = new Date(year, month, baseDate.getDate());
        }
      }
    }
  }

  return baseDate;
}

function calculateNextCobroDate(
  baseStartDate: Date | null,
  paidPeriods: string[],
) {
  if (!baseStartDate) return null;

  const current = new Date(baseStartDate);

  for (let i = 0; i < 120; i++) {
    const periodKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`;
    if (!paidPeriods.includes(periodKey)) {
      const targetDate = new Date(
        current.getFullYear(),
        current.getMonth(),
        baseStartDate.getDate(),
        12,
        0,
        0,
      );
      return targetDate.toISOString();
    }
    current.setMonth(current.getMonth() + 1);
  }
  return null;
}

function formatPaymentDateWithTime(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";

    const weekdays = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const wDay = weekdays[d.getDay()];

    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = String(d.getFullYear()).slice(-2);

    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strTime = `${String(hours).padStart(2, "0")}:${minutes}${ampm}`;

    return `${wDay} ${day}/${month}/${year} | ${strTime}`;
  } catch {
    return "—";
  }
}

function formatCobroDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(`${dateStr.split("T")[0]}T09:00:00`);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("es-GT", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatMoney(val: number): string {
  return new Intl.NumberFormat("es-GT", {
    style: "currency",
    currency: "GTQ",
  }).format(val);
}

export default function PagoMantenimientoView() {
  const params = useParams();
  const pathSegment =
    typeof params?.proyecto === "string" ? params.proyecto : null;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { effectiveRole } = useUserContext();

  const [preferredId] = useState<string | null>(() =>
    typeof window !== "undefined"
      ? sessionStorage.getItem("selectedProyectoId")
      : null,
  );
  const [selectedYear, setSelectedYear] = useState<number>(() =>
    new Date().getFullYear(),
  );
  const [showYearDropdown, setShowYearDropdown] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: proyectos, isLoading: loadingProyectos } = useProyectos();

  const proyecto = useMemo(() => {
    if (!proyectos || !pathSegment) return null;
    return (
      matchProyectoFromPathSegment(proyectos, pathSegment, preferredId) ?? null
    );
  }, [proyectos, pathSegment, preferredId]);

  const { data: payments = [], isLoading: loadingHistory } =
    useMantenimientoHistorial(proyecto?.id ?? "");

  useEffect(() => {
    if (!["super", "admin"].includes(effectiveRole)) {
      router.replace("/kore/proyectos/mantenimiento");
    }
  }, [effectiveRole, router]);

  useEffect(() => {
    if (!pathSegment) {
      router.replace("/kore/proyectos/mantenimiento");
      return;
    }
    if (!proyecto) return;
    sessionStorage.setItem("selectedProyectoId", proyecto.id);
    if (pathSegment !== getProyectoPathSegment(proyecto)) {
      router.replace(getProyectoMantenimientoPath(proyecto));
    }
  }, [pathSegment, proyecto, router]);

  if (loadingProyectos) {
    return (
      <div className="mx-auto flex w-full max-w-6xl items-center justify-center gap-3 px-3 py-24 text-muted-foreground md:px-6">
        <RefreshCw size={18} className="animate-spin text-primary" />
        <span className="text-sm font-medium">Cargando proyecto...</span>
      </div>
    );
  }

  if (!proyecto) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-3 py-10 md:px-6">
        <button
          type="button"
          onClick={() => router.push("/kore/proyectos/mantenimiento")}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          Volver
        </button>
        <div className={cn("w-full p-8 text-center", CARD_SHELL_CLASS)}>
          <p className="text-sm font-bold text-muted-foreground">
            No se encontró el proyecto solicitado.
          </p>
        </div>
      </div>
    );
  }

  const pct =
    Number(proyecto.monto_mantenimiento) || Number(proyecto.mantenimiento) || 0;
  const sugerido = proyecto.monto_mensual_fijo
    ? Number(proyecto.monto_mensual_fijo)
    : ((Number(proyecto.precio) || 0) * pct) / 100;

  const baseStartDate = getMaintenanceBaseStartDate(proyecto, payments);
  const startYear = baseStartDate ? baseStartDate.getFullYear() : null;
  const startMonth = baseStartDate ? baseStartDate.getMonth() : null;

  const paidInYear = payments.filter((p) =>
    p.periodo_pagado?.startsWith(`${selectedYear}-`),
  ).length;

  const proximaCobro =
    proyecto.mantenimiento_fecha_cobro ||
    proyecto.otros_campos?.mantenimiento_fecha_cobro;

  const handleToggleMonth = async (monthIndex: number, monthName: string) => {
    if (saving) return;

    const periodKey = `${selectedYear}-${String(monthIndex + 1).padStart(2, "0")}`;
    const existingPayment = payments.find((p) => p.periodo_pagado === periodKey);
    const isDark =
      typeof window !== "undefined" &&
      document.documentElement.classList.contains("dark");

    if (existingPayment) {
      const result = await Swal.fire({
        title: "¿Anular pago?",
        html: `¿Deseas anular el registro de pago para <strong>${monthName} de ${selectedYear}</strong>?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        cancelButtonColor: isDark ? "#27272a" : "#71717a",
        background: isDark ? "#161618" : "#ffffff",
        color: isDark ? "#ffffff" : "#1e293b",
        confirmButtonText: "Sí, anular",
        cancelButtonText: "Cancelar",
      });

      if (result.isConfirmed) {
        setSaving(true);
        const otherPayments = payments
          .filter((p) => p.id !== existingPayment.id)
          .map((p) => p.periodo_pagado);
        const newProximaFecha = calculateNextCobroDate(
          baseStartDate,
          otherPayments,
        );

        const res = await eliminarPagoMantenimiento(
          existingPayment.id,
          proyecto.id,
          newProximaFecha,
        );
        setSaving(false);

        if (res?.error) {
          toast.error(res.error);
        } else {
          toast.success("Pago anulado correctamente");
          await Promise.all([
            queryClient.invalidateQueries({
              queryKey: ["mantenimiento-historial", proyecto.id],
            }),
            queryClient.invalidateQueries({ queryKey: ["proyectos"] }),
          ]);
        }
      }
    } else {
      const result = await Swal.fire({
        title: "¿Registrar pago?",
        html: `Se marcará como pagado <strong>${monthName} de ${selectedYear}</strong> por <strong>${formatMoney(sugerido)}</strong>.`,
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#22c55e",
        cancelButtonColor: isDark ? "#27272a" : "#71717a",
        background: isDark ? "#161618" : "#ffffff",
        color: isDark ? "#ffffff" : "#1e293b",
        confirmButtonText: "Sí, registrar",
        cancelButtonText: "Cancelar",
      });

      if (result.isConfirmed) {
        setSaving(true);
        const allPayments = [
          ...payments.map((p) => p.periodo_pagado),
          periodKey,
        ];
        const newProximaFecha = calculateNextCobroDate(
          baseStartDate,
          allPayments,
        );

        const res = await registrarPagoMantenimiento(
          proyecto.id,
          sugerido,
          new Date().toISOString(),
          periodKey,
          "Pago de mantenimiento",
          newProximaFecha,
        );
        setSaving(false);

        if (res?.error) {
          toast.error(res.error);
        } else {
          toast.success("Pago registrado correctamente");
          await Promise.all([
            queryClient.invalidateQueries({
              queryKey: ["mantenimiento-historial", proyecto.id],
            }),
            queryClient.invalidateQueries({ queryKey: ["proyectos"] }),
          ]);
        }
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6"
    >
      <title>{`Registrar pago: ${proyecto.nombre} | KOREapp`}</title>

      <header className="flex flex-col gap-3 px-2 sm:flex-row sm:items-end sm:justify-between md:px-1">
        <div className="min-w-0 space-y-1">
          <button
            type="button"
            onClick={() => router.push("/kore/proyectos/mantenimiento")}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-black uppercase leading-none tracking-tight text-foreground sm:text-3xl">
              Registrar pago{" "}
              <span className="text-primary">{proyecto.nombre}</span>
            </h1>
            <code className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
              {getProyectoCode(proyecto.id)}
            </code>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
          <ProyectoActionButton
            label="Ver proyecto"
            accent="primary"
            morphFrom={Eye}
            morphTo={ArrowUpRight}
            onClick={() => {
              sessionStorage.setItem("selectedProyectoId", proyecto.id);
              router.push(getProyectoVerPath(proyecto));
            }}
            className="flex-1 sm:flex-none"
          />
        </div>
      </header>

      <section className={CARD_SHELL_CLASS}>
        <div className={koreTableAccentBarClass} aria-hidden />

        {/* Resumen del mantenimiento */}
        <div className="grid grid-cols-2 lg:grid-cols-4">
          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Cuota Mensual
            </p>
            <p className="mt-1 text-lg font-black tabular-nums text-emerald-500 sm:text-xl">
              {formatMoney(sugerido)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {proyecto.monto_mensual_fijo ? "Monto fijo" : `${pct}% mensual`}
            </p>
          </div>

          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Cliente
            </p>
            <p className="mt-1 truncate text-sm font-bold text-foreground sm:text-base">
              {proyecto.cliente_nombre || "Sin cliente"}
            </p>
          </div>

          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Próximo Cobro
            </p>
            <p className="mt-1 text-sm font-bold text-foreground sm:text-base">
              {formatCobroDate(proximaCobro)}
            </p>
          </div>

          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Pagados en {selectedYear}
            </p>
            <p className="mt-1 text-lg font-black tabular-nums text-primary sm:text-xl">
              {paidInYear} <span className="text-sm font-semibold text-muted-foreground">/ 12</span>
            </p>
          </div>
        </div>

        {/* Selector de año y cuadrícula de 12 meses */}
        <div className="px-4 pb-5 pt-2 sm:px-6 sm:pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Año
              </span>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowYearDropdown((prev) => !prev)}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 text-xs font-bold text-foreground transition-colors hover:border-primary/50 dark:border-zinc-700 dark:bg-zinc-950/60"
                >
                  <span className="tabular-nums">{selectedYear}</span>
                  <ChevronDown
                    size={14}
                    className="shrink-0 text-muted-foreground"
                  />
                </button>

                <AnimatePresence>
                  {showYearDropdown ? (
                    <>
                      <motion.div
                        className="fixed inset-0 z-40 bg-transparent"
                        onClick={() => setShowYearDropdown(false)}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      />
                      <motion.div
                        className="absolute left-0 top-full z-50 mt-1 flex w-[120px] flex-col gap-1 rounded-xl border border-zinc-300 bg-white p-1.5 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -4 }}
                        transition={{ duration: 0.15 }}
                      >
                        {YEARS.map((y) => (
                          <button
                            key={y}
                            type="button"
                            onClick={() => {
                              setSelectedYear(y);
                              setShowYearDropdown(false);
                            }}
                            className={cn(
                              "w-full cursor-pointer rounded-lg py-1.5 text-center text-xs font-bold tabular-nums transition-colors",
                              selectedYear === y
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800",
                            )}
                          >
                            {y}
                          </button>
                        ))}
                      </motion.div>
                    </>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm border border-red-500/40 bg-red-500/15" />
                N/A
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm border border-emerald-500 bg-emerald-500/20" />
                Pagado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm border border-amber-500 bg-amber-500/20" />
                Pendiente
              </span>
            </div>
          </div>

          {loadingHistory ? (
            <div className="flex flex-col items-center justify-center gap-2 py-14 text-muted-foreground">
              <RefreshCw size={20} className="animate-spin text-primary" />
              <span className="text-xs font-medium">Cargando historial…</span>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {MONTHS.map((m, idx) => {
                const periodKey = `${selectedYear}-${String(idx + 1).padStart(2, "0")}`;
                const isBeforeStart =
                  startYear !== null &&
                  startMonth !== null &&
                  (selectedYear < startYear ||
                    (selectedYear === startYear && idx < startMonth));
                const payment = payments.find(
                  (p) => p.periodo_pagado === periodKey,
                );
                const isPaid = Boolean(payment);

                return (
                  <motion.button
                    key={m}
                    type="button"
                    disabled={isBeforeStart || saving}
                    onClick={() => handleToggleMonth(idx, m)}
                    whileHover={{ scale: isBeforeStart ? 1 : 1.02 }}
                    whileTap={{ scale: isBeforeStart ? 1 : 0.98 }}
                    className={cn(
                      "flex min-h-[96px] flex-col items-center justify-center rounded-xl border px-2 py-3 text-center transition-colors select-none",
                      isBeforeStart
                        ? "cursor-not-allowed border-red-300/60 bg-red-500/5 text-red-400 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-500"
                        : isPaid
                          ? "cursor-pointer border-emerald-500/50 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-400"
                          : "cursor-pointer border-amber-500/40 bg-amber-500/10 text-amber-600 hover:border-amber-500/70 hover:bg-amber-500/15 dark:text-amber-400",
                    )}
                  >
                    <span className="text-sm font-black uppercase leading-none">
                      {m.slice(0, 3)}
                    </span>
                    {isBeforeStart ? (
                      <span className="mt-1.5 text-[10px] font-bold uppercase text-red-400/80">
                        N/A
                      </span>
                    ) : isPaid && payment ? (
                      <>
                        <span className="mt-1.5 text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400">
                          Pagado
                        </span>
                        <span className="mt-1 text-[11px] font-bold tabular-nums text-foreground">
                          {formatMoney(Number(payment.monto_cobrado) || sugerido)}
                        </span>
                        <span className="mt-0.5 max-w-full truncate px-1 text-[9px] leading-tight text-muted-foreground">
                          {formatPaymentDateWithTime(payment.fecha_pago)}
                        </span>
                      </>
                    ) : (
                      <span className="mt-1.5 text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                        Pendiente
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}

          <p className="mt-4 text-center text-xs text-muted-foreground">
            Cuota sugerida:{" "}
            <span className="font-bold text-foreground">
              {formatMoney(sugerido)}
            </span>{" "}
            · Toca un mes para registrar o anular el pago
          </p>
        </div>
      </section>
    </motion.div>
  );
}
