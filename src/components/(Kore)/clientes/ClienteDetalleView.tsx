"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ChevronRight,
  ChevronsRight,
} from "lucide";
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  ChevronRight as ChevronRightIcon,
  RefreshCw,
} from "lucide-react";
import { MorphIcon } from "morphicons/react";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  getClientePathSegment,
  getClienteVerPath,
  matchClienteFromPathSegment,
} from "@/components/(Kore)/clientes/lib/helpers";
import { useClientes } from "@/components/(Kore)/clientes/lib/hooks";
import {
  getEstadoProyectoBadgeClass,
  getProyectoCode,
  getProyectoVerPath,
  normalizeEstadoProyecto,
} from "@/components/(Kore)/proyectos/lib/helpers";
import { useProyectos } from "@/components/(Kore)/proyectos/lib/hooks";
import type { Proyecto } from "@/components/(Kore)/proyectos/lib/zod";
import {
  koreTableAccentBarClass,
  koreTableBodyRowClass,
  koreTableCardShellClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
  KoreTableFillerRows,
  KoreTablePaginationFooter,
} from "@/components/ui/kore-table";
import {
  SigetMobileRecordFooter,
  SigetMobileRecordHeader,
  SigetMobileRecordList,
  SigetMobileRecordMeta,
  SigetMobileRecordMetaRow,
  SigetMobileRecordRow,
  sigetMobileRecordMetaIconClass,
} from "@/components/ui/siget-mobile-record";
import type { SigetTablaPageSizeValue } from "@/components/ui/siget-tabla-page-size-select";
import {
  sigetTablaAccionesMenuBotonClass,
  sigetTablaCeldaAccionesClass,
  sigetTablaCeldaBotonCentrarClass,
  sigetTablaCeldaBotonHeaderClass,
} from "@/components/ui/siget-tabla-acciones-ui";
import { cn } from "@/lib/utils";

interface ClienteItem {
  id: string;
  nombre: string;
  legal_name?: string;
  nit: string;
  address?: string;
  contact_name?: string;
  telefono: string;
  correo: string;
  departamento: string;
  municipio: string;
  notes?: string;
  proyectosList?: Array<{
    id: string;
    nombre: string;
    estado: string;
    precio: number;
    fecha?: string | null;
  }>;
}

const INFO_CARD_SHELL_CLASS =
  "overflow-hidden rounded-2xl border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-black";

function formatShortFecha(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(
    dateStr.includes("T") ? dateStr : `${dateStr.split("T")[0]}T12:00:00`,
  );
  if (Number.isNaN(d.getTime())) return "—";
  const gt = { timeZone: "America/Guatemala" } as const;
  const weekdayRaw = d
    .toLocaleDateString("es-GT", { ...gt, weekday: "short" })
    .replace(/\.$/, "");
  const weekday = weekdayRaw.charAt(0).toUpperCase() + weekdayRaw.slice(1);
  const day = d.toLocaleDateString("en-US", { ...gt, day: "2-digit" });
  const month = d.toLocaleDateString("en-US", { ...gt, month: "2-digit" });
  const year = d.toLocaleDateString("en-US", { ...gt, year: "2-digit" });
  return `${weekday} ${day}/${month}/${year}`;
}

export default function ClienteDetalleView() {
  const params = useParams();
  const pathSegment =
    typeof params?.cliente === "string" ? params.cliente : null;
  const router = useRouter();
  const { effectiveRole } = useUserContext();
  const showInvestment = effectiveRole !== "proyectos";

  const [preferredId] = useState<string | null>(() =>
    typeof window !== "undefined"
      ? sessionStorage.getItem("selectedClienteId")
      : null,
  );
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<SigetTablaPageSizeValue>(15);

  const { data: clientes = [], isLoading: loadingClientes } = useClientes();
  const { data: proyectos = [], isLoading: loadingProyectos } = useProyectos();

  const client = useMemo(() => {
    if (!clientes.length || !pathSegment) return null;
    return (
      matchClienteFromPathSegment(
        clientes as ClienteItem[],
        pathSegment,
        preferredId,
      ) ?? null
    );
  }, [clientes, pathSegment, preferredId]);

  useEffect(() => {
    if (!pathSegment) {
      router.replace("/kore/clientes");
      return;
    }
    if (!client) return;
    sessionStorage.setItem("selectedClienteId", client.id);
    if (pathSegment !== getClientePathSegment(client)) {
      router.replace(getClienteVerPath(client));
    }
  }, [pathSegment, client, router]);

  const clientProyectos = useMemo<Proyecto[]>(() => {
    if (!client) return [];
    const linkedIds = new Set((client.proyectosList ?? []).map((p) => p.id));
    const normalizedName = client.nombre.trim().toLowerCase();

    return proyectos.filter(
      (p) =>
        p.cliente_id === client.id ||
        linkedIds.has(p.id) ||
        (!p.cliente_id &&
          (p.cliente_nombre ?? "").trim().toLowerCase() === normalizedName),
    );
  }, [client, proyectos]);

  const loading = loadingClientes || loadingProyectos;

  if (loading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl items-center justify-center gap-3 px-3 py-24 text-muted-foreground md:px-6">
        <RefreshCw className="size-5 animate-spin text-primary" />
        <span className="text-sm font-medium">Cargando detalles del cliente...</span>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-3 py-10 md:px-6">
        <button
          type="button"
          onClick={() => router.push("/kore/clientes")}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          Volver
        </button>
        <div className={cn("w-full p-8 text-center", INFO_CARD_SHELL_CLASS)}>
          <p className="text-sm font-bold text-muted-foreground">
            No se encontró el cliente solicitado.
          </p>
        </div>
      </div>
    );
  }

  const showAll = pageSize === "all";
  const totalPages = showAll
    ? 1
    : Math.max(1, Math.ceil(clientProyectos.length / pageSize));
  const pageSafe = showAll ? 1 : Math.min(currentPage, totalPages);
  const rowOffset = showAll ? 0 : (pageSafe - 1) * pageSize;
  const paginatedProyectos = showAll
    ? clientProyectos
    : clientProyectos.slice(rowOffset, rowOffset + pageSize);

  const ubicacion =
    [client.address, client.municipio, client.departamento]
      .filter(Boolean)
      .join(", ") || "—";

  const openProyecto = (p: Proyecto) => {
    sessionStorage.setItem("selectedProyectoId", p.id);
    router.push(getProyectoVerPath(p));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="relative mx-auto flex w-full max-w-[1680px] flex-col gap-2 px-0 pt-0 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-2"
    >
      <title>{`${client.nombre} · Detalles del Cliente | KOREapp`}</title>

      {/* Encabezado fuera del recuadro */}
      <header className="space-y-1 px-2 md:px-1">
        <button
          type="button"
          onClick={() => router.push("/kore/clientes")}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          Volver
        </button>
        <h1 className="text-xl font-black uppercase leading-none tracking-tight text-foreground sm:text-3xl">
          Detalles del <span className="text-primary">Cliente</span>
        </h1>
      </header>

      {/* Tarjeta 1: Información del cliente */}
      <section className={INFO_CARD_SHELL_CLASS}>
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="space-y-2.5 px-4 py-4 sm:px-6 sm:py-5">
          <h2 className="text-base font-black uppercase tracking-tight text-foreground sm:text-lg">
            {client.nombre}
          </h2>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <div className="flex items-baseline gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                NIT
              </span>
              <span className="font-mono font-semibold text-foreground">
                {client.nit || "C/F"}
              </span>
            </div>

            {client.telefono ? (
              <div className="flex items-baseline gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                  Teléfono
                </span>
                <span className="font-semibold tabular-nums text-foreground">
                  {client.telefono}
                </span>
              </div>
            ) : null}

            {client.correo ? (
              <div className="flex items-baseline gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                  Correo
                </span>
                <span className="font-semibold text-foreground">
                  {client.correo}
                </span>
              </div>
            ) : null}

            <div className="flex items-baseline gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
                Ubicación
              </span>
              <span className="font-semibold text-foreground">{ubicacion}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Tarjeta 2: Tabla de proyectos del cliente */}
      <section className={cn("flex w-full min-w-0 flex-col", koreTableCardShellClass)}>
        <div className={koreTableAccentBarClass} aria-hidden />

        {clientProyectos.length === 0 ? (
          <div className="px-4 py-14 text-center text-sm font-semibold text-muted-foreground">
            Este cliente no tiene ningún proyecto registrado.
          </div>
        ) : (
          <>
            <div className="hidden w-full min-w-0 overflow-x-auto lg:block">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className={koreTableHeadRowClass}>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      No.
                    </th>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Código
                    </th>
                    <th
                      className={cn(
                        "px-4 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Proyecto
                    </th>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Creación
                    </th>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Entrega
                    </th>
                    <th
                      className={cn(
                        "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                        koreTableCellDividerClass,
                      )}
                    >
                      Estado
                    </th>
                    {showInvestment ? (
                      <th
                        className={cn(
                          "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                          koreTableCellDividerClass,
                        )}
                      >
                        Precio
                      </th>
                    ) : null}
                    <th
                      className={cn(
                        sigetTablaCeldaBotonHeaderClass,
                        "px-3 text-center",
                      )}
                    >
                      Acc.
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedProyectos.map((p, idx) => {
                    const precio = Number(p.precio) || 0;
                    const rowEngaged = hoveredRowId === p.id;
                    const rowNum = rowOffset + idx + 1;

                    return (
                      <tr
                        key={p.id}
                        onMouseEnter={() => setHoveredRowId(p.id)}
                        onMouseLeave={() => setHoveredRowId(null)}
                        onClick={() => openProyecto(p)}
                        className={cn(
                          koreTableBodyRowClass,
                          "group cursor-pointer",
                        )}
                      >
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-3 py-3.5 text-center font-medium tabular-nums text-muted-foreground",
                            koreTableCellDividerClass,
                          )}
                        >
                          {rowNum}
                        </td>
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-3 py-3.5 text-center font-mono text-xs",
                            koreTableCellDividerClass,
                          )}
                        >
                          <span className="font-bold text-primary">
                            {getProyectoCode(p.id)}
                          </span>
                        </td>
                        <td
                          className={cn(
                            "min-w-0 px-4 py-3.5",
                            koreTableCellDividerClass,
                          )}
                        >
                          <p className="truncate font-semibold text-foreground transition-colors group-hover:text-primary">
                            {p.nombre}
                          </p>
                        </td>
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-3 py-3.5 text-center text-xs font-medium text-muted-foreground",
                            koreTableCellDividerClass,
                          )}
                        >
                          {formatShortFecha(p.created_at)}
                        </td>
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-3 py-3.5 text-center text-xs font-medium text-muted-foreground",
                            koreTableCellDividerClass,
                          )}
                        >
                          {formatShortFecha(p.fecha_entrega)}
                        </td>
                        <td
                          className={cn(
                            "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                            koreTableCellDividerClass,
                          )}
                        >
                          <span
                            className={cn(
                              "inline-flex w-[7rem] items-center justify-center rounded border px-2 py-0.5 text-[9px] font-black uppercase tracking-wider",
                              getEstadoProyectoBadgeClass(p.estado),
                            )}
                          >
                            {normalizeEstadoProyecto(p.estado)}
                          </span>
                        </td>
                        {showInvestment ? (
                          <td
                            className={cn(
                              "w-0 whitespace-nowrap px-3 py-3.5 text-right font-bold tabular-nums text-foreground",
                              koreTableCellDividerClass,
                            )}
                          >
                            <span className="text-primary">Q </span>
                            {precio.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                        ) : null}
                        <td className={cn(sigetTablaCeldaAccionesClass, "px-3")}>
                          <div className={sigetTablaCeldaBotonCentrarClass}>
                            <span
                              className={cn(
                                sigetTablaAccionesMenuBotonClass,
                                rowEngaged && "bg-primary/10",
                              )}
                              aria-label={`Ver proyecto ${p.nombre}`}
                            >
                              <MorphIcon
                                icon={rowEngaged ? ChevronsRight : ChevronRight}
                                size={16}
                                strokeWidth={2.5}
                                spring="snappy"
                                className="text-primary"
                              />
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  <KoreTableFillerRows
                    pageSize={pageSize}
                    renderedCount={paginatedProyectos.length}
                    colCount={showInvestment ? 8 : 7}
                    rowClassName="h-[57px]"
                  />
                </tbody>
              </table>
            </div>

            <div className="flex w-full flex-col lg:hidden">
              <SigetMobileRecordList>
                {paginatedProyectos.map((p, idx) => {
                  const precio = Number(p.precio) || 0;
                  const rowNum = rowOffset + idx + 1;

                  return (
                    <SigetMobileRecordRow key={p.id}>
                      <SigetMobileRecordHeader
                        title={
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-bold text-primary">
                                #{rowNum} · {getProyectoCode(p.id)}
                              </span>
                            </div>
                            <p className="text-base font-bold text-foreground">
                              {p.nombre}
                            </p>
                          </div>
                        }
                        badge={
                          <span
                            className={cn(
                              "inline-flex items-center rounded border px-2 py-0.5 text-[9px] font-black uppercase tracking-wider",
                              getEstadoProyectoBadgeClass(p.estado),
                            )}
                          >
                            {normalizeEstadoProyecto(p.estado)}
                          </span>
                        }
                      />

                      <SigetMobileRecordMeta>
                        <SigetMobileRecordMetaRow
                          icon={
                            <CalendarDays
                              className={sigetMobileRecordMetaIconClass}
                            />
                          }
                        >
                          <span>Creación: {formatShortFecha(p.created_at)}</span>
                        </SigetMobileRecordMetaRow>
                        <SigetMobileRecordMetaRow
                          icon={
                            <Calendar className={sigetMobileRecordMetaIconClass} />
                          }
                        >
                          <span>
                            Entrega: {formatShortFecha(p.fecha_entrega)}
                          </span>
                        </SigetMobileRecordMetaRow>
                      </SigetMobileRecordMeta>

                      <SigetMobileRecordFooter
                        left={
                          showInvestment ? (
                            <span className="font-bold tabular-nums text-foreground">
                              <span className="text-primary">Q </span>
                              {precio.toLocaleString("en-US", {
                                minimumFractionDigits: 2,
                              })}
                            </span>
                          ) : undefined
                        }
                        right={
                          <button
                            type="button"
                            onClick={() => openProyecto(p)}
                            className={sigetTablaAccionesMenuBotonClass}
                            aria-label={`Ver proyecto ${p.nombre}`}
                          >
                            <ChevronRightIcon className="size-4 text-primary" />
                          </button>
                        }
                      />
                    </SigetMobileRecordRow>
                  );
                })}
              </SigetMobileRecordList>
            </div>

            <KoreTablePaginationFooter
              pageSize={pageSize}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setCurrentPage(1);
              }}
              page={pageSafe}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </section>
    </motion.div>
  );
}
