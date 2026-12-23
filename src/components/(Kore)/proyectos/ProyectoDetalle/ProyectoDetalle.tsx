"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle as AlertTriangleIcon,
  CirclePlus,
  Pencil,
  PenLine,
  Plus,
  QrCode,
  ScanLine,
  ShieldAlert,
  Trash,
  Trash2,
} from "lucide";
import {
  ArrowLeft,
  ChevronDown,
  ClipboardCheck,
  RefreshCw,
} from "lucide-react";
import { MorphIcon } from "morphicons/react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import Swal from "sweetalert2";
import { ModuleInboxButton } from "@/components/(Kore)/notifications/ModuleInboxButton";
import {
  ProyectoAttachmentsTab,
  ProyectoMilestonesTab,
} from "@/components/(Kore)/proyectos/ProyectoDetalle/ProyectoBmsSections";
import {
  getEstadoProyectoBadgeClass,
  getProyectoCode,
  getProyectoEditarPath,
  getProyectoMantenimientoPath,
  getProyectoPathSegment,
  getProyectoQrPath,
  getProyectoVerPath,
  matchProyectoFromPathSegment,
} from "@/components/(Kore)/proyectos/lib/helpers";
import {
  useDeleteProyecto,
  useMantenimientoHistorial,
  useProyectos,
} from "@/components/(Kore)/proyectos/lib/hooks";
import {
  DeduccionItemConUsuario,
  MantenimientoRecord,
  Proyecto,
  normalizeEstadoProyecto,
} from "@/components/(Kore)/proyectos/lib/zod";
import { ProyectoActionButton } from "@/components/(Kore)/proyectos/ui/ProyectoActionButton";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  koreTableAccentBarClass,
  koreTableBodyRowClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
} from "@/components/ui/kore-table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

interface ProyectoDetalleProps {
  proyecto?: Proyecto;
}

const CARD_SHELL_CLASS =
  "overflow-hidden rounded-2xl border border-border bg-white shadow-none dark:border-zinc-700 dark:bg-zinc-900";

const MESES_LARGOS = [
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

const DED_TIPO_STYLE: Record<string, string> = {
  IVA: "bg-amber-500/10 text-amber-600 border-amber-500/25 dark:text-amber-400",
  Documentación:
    "bg-purple-500/10 text-purple-600 border-purple-500/25 dark:text-purple-400",
  Comisión:
    "bg-blue-500/10 text-blue-600 border-blue-500/25 dark:text-blue-400",
  Vendedor:
    "bg-blue-500/10 text-blue-600 border-blue-500/25 dark:text-blue-400",
  Kore: "bg-primary/10 text-primary border-primary/25",
  Desarrollador:
    "bg-sky-500/10 text-sky-600 border-sky-500/25 dark:text-sky-400",
};

function formatDetalleMoney(val: number): string {
  return `Q ${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDetalleDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const part = dateStr.split("T")[0];
  const date = new Date(`${part}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPeriodoPagado(periodKey: string): string {
  const [year, month] = periodKey.split("-");
  const idx = Number.parseInt(month, 10) - 1;
  if (idx >= 0 && idx < 12) return `${MESES_LARGOS[idx]} ${year}`;
  return periodKey;
}

function formatPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return "";
  const clean = phone.trim();
  if (!clean) return "";
  const compact = clean.replace(/\s+/g, "");
  const gtMatch = compact.match(/^(?:\+?502)?(\d{4})(\d{4})$/);
  return gtMatch ? `${gtMatch[1]}-${gtMatch[2]}` : clean;
}

function formatWhatsAppLink(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  return digits.length === 8 ? `502${digits}` : digits;
}

function getDedOrderScore(tipo: string): number {
  const t = tipo.toLowerCase();
  if (t === "kore") return 1;
  if (t === "iva") return 2;
  if (t === "documentación" || t === "documentacion") return 3;
  if (t === "desarrollador" || t === "desarrolladores" || t === "desarrollo") return 4;
  if (t === "vendedor" || t === "vendedores" || t === "comisión" || t === "comision") return 5;
  return 6;
}

function MantenimientosTab({
  proyecto,
  isDeveloper,
  mant,
  pagos,
  isLoading,
}: {
  proyecto: Proyecto;
  isDeveloper: boolean;
  mant: number;
  pagos: MantenimientoRecord[];
  isLoading: boolean;
}) {
  const router = useRouter();

  const proximaCobro =
    proyecto.mantenimiento_fecha_cobro ||
    proyecto.otros_campos?.mantenimiento_fecha_cobro;

  return (
    <>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
              <ClipboardCheck className="size-4" />
            </span>
            <div>
              <h2 className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">
                Mantenimientos Pagados
              </h2>
              <p className="text-xs text-muted-foreground">
                {pagos.length} pago{pagos.length === 1 ? "" : "s"}
                {mant > 0 ? ` · Cuota ${formatDetalleMoney(mant)}/mes` : ""}
                {proximaCobro
                  ? ` · Próximo cobro ${formatDetalleDate(proximaCobro)}`
                  : ""}
              </p>
            </div>
          </div>

          {!isDeveloper ? (
            <ProyectoActionButton
              label="Registrar pago"
              accent="primary"
              morphFrom={Plus}
              morphTo={CirclePlus}
              onClick={() => {
                sessionStorage.setItem("selectedProyectoId", proyecto.id);
                router.push(getProyectoMantenimientoPath(proyecto));
              }}
            />
          ) : null}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
            <RefreshCw size={16} className="animate-spin text-primary" />
            <span className="text-xs font-semibold">Cargando pagos…</span>
          </div>
        ) : pagos.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Sin pagos de mantenimiento registrados todavía.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-white dark:border-zinc-700 dark:bg-zinc-900">
            <div className={koreTableAccentBarClass} aria-hidden />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className={koreTableHeadRowClass}>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-4 py-3 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Periodo
                    </th>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-4 py-3 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Fecha
                    </th>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-4 py-3 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Monto
                    </th>
                    <th className="hidden px-4 py-3 text-center sm:table-cell">
                      Nota
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pagos.map((pago: MantenimientoRecord) => {
                    const rawNota = pago.descripcion?.split("|")[0]?.trim() || "";
                    const nota = /^pago de mantenimiento\b/i.test(rawNota)
                      ? "Pago de mantenimiento"
                      : rawNota || "—";

                    return (
                      <tr key={pago.id} className={koreTableBodyRowClass}>
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-4 py-3 font-semibold text-foreground",
                            koreTableCellDividerClass,
                          )}
                        >
                          {formatPeriodoPagado(pago.periodo_pagado)}
                        </td>
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-4 py-3 text-center text-muted-foreground tabular-nums",
                            koreTableCellDividerClass,
                          )}
                        >
                          {formatDetalleDate(pago.fecha_pago)}
                        </td>
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-teal-600 dark:text-teal-400",
                            koreTableCellDividerClass,
                          )}
                        >
                          {formatDetalleMoney(Number(pago.monto_cobrado) || 0)}
                        </td>
                        <td className="hidden whitespace-nowrap px-4 py-3 text-muted-foreground sm:table-cell">
                          {nota}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

export default function ProyectoDetalle({
  proyecto: proyectoProp,
}: ProyectoDetalleProps) {
  const params = useParams();
  const pathSegment =
    typeof params?.proyecto === "string" ? params.proyecto : null;
  const router = useRouter();

  const [proyecto, setProyecto] = useState<Proyecto | null>(
    proyectoProp ?? null,
  );
  const [notFound, setNotFound] = useState(false);

  const { effectiveRole } = useUserContext();
  const isDeveloper = effectiveRole === "proyectos";
  const [showRiskZone, setShowRiskZone] = useState(false);
  const [riskZoneHovered, setRiskZoneHovered] = useState(false);
  const [hoveredSegment, setHoveredSegment] = useState<{
    name: string;
    value: number;
    color: string;
  } | null>(null);

  const { data: proyectos, isLoading: loadingProyectos } = useProyectos();
  const deleteMutation = useDeleteProyecto();

  const proyectoId = proyecto?.id ?? "";

  const { data: pagos = [], isLoading: loadingPagos } =
    useMantenimientoHistorial(proyectoId);

  useEffect(() => {
    if (proyectoProp) {
      setProyecto(proyectoProp);
      return;
    }
    if (!pathSegment) {
      router.replace("/kore/proyectos");
      return;
    }
    if (!proyectos) return;

    const preferredId = sessionStorage.getItem("selectedProyectoId");
    const found = matchProyectoFromPathSegment(proyectos, pathSegment, preferredId);
    if (found) {
      setProyecto(found);
      setNotFound(false);
      sessionStorage.setItem("selectedProyectoId", found.id);
      if (pathSegment !== getProyectoPathSegment(found)) {
        router.replace(getProyectoVerPath(found));
      }
    } else {
      setNotFound(true);
    }
  }, [pathSegment, proyectoProp, proyectos, router]);

  useEffect(() => {
    if (!["super", "admin", "proyectos"].includes(effectiveRole)) {
      router.replace("/kore");
    }
  }, [effectiveRole, router]);

  const loadingProyecto =
    !proyectoProp &&
    Boolean(pathSegment) &&
    (loadingProyectos || (!proyecto && !notFound));

  if (loadingProyecto && !notFound) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <RefreshCw size={28} className="animate-spin text-primary" />
          <p className="text-xs font-bold uppercase tracking-widest">
            Cargando proyecto…
          </p>
        </div>
      </div>
    );
  }

  if (notFound || !proyecto) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="space-y-2 text-center">
          <p className="text-lg font-black text-foreground">
            Proyecto no encontrado
          </p>
          <p className="text-sm text-muted-foreground">
            El proyecto que buscas no existe o fue eliminado.
          </p>
        </div>
      </div>
    );
  }

  const handleDeleteProyecto = async () => {
    const isDark =
      typeof window !== "undefined" &&
      document.documentElement.classList.contains("dark");
    const deleteDelaySeconds = 7;
    const deleteDelayMs = deleteDelaySeconds * 1000;
    let enableTimeout: ReturnType<typeof setTimeout>;
    let counterInterval: ReturnType<typeof setInterval>;

    const result = await Swal.fire({
      title: "Eliminar Proyecto",
      html: `
        <p style="margin:0;">Esta acción no se puede deshacer.</p>
        <p style="margin:12px 0 4px;font-size:14px;color:${isDark ? "#a1a1aa" : "#52525b"};">
          El botón se habilitará en
          <strong id="swal-delete-counter" style="color:#B7494E;">${deleteDelaySeconds}</strong>
          segundos.
        </p>
      `,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: isDark ? "#27272a" : "#71717a",
      confirmButtonText: "Eliminar Proyecto",
      cancelButtonText: "Cancelar",
      background: isDark ? "#09090b" : "#ffffff",
      color: isDark ? "#ffffff" : "#000000",
      didOpen: () => {
        const confirmBtn = Swal.getConfirmButton();
        if (confirmBtn) {
          confirmBtn.setAttribute("disabled", "");
          confirmBtn.setAttribute("aria-disabled", "true");
        }
        const popup = Swal.getPopup();
        const container = Swal.getContainer();
        const counter = Swal.getHtmlContainer()?.querySelector(
          "#swal-delete-counter",
        ) as HTMLElement | null;

        if (container) {
          container.style.setProperty("backdrop-filter", "blur(12px)");
          container.style.setProperty("-webkit-backdrop-filter", "blur(12px)");
          container.style.background = "rgba(0,0,0,0.45)";
        }

        if (popup && !popup.querySelector("#swal-delete-footer")) {
          const footer = document.createElement("div");
          footer.id = "swal-delete-footer";
          footer.style.cssText =
            "width:100%;padding:16px 24px 20px;margin-top:4px;box-sizing:border-box;";
          const track = document.createElement("div");
          track.style.cssText = `height:4px;border-radius:9999px;overflow:hidden;background:${
            isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)"
          };`;
          const progress = document.createElement("div");
          progress.style.cssText =
            "height:100%;width:0%;border-radius:9999px;background:#B7494E;";
          track.appendChild(progress);
          footer.appendChild(track);
          popup.appendChild(footer);
          requestAnimationFrame(() => {
            progress.style.transition = `width ${deleteDelayMs}ms linear`;
            progress.style.width = "100%";
          });
        }

        let secondsLeft = deleteDelaySeconds;
        counterInterval = setInterval(() => {
          secondsLeft--;
          if (counter) counter.textContent = String(Math.max(secondsLeft, 0));
          if (secondsLeft <= 0) clearInterval(counterInterval);
        }, 1000);

        enableTimeout = setTimeout(() => {
          if (confirmBtn) {
            confirmBtn.removeAttribute("disabled");
            confirmBtn.setAttribute("aria-disabled", "false");
          }
        }, deleteDelayMs);
      },
      willClose: () => {
        clearTimeout(enableTimeout);
        clearInterval(counterInterval);
      },
    });

    if (result.isConfirmed) {
      deleteMutation.mutate(proyecto.id, {
        onSuccess: (res) => {
          if (!res.error) router.push("/kore/proyectos");
        },
      });
    }
  };

  const precio = Number(proyecto.precio) || 0;
  const mant = Number(proyecto.monto_mensual_fijo ?? proyecto.mantenimiento) || 0;

  const getDedSum = (tipo: string) =>
    (proyecto.deducciones || [])
      .filter(
        (d: DeduccionItemConUsuario) =>
          d.tipo.toLowerCase() === tipo.toLowerCase() ||
          (tipo === "Vendedor" && d.tipo === "Comisión") ||
          (tipo === "Desarrollador" && d.tipo === "Desarrollo"),
      )
      .reduce(
        (acc: number, curr: DeduccionItemConUsuario) =>
          acc + (precio * (Number(curr.porcentaje) || 0)) / 100,
        0,
      );

  const iva = getDedSum("IVA");
  const doc = getDedSum("Documentación");
  const vendedor = getDedSum("Vendedor");
  const dev = getDedSum("Desarrollador");
  const kore = getDedSum("Kore");

  const activeDeds = [...(proyecto.deducciones || [])]
    .filter((d) => (Number(d.porcentaje) || 0) > 0)
    .sort((a, b) => getDedOrderScore(a.tipo) - getDedOrderScore(b.tipo));

  const totalPct = activeDeds.reduce(
    (acc, d) => acc + (Number(d.porcentaje) || 0),
    0,
  );
  const totalDeducciones = (precio * totalPct) / 100;
  const restante = precio - totalDeducciones;

  const donutData = [
    { name: "Saldo Final", value: Math.max(0, restante), color: "#B7494E" },
    { name: "Vendedor", value: vendedor, color: "#3D3C3C" },
    { name: "Desarrollo", value: dev, color: "#0ea5e9" },
    { name: "IVA", value: iva, color: "#52525b" },
    { name: "Doc", value: doc, color: "#a1a1aa" },
    { name: "Kore", value: kore, color: "#f59e0b" },
  ].filter((d) => d.value > 0);

  const proximaCobroMant =
    proyecto.mantenimiento_fecha_cobro ||
    proyecto.otros_campos?.mantenimiento_fecha_cobro;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6"
    >
      <title>{`Detalle de Proyecto: ${proyecto.nombre} | KOREapp`}</title>

      {/* Header fuera del recuadro (estilo thecarsplacelotinc) */}
      <header className="flex flex-col gap-3 px-2 sm:flex-row sm:items-end sm:justify-between md:px-1">
        <div className="min-w-0 space-y-1">
          <button
            type="button"
            onClick={() => router.push("/kore/proyectos")}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-black uppercase leading-none tracking-tight text-foreground sm:text-3xl">
              Detalle{" "}
              <span className="text-primary">{proyecto.nombre}</span>
            </h1>
            <code className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
              {getProyectoCode(proyecto.id)}
            </code>
            <span
              className={cn(
                "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                getEstadoProyectoBadgeClass(proyecto.estado),
              )}
            >
              {normalizeEstadoProyecto(proyecto.estado)}
            </span>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
          <ModuleInboxButton module="projects" />
          {!isDeveloper ? (
            <>
              <ProyectoActionButton
                label="Ver QR"
                accent="primary"
                morphFrom={QrCode}
                morphTo={ScanLine}
                onClick={() => router.push(getProyectoQrPath(proyecto))}
                className="flex-1 sm:flex-none"
              />
              <ProyectoActionButton
                label="Editar"
                accent="primary"
                morphFrom={Pencil}
                morphTo={PenLine}
                onClick={() => router.push(getProyectoEditarPath(proyecto))}
                className="flex-1 sm:flex-none"
              />
            </>
          ) : null}
        </div>
      </header>

      {/* Tarjeta 1: Resumen limpio (KPIs + ficha <dl> estilo VerDetalleCliente) */}
      <section className={CARD_SHELL_CLASS}>
        <div className={koreTableAccentBarClass} aria-hidden />

        {/* Tira de 4 KPIs sin líneas ni recuadros */}
        <div className="grid grid-cols-2 lg:grid-cols-4">
          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Valor Total
            </p>
            <p className="mt-1 text-lg font-black tabular-nums text-foreground sm:text-xl">
              {formatDetalleMoney(precio)}
            </p>
          </div>
          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Deducciones ({totalPct.toFixed(1).replace(/\.0$/, "")}%)
            </p>
            <p className="mt-1 text-lg font-black tabular-nums text-muted-foreground sm:text-xl">
              −{formatDetalleMoney(totalDeducciones)}
            </p>
          </div>
          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">
              Saldo Final
            </p>
            <p className="mt-1 text-lg font-black tabular-nums text-primary sm:text-xl">
              {formatDetalleMoney(restante)}
            </p>
          </div>
          <div className="px-4 py-3.5 sm:px-6 sm:py-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Mantenimiento
            </p>
            <p className="mt-1 text-lg font-black tabular-nums text-teal-600 dark:text-teal-400 sm:text-xl">
              {mant > 0 ? (
                <>
                  {formatDetalleMoney(mant)}
                  <span className="text-xs font-semibold text-muted-foreground">
                    /mes
                  </span>
                </>
              ) : (
                <span className="text-sm font-semibold text-muted-foreground">
                  Sin cuota
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Ficha de metadatos limpia */}
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 px-4 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Cliente
            </dt>
            <dd className="mt-1 text-sm font-bold text-foreground">
              {proyecto.cliente_nombre || "Sin cliente"}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              NIT
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold uppercase text-foreground">
              {proyecto.cliente_nit || "—"}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Teléfono
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {proyecto.cliente_telefono ? (
                <a
                  href={`https://wa.me/${formatWhatsAppLink(proyecto.cliente_telefono)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  {formatPhoneDisplay(proyecto.cliente_telefono)}
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Correo
            </dt>
            <dd className="mt-1 break-all text-sm font-semibold text-foreground">
              {proyecto.cliente_correo || "—"}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Inicio
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {formatDetalleDate(proyecto.fecha_inicio)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Entrega
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {formatDetalleDate(proyecto.fecha_entrega)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Próximo cobro mant.
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-foreground">
              {formatDetalleDate(proximaCobroMant)}
            </dd>
          </div>

          <div>
            <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
              Creación
            </dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums text-muted-foreground">
              {formatDetalleDate(proyecto.created_at)}
            </dd>
          </div>

          {proyecto.descripcion ? (
            <div className="pt-2 sm:col-span-2 lg:col-span-4">
              <dt className="text-[11px] font-bold uppercase tracking-widest text-primary">
                Descripción / Alcance
              </dt>
              <dd className="mt-1 max-w-4xl whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                {proyecto.descripcion}
              </dd>
            </div>
          ) : null}
        </dl>
      </section>

      {/* Tarjeta 2: Pestañas estructuradas (no saturado) */}
      <section className={CARD_SHELL_CLASS}>
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="p-4 sm:p-6">
          <Tabs defaultValue="finanzas" className="w-full">
            <div className="overflow-x-auto pb-1">
              <TabsList className="w-full">
                <TabsTrigger value="finanzas">Finanzas</TabsTrigger>
                <TabsTrigger value="hitos">Hitos</TabsTrigger>
                <TabsTrigger value="mantenimientos">Mantenimientos</TabsTrigger>
                <TabsTrigger value="adjuntos">Adjuntos</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="finanzas" className="mt-5">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
                {/* Gráfico Donut */}
                <div className="flex flex-col items-center gap-4">
                  {donutData.length > 0 ? (
                    <>
                      <div className="relative h-52 w-full max-w-[240px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={donutData}
                              innerRadius="64%"
                              outerRadius="86%"
                              paddingAngle={3}
                              cornerRadius={5}
                              dataKey="value"
                              stroke="none"
                              onMouseEnter={(_: unknown, index: number) =>
                                setHoveredSegment(donutData[index])
                              }
                              onMouseLeave={() => setHoveredSegment(null)}
                            >
                              {donutData.map((entry, idx) => (
                                <Cell key={`cell-${idx}`} fill={entry.color} />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            {hoveredSegment ? hoveredSegment.name : "Total"}
                          </span>
                          <span
                            className="text-base font-black tabular-nums sm:text-lg"
                            style={{
                              color: hoveredSegment?.color,
                            }}
                          >
                            {formatDetalleMoney(
                              hoveredSegment ? hoveredSegment.value : precio,
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                        {donutData.map((item) => (
                          <span
                            key={item.name}
                            className="inline-flex items-center gap-1.5"
                          >
                            <span
                              className="size-2.5 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.name}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="py-10 text-center text-sm text-muted-foreground">
                      Sin datos financieros registrados.
                    </p>
                  )}
                </div>

                {/* Tabla limpia de deducciones */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-1">
                    <h2 className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">
                      Desglose de Deducciones ({activeDeds.length})
                    </h2>
                    <span className="text-xs font-bold tabular-nums text-muted-foreground">
                      −{formatDetalleMoney(totalDeducciones)}
                    </span>
                  </div>

                  {activeDeds.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Sin deducciones aplicadas.
                    </p>
                  ) : (
                    <div>
                      {activeDeds.map((d, idx) => {
                        const pct = Number(d.porcentaje) || 0;
                        const monto = (precio * pct) / 100;
                        const pill =
                          DED_TIPO_STYLE[d.tipo] ||
                          "bg-zinc-500/10 text-zinc-500 border-zinc-500/25";
                        return (
                          <div
                            key={`${d.tipo}-${idx}`}
                            className="flex flex-wrap items-center gap-3 py-3 text-sm"
                          >
                            <span
                              className={cn(
                                "shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
                                pill,
                              )}
                            >
                              {d.tipo}
                            </span>
                            <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                              {d.usuario_nombre ? (
                                <span className="font-semibold text-foreground">
                                  {d.usuario_nombre}
                                </span>
                              ) : null}
                              {d.descripcion ? (
                                <span className={cn(d.usuario_nombre && "ml-1")}>
                                  {d.usuario_nombre ? "· " : ""}
                                  {d.descripcion}
                                </span>
                              ) : null}
                              {!d.usuario_nombre && !d.descripcion ? "—" : null}
                            </div>
                            <div className="shrink-0 text-right tabular-nums">
                              <span className="font-bold text-foreground">
                                {formatDetalleMoney(monto)}
                              </span>
                              <span className="ml-2 text-xs text-muted-foreground">
                                {pct}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs font-black uppercase tracking-widest text-primary">
                      Saldo Final Neto
                    </span>
                    <span className="text-lg font-black tabular-nums text-primary">
                      {formatDetalleMoney(restante)}
                    </span>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="hitos" className="mt-5">
              <ProyectoMilestonesTab proyectoId={proyecto.id} />
            </TabsContent>

            <TabsContent value="mantenimientos" className="mt-5">
              <MantenimientosTab
                proyecto={proyecto}
                isDeveloper={isDeveloper}
                mant={mant}
                pagos={pagos}
                isLoading={loadingPagos}
              />
            </TabsContent>

            <TabsContent value="adjuntos" className="mt-5">
              <ProyectoAttachmentsTab proyectoId={proyecto.id} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Zona de riesgo colapsable */}
        {!isDeveloper ? (
          <div className="bg-zinc-50/60 dark:bg-zinc-900/80">
            <button
              type="button"
              onClick={() => setShowRiskZone((v) => !v)}
              onMouseEnter={() => setRiskZoneHovered(true)}
              onMouseLeave={() => setRiskZoneHovered(false)}
              className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-3.5 text-left transition-opacity hover:opacity-80 sm:px-6"
            >
              <span className="inline-flex items-center gap-2">
                <MorphIcon
                  icon={riskZoneHovered ? AlertTriangleIcon : ShieldAlert}
                  size={14}
                  strokeWidth={2}
                  spring="snappy"
                  className="text-primary"
                />
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Zona de riesgo
                </span>
              </span>
              <ChevronDown
                size={16}
                strokeWidth={2.5}
                className={cn(
                  "shrink-0 text-primary transition-transform duration-200",
                  showRiskZone && "rotate-180",
                )}
              />
            </button>

            <AnimatePresence initial={false}>
              {showRiskZone ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: "easeInOut" }}
                  className="overflow-hidden"
                >
                  <div className="flex flex-col items-start justify-between gap-4 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Eliminar este proyecto
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        No podrás recuperar los datos, hitos ni la distribución financiera.
                      </p>
                    </div>
                    <ProyectoActionButton
                      label="Eliminar proyecto"
                      accent="danger"
                      morphFrom={Trash2}
                      morphTo={Trash}
                      onClick={() => void handleDeleteProyecto()}
                      className="w-full sm:w-auto"
                    />
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        ) : null}
      </section>
    </motion.div>
  );
}
