"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  SigetTablaPageSizeSelect,
  type SigetTablaPageSizeValue,
} from "@/components/ui/siget-tabla-page-size-select";
import { cn } from "@/lib/utils";

export const koreTableAccentBarClass = "h-1 w-full shrink-0 bg-primary";

export const koreTableTopBorderClass =
  "pointer-events-none absolute inset-x-0 top-0 z-10 h-5 rounded-t-2xl border-t-[5px] border-t-primary [mask-image:linear-gradient(to_right,rgba(0,0,0,0.35),black_18%,black_82%,rgba(0,0,0,0.35))]";

export const koreTableCardShellClass =
  "overflow-hidden rounded-2xl border border-zinc-300 bg-white shadow-none dark:border-zinc-600/80 dark:bg-black";

export const koreTableToolbarSectionClass =
  "w-full shrink-0 px-3 py-3 sm:px-5 sm:py-5";

export const koreTableToolbarGridClass =
  "flex w-full min-w-0 flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-3";

export const koreTableSearchInputClass =
  "h-11 w-full rounded-xl border border-primary/30 bg-white pl-11 pr-4 text-sm text-foreground outline-none shadow-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 dark:border-primary/35 dark:bg-black dark:focus:border-primary dark:focus:ring-primary/20";

export const koreTableOutlineButtonClass =
  "inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-primary bg-transparent px-4 text-sm font-bold text-primary shadow-none transition-colors hover:bg-primary/10 max-lg:w-full";

export const koreTableHeadRowClass =
  "border-b border-zinc-300 bg-primary/10 text-xs font-bold uppercase tracking-widest text-primary dark:border-zinc-600/80 dark:bg-primary/20 dark:text-primary";

export const koreTableBodyRowClass =
  "border-b border-zinc-300/80 transition-colors last:border-0 hover:bg-zinc-50 dark:border-zinc-600/70 dark:hover:bg-zinc-900";

export const koreTableCellDividerClass =
  "border-r border-zinc-300/80 dark:border-zinc-600/70 last:border-r-0";

export const koreTableAccentTextClass = "text-primary";

export const koreTablePaginationBarClass =
  "flex h-[3.5625rem] shrink-0 flex-wrap items-center justify-end gap-3 border-t border-zinc-300 px-4 text-muted-foreground dark:border-zinc-600/80";

export const koreTablePaginationControlClass =
  "inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-0 text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-40";

export function KoreTableFillerRows({
  pageSize,
  renderedCount,
  colCount,
  rowClassName = "h-[56px]",
}: {
  pageSize: SigetTablaPageSizeValue;
  renderedCount: number;
  colCount: number;
  rowClassName?: string;
}) {
  if (pageSize === "all") return null;
  const emptyCount = Math.max(0, pageSize - renderedCount);
  if (emptyCount === 0) return null;

  return (
    <>
      {Array.from({ length: emptyCount }).map((_, idx) => (
        <tr
          key={`filler-${idx}`}
          aria-hidden
          className={cn(
            "pointer-events-none select-none border-b border-zinc-300/80 last:border-0 dark:border-zinc-600/70",
            rowClassName,
          )}
        >
          {Array.from({ length: colCount }).map((__, cellIdx) => (
            <td
              key={cellIdx}
              className={cn("px-3 py-3.5", koreTableCellDividerClass)}
            >
              &nbsp;
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function KoreTablePaginationFooter({
  pageSize,
  onPageSizeChange,
  page,
  totalPages,
  onPageChange,
  className,
}: {
  pageSize: SigetTablaPageSizeValue;
  onPageSizeChange: (next: SigetTablaPageSizeValue) => void;
  page: number;
  totalPages: number;
  onPageChange: (next: number) => void;
  className?: string;
}) {
  return (
    <div className={cn(koreTablePaginationBarClass, className)}>
      <SigetTablaPageSizeSelect value={pageSize} onChange={onPageSizeChange} />
      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, page - 1))}
        disabled={page <= 1}
        className={koreTablePaginationControlClass}
        aria-label="Página anterior"
      >
        <ChevronLeft className="size-5" />
      </button>
      <span
        className={cn(
          "min-w-[3.5rem] text-center text-base font-bold tabular-nums",
          koreTableAccentTextClass,
        )}
      >
        {page}/{totalPages}
      </span>
      <button
        type="button"
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        disabled={page >= totalPages}
        className={koreTablePaginationControlClass}
        aria-label="Página siguiente"
      >
        <ChevronRight className="size-5" />
      </button>
    </div>
  );
}
