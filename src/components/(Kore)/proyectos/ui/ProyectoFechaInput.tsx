"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const MESES_ES = [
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
] as const;

const MESES_CORTOS_ES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
] as const;

const DIAS_SEMANA_ES = ["Do", "Lu", "Ma", "Mi", "Ju", "Vi", "Sa"] as const;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function normalizarFechaIso(value: string | null | undefined): string {
  if (!value) return "";
  const datePart = value.trim().split("T")[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : "";
}

function formatFechaIsoToGt(iso: string): string {
  const norm = normalizarFechaIso(iso);
  if (!norm) return "";
  const [y, m, d] = norm.split("-");
  return `${d}/${m}/${y}`;
}

function parseFechaGtToIso(display: string): string | null {
  const match = display.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null;
  }
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function fechaDesdeIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function buildMonthGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ day: number; iso: string } | null> = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, iso: `${year}-${pad2(month + 1)}-${pad2(d)}` });
  }
  return cells;
}

function useFloatingPosition(
  anchorRef: React.RefObject<HTMLDivElement | null>,
  panelRef: React.RefObject<HTMLDivElement | null>,
  open: boolean,
  preferTop: boolean,
  minWidth = 288,
  estimatedHeight = 320,
) {
  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: minWidth,
  });

  const sync = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(
      Math.max(Math.round(rect.width), minWidth),
      window.innerWidth - 16,
    );
    let left = rect.left;
    const maxLeft = window.innerWidth - width - 8;
    if (left > maxLeft) left = Math.max(8, maxLeft);
    if (left < 8) left = 8;

    const panelHeight = panelRef.current?.offsetHeight || estimatedHeight;
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;

    let top: number;
    if (preferTop && spaceAbove >= Math.min(panelHeight, 220)) {
      top = Math.max(8, rect.top - panelHeight - 6);
    } else if (spaceBelow >= panelHeight || spaceBelow >= spaceAbove) {
      top = Math.min(window.innerHeight - panelHeight - 8, rect.bottom + 6);
    } else {
      top = Math.max(8, rect.top - panelHeight - 6);
    }
    setPos({ top: Math.max(8, top), left, width });
  }, [anchorRef, panelRef, preferTop, minWidth, estimatedHeight]);

  useEffect(() => {
    if (!open) return;
    sync();
    const raf = requestAnimationFrame(sync);
    window.addEventListener("resize", sync);
    window.addEventListener("scroll", sync, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync, true);
    };
  }, [open, sync]);

  return pos;
}

export function ProyectoFechaInput({
  id,
  value,
  onChange,
  invalid,
  placeholder = "DD/MM/AAAA",
  disabled = false,
  ariaDescribedBy,
  className,
}: {
  id?: string;
  value: string;
  onChange: (iso: string) => void;
  invalid?: boolean;
  placeholder?: string;
  disabled?: boolean;
  ariaDescribedBy?: string;
  className?: string;
}) {
  const normalized = normalizarFechaIso(value);
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);

  const initialDate = normalized ? fechaDesdeIso(normalized) : new Date();
  const [navMonth, setNavMonth] = useState(initialDate.getMonth());
  const [navYear, setNavYear] = useState(initialDate.getFullYear());

  const fieldRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pos = useFloatingPosition(fieldRef, panelRef, open, false, 288, 330);

  const displayValue = focused ? draft : formatFechaIsoToGt(normalized);

  const openCalendar = () => {
    if (disabled) return;
    const base = normalized ? fechaDesdeIso(normalized) : new Date();
    setNavMonth(base.getMonth());
    setNavYear(base.getFullYear());
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        fieldRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
    let formatted = digits;
    if (digits.length > 2 && digits.length <= 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    } else if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    }
    setDraft(formatted);
    if (formatted === "") {
      onChange("");
    } else if (formatted.length === 10) {
      const parsed = parseFechaGtToIso(formatted);
      if (parsed) {
        onChange(parsed);
        const dt = fechaDesdeIso(parsed);
        setNavMonth(dt.getMonth());
        setNavYear(dt.getFullYear());
      }
    }
  };

  const today = new Date();
  const todayIso = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`;
  const grid = buildMonthGrid(navYear, navMonth);

  return (
    <div ref={fieldRef} className={cn("relative w-full", className)}>
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={displayValue}
          aria-invalid={invalid || undefined}
          aria-describedby={ariaDescribedBy}
          onFocus={() => {
            setDraft(formatFechaIsoToGt(normalized));
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
            if (draft.trim() === "") {
              onChange("");
            } else {
              const parsed = parseFechaGtToIso(draft);
              if (parsed) onChange(parsed);
            }
          }}
          onChange={handleTextChange}
          className={cn(
            "flex h-10 w-full rounded-lg border bg-white pl-3 pr-16 text-sm tabular-nums text-foreground transition-colors outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-900",
            invalid
              ? "border-destructive ring-2 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/30"
              : "border-zinc-200 dark:border-zinc-700 focus-visible:border-primary focus-visible:ring-primary/25",
          )}
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {normalized && !disabled ? (
            <button
              type="button"
              onClick={() => {
                onChange("");
                setDraft("");
              }}
              aria-label="Limpiar fecha"
              className="flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            disabled={disabled}
            onClick={openCalendar}
            aria-label="Abrir calendario"
            className={cn(
              "flex size-7 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-primary/10 hover:text-primary disabled:opacity-50",
              open ? "bg-primary/10 text-primary" : "text-muted-foreground",
            )}
          >
            <CalendarDays className="size-4" />
          </button>
        </div>
      </div>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              style={{ top: pos.top, left: pos.left, width: pos.width }}
              className="fixed z-[300] rounded-2xl border border-border bg-white p-3.5 text-foreground shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
            >
              <div className="mb-3 flex items-center justify-between border-b border-border/70 pb-2.5 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    if (navMonth === 0) {
                      setNavMonth(11);
                      setNavYear((y) => y - 1);
                    } else {
                      setNavMonth((m) => m - 1);
                    }
                  }}
                  aria-label="Mes anterior"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-xs font-black uppercase tracking-wider text-foreground">
                  {MESES_ES[navMonth]} {navYear}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (navMonth === 11) {
                      setNavMonth(0);
                      setNavYear((y) => y + 1);
                    } else {
                      setNavMonth((m) => m + 1);
                    }
                  }}
                  aria-label="Mes siguiente"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
                {DIAS_SEMANA_ES.map((d) => (
                  <span
                    key={d}
                    className="text-[10px] font-bold uppercase text-muted-foreground"
                  >
                    {d}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {grid.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} className="h-8" />;
                  const selected = normalized === cell.iso;
                  const isToday = todayIso === cell.iso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => {
                        onChange(cell.iso);
                        setDraft(formatFechaIsoToGt(cell.iso));
                        setOpen(false);
                      }}
                      className={cn(
                        "flex h-8 w-full cursor-pointer items-center justify-center rounded-lg text-xs font-bold tabular-nums transition-colors",
                        selected
                          ? "bg-primary text-white"
                          : isToday
                            ? "border border-primary/50 text-primary hover:bg-primary/10"
                            : "text-foreground/80 hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800",
                      )}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setDraft("");
                    setOpen(false);
                  }}
                  className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
                >
                  Limpiar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange(todayIso);
                    setDraft(formatFechaIsoToGt(todayIso));
                    setOpen(false);
                  }}
                  className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-bold text-primary transition-colors hover:bg-primary/10"
                >
                  Hoy
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export function ProyectoMesAnioInput({
  id,
  value,
  onChange,
  invalid,
  placeholder = "Seleccionar mes y año",
  disabled = false,
  className,
}: {
  id?: string;
  value: string;
  onChange: (iso: string) => void;
  invalid?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const normalized = normalizarFechaIso(value);
  const [open, setOpen] = useState(false);
  const baseDate = normalized ? fechaDesdeIso(normalized) : new Date();
  const [pickerYear, setPickerYear] = useState(baseDate.getFullYear());

  const fieldRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pos = useFloatingPosition(fieldRef, panelRef, open, true, 268, 250);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        fieldRef.current?.contains(target) ||
        panelRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const label = normalized
    ? (() => {
        const dt = fechaDesdeIso(normalized);
        return `${MESES_ES[dt.getMonth()]} ${dt.getFullYear()}`;
      })()
    : placeholder;

  return (
    <div ref={fieldRef} className={cn("relative w-full", className)}>
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => {
            const dt = normalized ? fechaDesdeIso(normalized) : new Date();
            setPickerYear(dt.getFullYear());
            setOpen((prev) => !prev);
          }}
          className={cn(
            "flex h-10 w-full cursor-pointer items-center justify-between rounded-lg border bg-white pl-3 pr-9 text-left text-sm transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-900",
            normalized ? "font-medium text-foreground" : "text-muted-foreground/70",
            invalid
              ? "border-destructive ring-2 ring-destructive/20 focus-visible:ring-destructive/30"
              : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60 focus-visible:border-primary focus-visible:ring-primary/25",
          )}
        >
          <span className="truncate">{label}</span>
        </button>
        <div className="pointer-events-none absolute right-2 flex items-center">
          <CalendarDays
            className={cn("size-4", open ? "text-primary" : "text-muted-foreground")}
          />
        </div>
      </div>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              style={{ top: pos.top, left: pos.left, width: pos.width }}
              className="fixed z-[300] rounded-2xl border border-border bg-white p-3.5 text-foreground shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
            >
              <div className="mb-3 flex items-center justify-between border-b border-border/70 pb-2 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y - 1)}
                  aria-label="Año anterior"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-sm font-black tracking-widest tabular-nums">
                  {pickerYear}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y + 1)}
                  aria-label="Año siguiente"
                  className="cursor-pointer rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {MESES_CORTOS_ES.map((m, idx) => {
                  const selected =
                    Boolean(normalized) &&
                    (() => {
                      const dt = fechaDesdeIso(normalized);
                      return (
                        dt.getFullYear() === pickerYear && dt.getMonth() === idx
                      );
                    })();
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onChange(`${pickerYear}-${pad2(idx + 1)}-01`);
                        setOpen(false);
                      }}
                      className={cn(
                        "cursor-pointer rounded-lg py-2 text-center text-xs font-bold uppercase transition-colors",
                        selected
                          ? "bg-primary text-white"
                          : "text-foreground/80 hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800",
                      )}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>

              {normalized ? (
                <div className="mt-2.5 flex justify-end border-t border-border/70 pt-2 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      onChange("");
                      setOpen(false);
                    }}
                    className="cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800"
                  >
                    Limpiar
                  </button>
                </div>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
