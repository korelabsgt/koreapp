"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { es } from "date-fns/locale";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  getDashboardCalendarEvents,
  type CalendarEventCategory,
  type DashboardCalendarEvent,
} from "./bms-actions";

type FilterOption = "todas" | CalendarEventCategory;

const DAY_LABELS = ["LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB", "DOM"] as const;
const MONTH_LABELS = [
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
const PAGE_SIZE = 3;

const CATEGORY_META: Record<
  CalendarEventCategory,
  {
    label: string;
    shortLabel: string;
    barClass: string;
    textClass: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  cobro: {
    label: "Cobros",
    shortLabel: "Cobros",
    barClass: "bg-amber-500",
    textClass: "text-amber-500 dark:text-amber-400",
    badgeClass:
      "border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
  proyecto: {
    label: "Proyectos",
    shortLabel: "Proyectos",
    barClass: "bg-blue-500",
    textClass: "text-blue-500 dark:text-blue-400",
    badgeClass:
      "border-blue-500/30 bg-blue-500/15 text-blue-600 dark:text-blue-300",
    dotClass: "bg-blue-500",
  },
  entrega: {
    label: "Entregas",
    shortLabel: "Entregas",
    barClass: "bg-emerald-500",
    textClass: "text-emerald-500 dark:text-emerald-400",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  seguimiento: {
    label: "Seguimientos",
    shortLabel: "Seguim.",
    barClass: "bg-violet-500",
    textClass: "text-violet-500 dark:text-violet-400",
    badgeClass:
      "border-violet-500/30 bg-violet-500/15 text-violet-600 dark:text-violet-300",
    dotClass: "bg-violet-500",
  },
};

const CATEGORY_ORDER: CalendarEventCategory[] = [
  "cobro",
  "proyecto",
  "entrega",
  "seguimiento",
];

function capitalizeWords(text: string): string {
  return text.replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}

export function DashboardCalendar() {
  const { organization } = useUserContext();
  const [currentMonth, setCurrentMonth] = useState<Date>(() =>
    startOfMonth(new Date()),
  );
  const [filter, setFilter] = useState<FilterOption>("todas");
  const [openDateKey, setOpenDateKey] = useState<string | null>(null);
  const [popoverPage, setPopoverPage] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => new Date().getFullYear());
  const [calendarEl, setCalendarEl] = useState<HTMLDivElement | null>(null);
  const [mobilePopoverWidth, setMobilePopoverWidth] = useState<number | null>(null);

  const { gridDays, fromDate, toDate } = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });
    return {
      gridDays: days,
      fromDate: format(start, "yyyy-MM-dd"),
      toDate: format(end, "yyyy-MM-dd"),
    };
  }, [currentMonth]);

  const { data, isLoading } = useQuery({
    queryKey: ["bms-dashboard-calendar", organization?.id, fromDate, toDate],
    queryFn: () => getDashboardCalendarEvents(fromDate, toDate),
  });

  const allEvents = useMemo(() => data?.events ?? [], [data]);

  const filteredEvents = useMemo(() => {
    if (filter === "todas") return allEvents;
    return allEvents.filter((e) => e.category === filter);
  }, [allEvents, filter]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, DashboardCalendarEvent[]>();
    for (const ev of filteredEvents) {
      const existing = map.get(ev.date);
      if (existing) existing.push(ev);
      else map.set(ev.date, [ev]);
    }
    return map;
  }, [filteredEvents]);

  const monthCounts = useMemo(() => {
    const counts: Record<CalendarEventCategory, number> = {
      cobro: 0,
      proyecto: 0,
      entrega: 0,
      seguimiento: 0,
    };
    for (const ev of allEvents) {
      const evDate = new Date(`${ev.date}T12:00:00`);
      if (isSameMonth(evDate, currentMonth)) {
        counts[ev.category] += 1;
      }
    }
    return counts;
  }, [allEvents, currentMonth]);

  const monthLabel = capitalizeWords(
    format(currentMonth, "MMM yyyy", { locale: es }).replace(".", ""),
  );

  const handleOpenDay = (dateKey: string, open: boolean) => {
    if (open) {
      if (typeof window !== "undefined" && window.innerWidth < 640 && calendarEl) {
        setMobilePopoverWidth(calendarEl.offsetWidth);
      } else {
        setMobilePopoverWidth(null);
      }
      setOpenDateKey(dateKey);
      setPopoverPage(0);
    } else if (openDateKey === dateKey) {
      setOpenDateKey(null);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      {/* Encabezado de sección */}
      <div className="flex items-center gap-3">
        <span className="size-2.5 shrink-0 rounded-full bg-violet-500" aria-hidden />
        <h2 className="shrink-0 text-xs font-black uppercase tracking-[0.22em] text-foreground/90 sm:text-sm">
          Calendario
        </h2>
        <div className="h-px flex-1 bg-gradient-to-r from-violet-500/60 to-transparent" />
      </div>

      {/* Contenedor del calendario */}
      <div
        ref={setCalendarEl}
        className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/90"
      >
        {/* Toolbar superior: filtros por color + navegación de mes */}
        <div className="flex flex-col gap-3 border-b border-border/70 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {CATEGORY_ORDER.map((cat) => {
              const isActive = filter === cat;
              const isDimmed = filter !== "todas" && !isActive;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter((prev) => (prev === cat ? "todas" : cat))}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-all",
                    isActive
                      ? CATEGORY_META[cat].badgeClass
                      : "border-transparent hover:bg-secondary/60 dark:hover:bg-zinc-800/60",
                    isDimmed && "opacity-45 hover:opacity-80",
                  )}
                  title={
                    isActive
                      ? "Mostrar todas las categorías"
                      : `Filtrar por ${CATEGORY_META[cat].label}`
                  }
                >
                  <span
                    className={cn("size-2 shrink-0 rounded-full", CATEGORY_META[cat].dotClass)}
                    aria-hidden
                  />
                  <span className={CATEGORY_META[cat].textClass}>
                    {CATEGORY_META[cat].label}: {isLoading ? "…" : monthCounts[cat]}
                  </span>
                </button>
              );
            })}
          </div>

          <Popover
            open={pickerOpen}
            onOpenChange={(open) => {
              setPickerOpen(open);
              if (open) setPickerYear(currentMonth.getFullYear());
            }}
          >
            <PopoverAnchor asChild>
              <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
                <button
                  type="button"
                  onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground dark:border-zinc-800"
                  aria-label="Mes anterior"
                >
                  <ChevronLeft className="size-4" />
                </button>

                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex min-w-[126px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1 text-center text-sm font-black tracking-wide text-foreground transition-colors hover:bg-secondary/60 sm:flex-none"
                    aria-label="Seleccionar mes y año"
                  >
                    <span>{monthLabel}</span>
                    <ChevronDown
                      className={cn(
                        "size-3.5 text-muted-foreground transition-transform duration-150",
                        pickerOpen && "rotate-180",
                      )}
                    />
                  </button>
                </PopoverTrigger>

                <button
                  type="button"
                  onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
                  className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground dark:border-zinc-800"
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </PopoverAnchor>

            <PopoverContent
              side="bottom"
              align="center"
              sideOffset={6}
              className="w-(--radix-popover-trigger-width) overflow-hidden rounded-2xl border border-border bg-white p-2.5 shadow-2xl dark:border-zinc-700/80 dark:bg-zinc-950"
            >
              {/* Selector de año */}
              <div className="mb-2.5 flex items-center justify-between border-b border-border/70 pb-2 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y - 1)}
                  className="flex size-7 items-center justify-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground dark:border-zinc-800"
                  aria-label="Año anterior"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <span className="text-xs font-black tabular-nums text-foreground">
                  {pickerYear}
                </span>
                <button
                  type="button"
                  onClick={() => setPickerYear((y) => y + 1)}
                  className="flex size-7 items-center justify-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground dark:border-zinc-800"
                  aria-label="Año siguiente"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              {/* Cuadrícula 4x3 de meses */}
              <div className="grid grid-cols-4 gap-1">
                {MONTH_LABELS.map((label, monthIndex) => {
                  const isSelected =
                    pickerYear === currentMonth.getFullYear() &&
                    monthIndex === currentMonth.getMonth();
                  const now = new Date();
                  const isActualCurrent =
                    pickerYear === now.getFullYear() &&
                    monthIndex === now.getMonth();

                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setCurrentMonth(new Date(pickerYear, monthIndex, 1));
                        setPickerOpen(false);
                      }}
                      className={cn(
                        "rounded-lg px-1 py-1.5 text-[11px] font-bold transition-colors",
                        isSelected
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : isActualCurrent
                            ? "border border-primary/50 text-primary hover:bg-primary/10"
                            : "text-foreground hover:bg-secondary dark:hover:bg-zinc-800",
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Cabecera de días */}
        <div className="grid grid-cols-7 border-b border-border/70 bg-secondary/20 dark:border-zinc-800 dark:bg-zinc-950/30">
          {DAY_LABELS.map((day) => (
            <div
              key={day}
              className="py-2.5 text-center text-[10px] font-black uppercase tracking-widest text-muted-foreground sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Cuadrícula de días */}
        <div className="grid grid-cols-7">
          {gridDays.map((day, dayIndex) => {
            const dateKey = format(day, "yyyy-MM-dd");
            const inCurrentMonth = isSameMonth(day, currentMonth);
            const today = isToday(day);
            const dayEvents = eventsByDay.get(dateKey) ?? [];
            const rowIndex = Math.floor(dayIndex / 7);
            const colIndex = dayIndex % 7;
            const popoverSide = rowIndex < 2 ? "bottom" : "top";
            const popoverAlign =
              colIndex === 0 ? "start" : colIndex === 6 ? "end" : "center";

            const categoryCounts = CATEGORY_ORDER.map((cat) => ({
              category: cat,
              count: dayEvents.filter((e) => e.category === cat).length,
            })).filter((entry) => entry.count > 0);

            const totalPages = Math.max(1, Math.ceil(dayEvents.length / PAGE_SIZE));
            const safePage = Math.min(popoverPage, totalPages - 1);
            const pageEvents = dayEvents.slice(
              safePage * PAGE_SIZE,
              safePage * PAGE_SIZE + PAGE_SIZE,
            );
            const formattedDayTitle = capitalizeWords(
              format(day, "EEEE d 'de' MMMM", { locale: es }),
            );

            return (
              <Popover
                key={dateKey}
                open={openDateKey === dateKey}
                onOpenChange={(open) => handleOpenDay(dateKey, open)}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "group relative flex min-h-[74px] flex-col justify-between border-r border-b border-border/60 p-1.5 text-left transition-colors hover:bg-secondary/40 focus:z-10 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary/40 sm:min-h-[112px] sm:p-2.5 dark:border-zinc-800/80 dark:hover:bg-zinc-800/40",
                      !inCurrentMonth && "bg-secondary/15 dark:bg-zinc-950/35",
                      openDateKey === dateKey && "bg-secondary/50 dark:bg-zinc-800/50",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full text-xs font-bold tabular-nums sm:size-7 sm:text-sm",
                        today
                          ? "bg-primary font-black text-primary-foreground shadow-sm"
                          : inCurrentMonth
                            ? "text-foreground"
                            : "text-muted-foreground/40",
                      )}
                    >
                      {format(day, "d")}
                    </span>

                    <div className="mt-1.5 flex w-full flex-col gap-1">
                      {categoryCounts.map(({ category, count }) => (
                        <div
                          key={category}
                          className="flex w-full items-center gap-1.5"
                          title={`${CATEGORY_META[category].label}: ${count}`}
                        >
                          <span
                            className={cn(
                              "w-3 shrink-0 text-[10px] font-black leading-none tabular-nums sm:text-[11px]",
                              CATEGORY_META[category].textClass,
                            )}
                          >
                            {count}
                          </span>
                          <span
                            className={cn(
                              "h-1.5 flex-1 rounded-full sm:h-2",
                              CATEGORY_META[category].barClass,
                            )}
                          />
                        </div>
                      ))}
                    </div>
                  </button>
                </PopoverTrigger>

                <PopoverContent
                  side={popoverSide}
                  align={mobilePopoverWidth ? "center" : popoverAlign}
                  avoidCollisions={Boolean(mobilePopoverWidth)}
                  collisionBoundary={calendarEl}
                  collisionPadding={0}
                  sideOffset={10}
                  style={
                    mobilePopoverWidth
                      ? { width: `${mobilePopoverWidth}px` }
                      : undefined
                  }
                  className="relative w-[310px] overflow-visible rounded-2xl border border-border bg-white p-0 shadow-2xl sm:w-[360px] dark:border-zinc-700/80 dark:bg-zinc-950"
                >
                  {/* Pestaña triangular apuntando al centro de la fecha */}
                  <span
                    aria-hidden
                    style={
                      mobilePopoverWidth
                        ? { left: `${((colIndex + 0.5) / 7) * 100}%` }
                        : undefined
                    }
                    className={cn(
                      "pointer-events-none absolute size-3 -translate-x-1/2 rotate-45 bg-white dark:bg-zinc-950",
                      !mobilePopoverWidth &&
                        (popoverAlign === "start"
                          ? "left-8"
                          : popoverAlign === "end"
                            ? "right-8 translate-x-1/2"
                            : "left-1/2"),
                      popoverSide === "top"
                        ? "-bottom-[7px] border-r border-b border-border dark:border-zinc-700/80"
                        : "-top-[7px] border-t border-l border-border dark:border-zinc-700/80",
                    )}
                  />
                  <div className="overflow-hidden rounded-2xl">
                  <div className="border-b border-border/70 px-4 py-3 dark:border-zinc-800">
                    <p className="text-sm font-black text-blue-500 dark:text-blue-400">
                      {formattedDayTitle}
                    </p>
                  </div>

                  {dayEvents.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs font-medium text-muted-foreground">
                      Sin acontecimientos para este día.
                    </p>
                  ) : (
                    <>
                      <div className="divide-y divide-border/60 dark:divide-zinc-800">
                        {pageEvents.map((ev) => {
                          const meta = CATEGORY_META[ev.category];
                          return (
                            <Link
                              key={ev.id}
                              href={ev.href}
                              onClick={() => setOpenDateKey(null)}
                              className="flex items-stretch gap-3 px-4 py-3 transition-colors hover:bg-secondary/50 dark:hover:bg-zinc-900"
                            >
                              <span
                                className={cn(
                                  "w-1 shrink-0 rounded-full",
                                  meta.barClass,
                                )}
                                aria-hidden
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="truncate text-sm font-bold leading-tight text-foreground">
                                  {ev.title}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {ev.subtitle}
                                </p>
                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <span
                                    className={cn(
                                      "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider",
                                      meta.badgeClass,
                                    )}
                                  >
                                    {ev.badge}
                                  </span>
                                  <span className="truncate text-[11px] font-semibold tabular-nums text-muted-foreground">
                                    {ev.meta}
                                  </span>
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>

                      {totalPages > 1 ? (
                        <div className="flex items-center justify-center gap-4 border-t border-border/70 px-4 py-2.5 text-[11px] font-black uppercase tracking-wider dark:border-zinc-800">
                          <button
                            type="button"
                            disabled={safePage === 0}
                            onClick={() => setPopoverPage((p) => Math.max(0, p - 1))}
                            className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-35"
                          >
                            <ChevronLeft className="size-3.5" />
                            Ant.
                          </button>
                          <span className="tabular-nums text-foreground">
                            {safePage + 1} / {totalPages}
                          </span>
                          <button
                            type="button"
                            disabled={safePage >= totalPages - 1}
                            onClick={() =>
                              setPopoverPage((p) => Math.min(totalPages - 1, p + 1))
                            }
                            className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-35"
                          >
                            Sig.
                            <ChevronRight className="size-3.5" />
                          </button>
                        </div>
                      ) : null}
                    </>
                  )}
                  </div>
                </PopoverContent>
              </Popover>
            );
          })}
        </div>
      </div>
    </section>
  );
}
