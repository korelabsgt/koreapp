"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Wrench, RefreshCw, DollarSign, Search, User, Banknote } from "lucide-react";
import { getProyectos } from "@/components/(Kore)/proyectos/lib/actions";
import { getProyectoMantenimientoPath } from "@/components/(Kore)/proyectos/lib/helpers";
import { Proyecto } from "@/components/(Kore)/proyectos/lib/zod";
import { cn } from "@/lib/utils";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  koreTableAccentBarClass,
  koreTableBodyRowClass,
  koreTableCardShellClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
  koreTableSearchInputClass,
  koreTableToolbarSectionClass,
  KoreTableFillerRows,
  KoreTablePaginationFooter,
} from "@/components/ui/kore-table";
import type { SigetTablaPageSizeValue } from "@/components/ui/siget-tabla-page-size-select";
import {
  SigetMobileRecordFooter,
  SigetMobileRecordHeader,
  SigetMobileRecordList,
  SigetMobileRecordMeta,
  SigetMobileRecordMetaRow,
  SigetMobileRecordRow,
  sigetMobileRecordMetaIconClass,
} from "@/components/ui/siget-mobile-record";

function getDaysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr);
    if (isNaN(target.getTime())) return null;
    target.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  } catch {
    return null;
  }
}

function formatCobroDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr.split("T")[0] + "T09:00:00");
    if (isNaN(d.getTime())) return "—";

    const weekdays = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const wDay = weekdays[d.getDay()];

    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = String(d.getFullYear()).slice(-2);

    return `${wDay} ${day}/${month}/${year}`;
  } catch {
    return "—";
  }
}

function formatPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return "";
  const clean = phone.trim();
  if (!clean) return "";
  const cleanNoSpaces = clean.replace(/\s+/g, "");
  const gtMatch = cleanNoSpaces.match(/^(?:\+?502)?(\d{4})(\d{4})$/);
  if (gtMatch) {
    return `${gtMatch[1]}-${gtMatch[2]}`;
  }
  return clean;
}

function formatWhatsAppLink(phone: string | null | undefined): string {
  if (!phone) return "";
  const clean = phone.replace(/\D/g, "");
  if (clean.length === 8) {
    return `502${clean}`;
  }
  return clean;
}

function formatMoney(val: number): string {
  return new Intl.NumberFormat("es-GT", {
    style: "currency",
    currency: "GTQ",
  }).format(val);
}

export default function MantenimientoProyectos({ embedded = false }: { embedded?: boolean } = {}) {
  const router = useRouter();
  const { effectiveRole } = useUserContext();
  const isDeveloper = effectiveRole === "proyectos";

  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<SigetTablaPageSizeValue>(15);

  const openPagoRoute = (p: Proyecto) => {
    sessionStorage.setItem("selectedProyectoId", p.id);
    router.push(getProyectoMantenimientoPath(p));
  };

  useEffect(() => {
    if (!["super", "admin", "proyectos"].includes(effectiveRole)) {
      router.replace("/kore");
    }
  }, [effectiveRole, router]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getProyectos();
      setProyectos(data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activeProyectos = useMemo(() => {
    const base = proyectos.filter(
      (p) => p.aplica_mantenimiento || p.mantenimiento > 0,
    );
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        (p.cliente_nombre ?? "").toLowerCase().includes(q),
    );
  }, [proyectos, search]);

  const showAll = pageSize === "all";
  const totalPages = showAll
    ? 1
    : Math.max(1, Math.ceil(activeProyectos.length / pageSize));
  const pageSafe = showAll ? 1 : Math.min(page, totalPages);
  const rowOffset = showAll ? 0 : (pageSafe - 1) * pageSize;
  const pageItems = showAll
    ? activeProyectos
    : activeProyectos.slice(rowOffset, rowOffset + pageSize);

  return (
    <div
      className={cn(
        "relative flex w-full flex-col gap-3 overflow-x-hidden text-foreground sm:gap-5",
        !embedded && "mx-auto max-w-[1680px] px-0 pt-0 pb-8 md:px-6 md:pt-2",
      )}
    >
      {!embedded ? (
        <div className="flex flex-col items-start justify-between gap-3 px-3 sm:flex-row sm:items-center sm:gap-4 md:px-0">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => router.push("/kore/proyectos")}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
            >
              <ArrowLeft className="size-3.5" />
              Volver
            </button>
            <h1 className="text-xl font-black uppercase tracking-tight sm:text-3xl">
              Gestión de <span className="text-primary">Mantenimiento</span>
            </h1>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Proyectos con cobro mensual activo
            </p>
          </div>
        </div>
      ) : null}

      <div className={cn("flex w-full min-w-0 flex-col", koreTableCardShellClass)}>
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="flex min-h-0 flex-1 flex-col">
          <div className={koreTableToolbarSectionClass}>
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                type="search"
                placeholder="Buscar por proyecto o cliente..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className={koreTableSearchInputClass}
              />
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-3 py-20">
              <RefreshCw size={18} className="animate-spin text-primary" />
              <span className="text-sm font-medium text-muted-foreground">
                Cargando proyectos...
              </span>
            </div>
          ) : activeProyectos.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-4 py-20 text-center">
              <div className="rounded-2xl border border-border/40 bg-muted/20 p-4">
                <Wrench size={32} className="text-muted-foreground/40" />
              </div>
              <p className="text-sm font-bold text-muted-foreground">
                {search.trim()
                  ? "Sin coincidencias con la búsqueda."
                  : "Sin proyectos con mantenimiento"}
              </p>
              {!search.trim() ? (
                <p className="max-w-xs text-xs text-muted-foreground/60">
                  Los proyectos aparecen aquí cuando tienen una deducción de
                  tipo &quot;Mantenimiento&quot; registrada.
                </p>
              ) : null}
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
                          "px-4 py-3.5 text-center",
                          koreTableCellDividerClass,
                        )}
                      >
                        Proyecto
                      </th>
                      <th
                        className={cn(
                          "px-4 py-3.5 text-center",
                          koreTableCellDividerClass,
                        )}
                      >
                        Cliente
                      </th>
                      <th
                        className={cn(
                          "w-0 whitespace-nowrap px-4 py-3.5 text-center",
                          koreTableCellDividerClass,
                        )}
                      >
                        Monto
                      </th>
                      {!isDeveloper ? (
                        <th className="w-0 whitespace-nowrap px-4 py-3.5 text-center tracking-normal">
                          Acc.
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((p, idx) => {
                      const pct =
                        Number(p.monto_mantenimiento) ||
                        Number(p.mantenimiento) ||
                        0;
                      const montoMensual = p.monto_mensual_fijo
                        ? Number(p.monto_mensual_fijo)
                        : ((Number(p.precio) || 0) * pct) / 100;
                      const days = getDaysUntil(p.mantenimiento_fecha_cobro);
                      const isDue = days !== null && days <= 0;

                      return (
                        <tr
                          key={p.id}
                          onClick={() => {
                            if (!isDeveloper) openPagoRoute(p);
                          }}
                          className={cn(
                            koreTableBodyRowClass,
                            isDue && "bg-amber-500/10 hover:bg-amber-500/15",
                            !isDeveloper ? "cursor-pointer" : "cursor-default",
                          )}
                        >
                          <td
                            className={cn(
                              "w-0 whitespace-nowrap px-3 py-3.5 text-center font-medium tabular-nums text-muted-foreground",
                              koreTableCellDividerClass,
                            )}
                          >
                            {rowOffset + idx + 1}
                          </td>
                          <td
                            className={cn(
                              "px-4 py-3.5",
                              koreTableCellDividerClass,
                            )}
                          >
                            <p className="font-semibold text-foreground">
                              {p.nombre}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              Próximo cobro:{" "}
                              {formatCobroDate(p.mantenimiento_fecha_cobro)}
                            </p>
                          </td>
                          <td
                            className={cn(
                              "px-4 py-3.5",
                              koreTableCellDividerClass,
                            )}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <p className="font-medium text-foreground">
                              {p.cliente_nombre || "—"}
                            </p>
                            {p.cliente_telefono ? (
                              <a
                                href={`https://wa.me/${formatWhatsAppLink(p.cliente_telefono)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-0.5 block text-xs font-semibold text-primary hover:underline"
                              >
                                {formatPhoneDisplay(p.cliente_telefono)}
                              </a>
                            ) : null}
                          </td>
                          <td
                            className={cn(
                              "w-0 whitespace-nowrap px-4 py-3.5 text-right tabular-nums",
                              koreTableCellDividerClass,
                            )}
                          >
                            <p className="font-bold text-emerald-500">
                              {formatMoney(montoMensual)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {p.monto_mensual_fijo
                                ? "Monto Fijo"
                                : `${pct}% mensual`}
                            </p>
                          </td>
                          {!isDeveloper ? (
                            <td
                              className="w-0 whitespace-nowrap px-4 py-3.5 align-middle text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="mx-auto flex w-fit justify-center">
                                <button
                                  type="button"
                                  onClick={() => openPagoRoute(p)}
                                  className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-primary bg-transparent px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                                  aria-label={`Registrar pago para ${p.nombre}`}
                                >
                                  <DollarSign className="size-3.5" aria-hidden />
                                  Pago
                                </button>
                              </div>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                    <KoreTableFillerRows
                      pageSize={pageSize}
                      renderedCount={pageItems.length}
                      colCount={isDeveloper ? 4 : 5}
                      rowClassName="h-[64px]"
                    />
                  </tbody>
                </table>
              </div>

              <div className="flex w-full flex-col lg:hidden">
                <SigetMobileRecordList>
                  {pageItems.map((p, idx) => {
                    const pct =
                      Number(p.monto_mantenimiento) ||
                      Number(p.mantenimiento) ||
                      0;
                    const montoMensual = p.monto_mensual_fijo
                      ? Number(p.monto_mensual_fijo)
                      : ((Number(p.precio) || 0) * pct) / 100;
                    const days = getDaysUntil(p.mantenimiento_fecha_cobro);
                    const isDue = days !== null && days <= 0;

                    return (
                      <SigetMobileRecordRow
                        key={p.id}
                        className={isDue ? "bg-amber-500/10" : undefined}
                      >
                        <SigetMobileRecordHeader
                          title={
                            <p className="text-base font-bold text-foreground">
                              {p.nombre}
                            </p>
                          }
                          badge={
                            <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                              #{rowOffset + idx + 1}
                            </span>
                          }
                        />
                        <SigetMobileRecordMeta>
                          <SigetMobileRecordMetaRow
                            icon={<User className={sigetMobileRecordMetaIconClass} />}
                          >
                            <span>{p.cliente_nombre || "—"}</span>
                          </SigetMobileRecordMetaRow>
                          <SigetMobileRecordMetaRow
                            icon={<Banknote className={sigetMobileRecordMetaIconClass} />}
                            subtext={
                              p.monto_mensual_fijo
                                ? "Monto Fijo"
                                : `${pct}% mensual`
                            }
                          >
                            <span className="font-bold text-emerald-500 tabular-nums">
                              {formatMoney(montoMensual)}
                            </span>
                          </SigetMobileRecordMetaRow>
                        </SigetMobileRecordMeta>
                        <SigetMobileRecordFooter
                          left={
                            <span>
                              Cobro: {formatCobroDate(p.mantenimiento_fecha_cobro)}
                            </span>
                          }
                          right={
                            !isDeveloper ? (
                              <button
                                type="button"
                                onClick={() => openPagoRoute(p)}
                                className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-primary bg-transparent px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                              >
                                <DollarSign className="size-3.5" aria-hidden />
                                Pago
                              </button>
                            ) : null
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
                  setPage(1);
                }}
                page={pageSafe}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
