"use client";

import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { addBusinessDays, format } from "date-fns";
import { es } from "date-fns/locale";
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  GripVertical,
  History,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X as XIcon,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  CalendarCheck as CalendarCheckIcon,
  CalendarClock as CalendarClockIcon,
  CheckCheck,
  CircleCheck,
  CircleX,
  Clock as ClockIcon,
  Ellipsis as EllipsisIcon,
  EllipsisVertical as EllipsisVerticalIcon,
  FileText,
  GitBranch as GitBranchIcon,
  History as HistoryIcon,
  MessageSquare,
  MessagesSquare,
  Send,
  TrendingUp as TrendingUpIcon,
  UserCheck,
  UserPlus,
  X,
} from "lucide";
import type { IconNode } from "lucide";
import { MorphHoverIcon } from "@/components/ui/morph-hover-icon";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { ModuleInboxButton } from "@/components/(Kore)/notifications/ModuleInboxButton";
import { ClienteSearchInput } from "@/components/(Kore)/clientes/ui/ClienteSearchInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  koreTableBodyRowClass,
  koreTableCardShellClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
  koreTableOutlineButtonClass,
  koreTableSearchInputClass,
  koreTableToolbarGridClass,
  koreTableToolbarSectionClass,
  koreTableTopBorderClass,
  KoreTableFillerRows,
  KoreTablePaginationFooter,
} from "@/components/ui/kore-table";
import type { SigetTablaPageSizeValue } from "@/components/ui/siget-tabla-page-size-select";
import {
  OPPORTUNITY_STAGES,
  formatCurrency,
  type CrmOpportunity,
  type OpportunityActivityEntry,
  type OpportunityStage,
} from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  createOpportunity,
  deleteOpportunity,
  getOpportunities,
  getPipelineCatalogs,
  moveOpportunityStage,
  registerOpportunityFollowUp,
  updateOpportunity,
} from "./lib/actions";

const STAGE_LABELS: Record<OpportunityStage, string> = {
  Prospecto: "Interesado",
  "Propuesta enviada": "Cotizado",
  Negociación: "En pláticas",
  Ganado: "Aceptado",
  Perdido: "Descartado",
};

const STAGE_TOP_BORDER: Record<OpportunityStage, string> = {
  Prospecto: "border-t-blue-500",
  "Propuesta enviada": "border-t-sky-500",
  Negociación: "border-t-amber-500",
  Ganado: "border-t-emerald-500",
  Perdido: "border-t-destructive",
};

const STAGE_TEXT_COLOR: Record<OpportunityStage, string> = {
  Prospecto: "text-blue-500 dark:text-blue-400",
  "Propuesta enviada": "text-sky-500 dark:text-sky-400",
  Negociación: "text-amber-500 dark:text-amber-400",
  Ganado: "text-emerald-500 dark:text-emerald-400",
  Perdido: "text-destructive",
};

const STAGE_COUNT_BADGE: Record<OpportunityStage, string> = {
  Prospecto: "border-blue-500/40 bg-blue-500/15 text-blue-500 dark:text-blue-400",
  "Propuesta enviada": "border-sky-500/40 bg-sky-500/15 text-sky-500 dark:text-sky-400",
  Negociación: "border-amber-500/40 bg-amber-500/15 text-amber-500 dark:text-amber-400",
  Ganado: "border-emerald-500/40 bg-emerald-500/15 text-emerald-500 dark:text-emerald-400",
  Perdido: "border-destructive/40 bg-destructive/15 text-destructive",
};

const STAGE_SELECTED_OPTION: Record<OpportunityStage, string> = {
  Prospecto:
    "bg-blue-500/20 text-blue-700 ring-1 ring-inset ring-blue-500/45 dark:bg-blue-500/25 dark:text-blue-100 dark:ring-blue-400/55",
  "Propuesta enviada":
    "bg-sky-500/20 text-sky-700 ring-1 ring-inset ring-sky-500/45 dark:bg-sky-500/25 dark:text-sky-100 dark:ring-sky-400/55",
  Negociación:
    "bg-amber-500/20 text-amber-700 ring-1 ring-inset ring-amber-500/45 dark:bg-amber-500/25 dark:text-amber-100 dark:ring-amber-400/55",
  Ganado:
    "bg-emerald-500/20 text-emerald-700 ring-1 ring-inset ring-emerald-500/45 dark:bg-emerald-500/25 dark:text-emerald-100 dark:ring-emerald-400/55",
  Perdido:
    "bg-destructive/20 text-destructive ring-1 ring-inset ring-destructive/45 dark:bg-destructive/25 dark:text-red-100 dark:ring-red-400/55",
};

const STAGE_ICONS: Record<
  OpportunityStage,
  { from: IconNode; to: IconNode; color: string }
> = {
  Prospecto: { from: UserPlus, to: UserCheck, color: "#3b82f6" },
  "Propuesta enviada": { from: FileText, to: Send, color: "#0ea5e9" },
  Negociación: { from: MessageSquare, to: MessagesSquare, color: "#f59e0b" },
  Ganado: { from: CircleCheck, to: CheckCheck, color: "#10b981" },
  Perdido: { from: CircleX, to: X, color: "#ef4444" },
};

interface OppFormState {
  title: string;
  cliente_id: string;
  stage: OpportunityStage;
  estimated_amount: string;
  expected_close_date: string;
  owner_id: string;
  notes: string;
}

const ACTIVE_FOLLOWUP_STAGES: ReadonlySet<OpportunityStage> = new Set([
  "Prospecto",
  "Propuesta enviada",
  "Negociación",
]);

function getDefaultFollowUpDate(): string {
  return format(addBusinessDays(new Date(), 5), "yyyy-MM-dd");
}

function formatSeguimientoDate(dateStr: string): string {
  const safe = dateStr.trim().slice(0, 10);
  const parsed = new Date(`${safe}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  const raw = format(parsed, "eee dd/MM/yy", { locale: es }).replace(".", "");
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatActivityDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const raw = format(parsed, "eee dd/MM/yy · h:mm a", { locale: es }).replace(".", "");
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function isSeguimientoVencido(opp: CrmOpportunity): boolean {
  if (!opp.expected_close_date) return false;
  if (opp.stage === "Ganado" || opp.stage === "Perdido") return false;
  const dateKey = opp.expected_close_date.trim().slice(0, 10);
  const todayKey = format(new Date(), "yyyy-MM-dd");
  return /^\d{4}-\d{2}-\d{2}$/.test(dateKey) && dateKey < todayKey;
}

const HISTORY_PAGE_SIZE = 10;

type VentasViewMode = "board" | "list";

const VENTAS_VIEW_MODE_STORAGE_KEY = "kore.ventas.viewMode";
const viewModeListeners = new Set<() => void>();

function subscribeViewMode(callback: () => void): () => void {
  viewModeListeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === VENTAS_VIEW_MODE_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    viewModeListeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getViewModeSnapshot(): VentasViewMode {
  try {
    return window.localStorage.getItem(VENTAS_VIEW_MODE_STORAGE_KEY) === "list"
      ? "list"
      : "board";
  } catch {
    return "board";
  }
}

function getViewModeServerSnapshot(): VentasViewMode {
  return "board";
}

function persistViewMode(next: VentasViewMode): void {
  try {
    window.localStorage.setItem(VENTAS_VIEW_MODE_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors (e.g. private browsing quota)
  }
  viewModeListeners.forEach((listener) => listener());
}

const EMPTY_FORM: OppFormState = {
  title: "",
  cliente_id: "",
  stage: "Prospecto",
  estimated_amount: "",
  expected_close_date: "",
  owner_id: "",
  notes: "",
};

function StagePopover({
  value,
  onChange,
  align = "start",
  compact = false,
}: {
  value: OpportunityStage;
  onChange: (nextStage: OpportunityStage) => void;
  align?: "start" | "center" | "end";
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [triggerHovered, setTriggerHovered] = useState(false);
  const [hoveredStage, setHoveredStage] = useState<OpportunityStage | null>(null);
  const activeIcon = STAGE_ICONS[value];

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setHoveredStage(null);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          onMouseEnter={() => setTriggerHovered(true)}
          onMouseLeave={() => setTriggerHovered(false)}
          aria-label={`Cambiar etapa (actual: ${STAGE_LABELS[value]})`}
          className={cn(
            "flex cursor-pointer items-center justify-between gap-1.5 border border-zinc-300 bg-white text-left font-medium text-foreground transition-colors hover:bg-accent/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-zinc-700/80 dark:bg-zinc-950/60",
            compact
              ? "h-9 w-[152px] shrink-0 rounded-lg px-2.5 text-[11px]"
              : "h-10 w-full rounded-xl px-3 text-sm",
          )}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MorphHoverIcon
              from={activeIcon.from}
              to={activeIcon.to}
              hovered={triggerHovered || open}
              size={compact ? 13 : 15}
              color={activeIcon.color}
              spring="snappy"
            />
            <span className="truncate">{STAGE_LABELS[value]}</span>
          </span>
          <ChevronDown
            className={cn(
              "shrink-0 text-muted-foreground transition-transform duration-150",
              compact ? "size-3" : "size-4",
              open && "rotate-180",
            )}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align={align}
        sideOffset={4}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-(--radix-popover-trigger-width) overflow-hidden rounded-xl border border-border bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-black"
      >
        <div className="flex flex-col gap-0.5">
          {OPPORTUNITY_STAGES.map((st) => {
            const isSelected = value === st;
            const iconMeta = STAGE_ICONS[st];
            return (
              <button
                key={st}
                type="button"
                onMouseEnter={() => setHoveredStage(st)}
                onMouseLeave={() => setHoveredStage(null)}
                onClick={() => {
                  onChange(st);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold whitespace-nowrap transition-colors",
                  isSelected
                    ? STAGE_SELECTED_OPTION[st]
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground dark:hover:bg-zinc-800",
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <MorphHoverIcon
                    from={iconMeta.from}
                    to={iconMeta.to}
                    hovered={hoveredStage === st}
                    size={15}
                    color={iconMeta.color}
                    spring="snappy"
                  />
                  <span>{STAGE_LABELS[st]}</span>
                </span>
                {isSelected ? (
                  <Check className={cn("size-3.5 shrink-0", STAGE_TEXT_COLOR[st])} />
                ) : null}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function StageFilterPopover({
  value,
  onChange,
}: {
  value: OpportunityStage | "all";
  onChange: (next: OpportunityStage | "all") => void;
}) {
  const [open, setOpen] = useState(false);
  const [hoveredStage, setHoveredStage] = useState<OpportunityStage | null>(null);
  const activeIcon = value === "all" ? null : STAGE_ICONS[value];

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setHoveredStage(null);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-white px-3 text-left text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:bg-secondary/40 focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-900 sm:w-52"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            {activeIcon ? (
              <MorphHoverIcon
                from={activeIcon.from}
                to={activeIcon.to}
                hovered={open}
                size={14}
                color={activeIcon.color}
                spring="snappy"
              />
            ) : null}
            <span className="whitespace-nowrap">
              {value === "all" ? "Todas las etapas" : STAGE_LABELS[value]}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
              open && "rotate-180",
            )}
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={4}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-(--radix-popover-trigger-width) overflow-hidden rounded-xl border border-border bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-black"
      >
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => {
              onChange("all");
              setOpen(false);
            }}
            className={cn(
              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors",
              value === "all"
                ? "bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50 dark:bg-primary/25 dark:text-white dark:ring-primary/60"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground dark:hover:bg-zinc-800",
            )}
          >
            <span>Todas las etapas</span>
            {value === "all" ? <Check className="size-3.5 shrink-0 text-primary" /> : null}
          </button>
          {OPPORTUNITY_STAGES.map((st) => {
            const isSelected = value === st;
            const iconMeta = STAGE_ICONS[st];
            return (
              <button
                key={st}
                type="button"
                onMouseEnter={() => setHoveredStage(st)}
                onMouseLeave={() => setHoveredStage(null)}
                onClick={() => {
                  onChange(st);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-semibold whitespace-nowrap transition-colors",
                  isSelected
                    ? STAGE_SELECTED_OPTION[st]
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground dark:hover:bg-zinc-800",
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <MorphHoverIcon
                    from={iconMeta.from}
                    to={iconMeta.to}
                    hovered={hoveredStage === st}
                    size={14}
                    color={iconMeta.color}
                    spring="snappy"
                  />
                  <span>{STAGE_LABELS[st]}</span>
                </span>
                {isSelected ? (
                  <Check className={cn("size-3.5 shrink-0", STAGE_TEXT_COLOR[st])} />
                ) : null}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function OpportunityActionsPopover({
  oppTitle,
  canFollowUp,
  canDelete,
  onFollowUp,
  onHistory,
  onEdit,
  onDelete,
}: {
  oppTitle: string;
  canFollowUp: boolean;
  canDelete: boolean;
  onFollowUp: () => void;
  onHistory: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Acciones"
          aria-label={`Acciones de ${oppTitle}`}
          className={cn(
            "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-300 bg-white text-muted-foreground transition-colors hover:border-zinc-400 hover:bg-zinc-100 hover:text-foreground focus:outline-none focus:ring-2 focus:ring-zinc-400/30 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:hover:border-zinc-600 dark:hover:bg-zinc-800",
            open && "border-zinc-400 bg-zinc-100 text-foreground dark:border-zinc-500 dark:bg-zinc-800 dark:text-foreground",
          )}
        >
          <MorphHoverIcon
            from={EllipsisVerticalIcon}
            to={EllipsisIcon}
            hovered={open}
            size={15}
            spring="snappy"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="center"
        sideOffset={6}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-44 overflow-hidden rounded-xl border border-border bg-white p-1.5 shadow-xl dark:border-zinc-700 dark:bg-black"
      >
        <div className="flex flex-col gap-0.5">
          {canFollowUp ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onFollowUp();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-foreground transition-colors hover:bg-emerald-500/15 hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              <CalendarCheck className="size-3.5 shrink-0 text-emerald-500" />
              <span>Seguimiento</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onHistory();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-foreground transition-colors hover:bg-violet-500/15 hover:text-violet-600 dark:hover:text-violet-400"
          >
            <History className="size-3.5 shrink-0 text-violet-500" />
            <span>Bitácora</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-foreground transition-colors hover:bg-amber-500/15 hover:text-amber-600 dark:hover:text-amber-400"
          >
            <Pencil className="size-3.5 shrink-0 text-amber-500" />
            <span>Editar</span>
          </button>
          {canDelete ? (
            <>
              <div className="my-1 h-px bg-border/70 dark:bg-zinc-800" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onDelete();
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-destructive transition-colors hover:bg-destructive/15"
              >
                <Trash2 className="size-3.5 shrink-0" />
                <span>Eliminar</span>
              </button>
            </>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ResponsableCombobox({
  value,
  onChange,
  members,
}: {
  value: string;
  onChange: (nextId: string) => void;
  members: Array<{ id: string; nombre: string | null }>;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listId = useId();

  const selected = members.find((m) => m.id === value);
  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => (m.nombre || "").toLowerCase().includes(q));
  }, [members, query]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-zinc-300 bg-white px-3 text-left text-sm font-normal text-foreground transition-colors hover:bg-accent/30 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 dark:border-zinc-700/80 dark:bg-zinc-950/60"
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected ? selected.nombre || "Sin nombre" : "Sin asignar"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-(--radix-popover-trigger-width) overflow-hidden rounded-xl border border-border bg-white p-0 shadow-xl dark:border-zinc-700 dark:bg-zinc-900"
      >
        <div className="relative border-b border-border/70 p-2 dark:border-zinc-800">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar responsable..."
            className="h-8 rounded-lg pl-8 text-xs"
            autoFocus
          />
        </div>
        <div id={listId} role="listbox" className="max-h-52 overflow-y-auto p-1">
          <button
            type="button"
            onClick={() => {
              onChange("");
              setOpen(false);
            }}
            className={cn(
              "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-secondary dark:hover:bg-zinc-800",
              !value && "font-bold text-primary",
            )}
          >
            <span>Sin asignar</span>
            {!value ? <Check className="size-3.5 text-primary" /> : null}
          </button>
          {filteredMembers.map((m) => {
            const isSelected = value === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onChange(m.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-secondary dark:hover:bg-zinc-800",
                  isSelected && "font-bold text-primary",
                )}
              >
                <span className="truncate">{m.nombre || "Sin nombre"}</span>
                {isSelected ? <Check className="size-3.5 shrink-0 text-primary" /> : null}
              </button>
            );
          })}
          {filteredMembers.length === 0 ? (
            <p className="px-2.5 py-4 text-center text-xs text-muted-foreground">
              Sin coincidencias
            </p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function PipelineClient({ embedded = false }: { embedded?: boolean } = {}) {
  const { organization, profile, user, effectiveRole } = useUserContext();
  const isSuper = effectiveRole === "super";
  const currentUserId = profile?.id || user?.id || "";
  const currency = organization?.currency || "GTQ";
  const queryClient = useQueryClient();

  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot,
  );
  const [stageFilter, setStageFilter] = useState<OpportunityStage | "all">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [listPageSize, setListPageSize] = useState<SigetTablaPageSizeValue>(15);
  const [listPage, setListPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogHovered, setDialogHovered] = useState(false);
  const [editing, setEditing] = useState<CrmOpportunity | null>(null);
  const [form, setForm] = useState<OppFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<OpportunityStage | null>(null);
  const [expandedStage, setExpandedStage] = useState<OpportunityStage | null>(null);
  const [historyOppId, setHistoryOppId] = useState<string | null>(null);
  const [historyPage, setHistoryPage] = useState(0);
  const [historyHovered, setHistoryHovered] = useState(false);
  const [hoveredHistoryEntryId, setHoveredHistoryEntryId] = useState<string | null>(null);
  const [expandedHistoryEntryId, setExpandedHistoryEntryId] = useState<string | null>(null);
  const [isMobileHistory, setIsMobileHistory] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobileHistory(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [followUpOpp, setFollowUpOpp] = useState<CrmOpportunity | null>(null);
  const [followUpDate, setFollowUpDate] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [followUpHovered, setFollowUpHovered] = useState(false);

  const { data: opportunities = [], isLoading } = useQuery({
    queryKey: ["bms-pipeline"],
    queryFn: () => getOpportunities(),
  });

  const { data: catalogs } = useQuery({
    queryKey: ["bms-pipeline-catalogs"],
    queryFn: () => getPipelineCatalogs(),
  });

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = opportunities.filter((o) => {
      if (stageFilter !== "all" && o.stage !== stageFilter) return false;
      if (!q) return true;
      const titleText = o.title?.toLowerCase() ?? "";
      const clientName = o.cliente?.nombre?.toLowerCase() ?? "";
      const ownerName = o.owner?.nombre?.toLowerCase() ?? "";
      const stageLabel = STAGE_LABELS[o.stage].toLowerCase();
      const notesText = o.notes?.toLowerCase() ?? "";
      return (
        titleText.includes(q) ||
        clientName.includes(q) ||
        ownerName.includes(q) ||
        stageLabel.includes(q) ||
        notesText.includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const diff =
        OPPORTUNITY_STAGES.indexOf(a.stage) - OPPORTUNITY_STAGES.indexOf(b.stage);
      if (diff !== 0) return diff;
      return (b.created_at || "").localeCompare(a.created_at || "");
    });
  }, [opportunities, stageFilter, searchTerm]);

  const listShowAll = listPageSize === "all";
  const listTotalPages = listShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / listPageSize));
  const listPageSafe = listShowAll ? 1 : Math.min(listPage, listTotalPages);
  const listRowOffset = listShowAll ? 0 : (listPageSafe - 1) * listPageSize;
  const paginatedFiltered = listShowAll
    ? filtered
    : filtered.slice(listRowOffset, listRowOffset + listPageSize);

  const historyOpp = useMemo(
    () =>
      historyOppId
        ? opportunities.find((o) => o.id === historyOppId) ?? null
        : null,
    [opportunities, historyOppId],
  );

  const activeExpandedStage: OpportunityStage | null = useMemo(() => {
    if (!expandedStage) return null;
    const count = opportunities.filter((o) => o.stage === expandedStage).length;
    return count > 1 ? expandedStage : null;
  }, [expandedStage, opportunities]);

  const memberOptions = useMemo(() => {
    const base = catalogs?.members || [];
    if (currentUserId && !base.some((m) => m.id === currentUserId)) {
      return [
        {
          id: currentUserId,
          nombre: profile?.nombre || user?.email || "Usuario en sesión",
        },
        ...base,
      ];
    }
    return base;
  }, [catalogs?.members, currentUserId, profile?.nombre, user?.email]);

  const openNew = (defaultStage: OpportunityStage = "Prospecto") => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      stage: defaultStage,
      owner_id: currentUserId,
      expected_close_date: getDefaultFollowUpDate(),
    });
    setDialogOpen(true);
  };

  const openHistory = (id: string) => {
    setHistoryOppId(id);
    setHistoryPage(0);
    setHistoryHovered(false);
    setExpandedHistoryEntryId(null);
  };

  const openFollowUp = (opp: CrmOpportunity) => {
    setFollowUpOpp(opp);
    setFollowUpDate(getDefaultFollowUpDate());
    setFollowUpNote("");
    setFollowUpHovered(false);
  };

  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpOpp) return;
    setSavingFollowUp(true);
    const res = await registerOpportunityFollowUp(followUpOpp.id, {
      next_followup_date: followUpDate,
      note: followUpNote,
    });
    setSavingFollowUp(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Seguimiento registrado · Próxima fecha actualizada.");
    setFollowUpOpp(null);
    setFollowUpHovered(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bms-pipeline"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-dashboard-calendar"] }),
    ]);
  };

  const openEdit = (opp: CrmOpportunity) => {
    setEditing(opp);
    setForm({
      title: opp.title,
      cliente_id: opp.cliente_id || "",
      stage: opp.stage,
      estimated_amount: opp.estimated_amount > 0 ? String(opp.estimated_amount) : "",
      expected_close_date: opp.expected_close_date || "",
      owner_id: opp.owner_id || "",
      notes: opp.notes || "",
    });
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title,
      cliente_id: form.cliente_id === "__none__" ? "" : form.cliente_id,
      stage: form.stage,
      estimated_amount: Number(form.estimated_amount) || 0,
      expected_close_date: form.expected_close_date,
      owner_id: form.owner_id === "__none__" ? "" : form.owner_id,
      notes: form.notes,
    };

    const res = editing
      ? await updateOpportunity(editing.id, payload)
      : await createOpportunity(payload);
    setSaving(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(editing ? "Oportunidad actualizada." : "Oportunidad creada.");
    setDialogOpen(false);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bms-pipeline"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-dashboard-calendar"] }),
    ]);
  };

  const handleMoveStage = async (id: string, nextStage: OpportunityStage) => {
    const previous = queryClient.getQueryData<CrmOpportunity[]>(["bms-pipeline"]);
    const current = previous?.find((o) => o.id === id);
    if (current?.stage === nextStage) return;

    const nextFollowUp = ACTIVE_FOLLOWUP_STAGES.has(nextStage)
      ? getDefaultFollowUpDate()
      : undefined;

    // Actualización optimista para que se sienta instantáneo
    if (previous) {
      const nowIso = new Date().toISOString();
      const actorName = profile?.nombre || user?.email || "Usuario";
      const updatedList = previous.map((o) => {
        if (o.id !== id) return o;
        const prevLog = Array.isArray(o.activity_log) ? o.activity_log : [];
        const optimisticEntry: OpportunityActivityEntry = {
          id: `opt-${Date.now()}`,
          type: "stage_change",
          at: nowIso,
          user_id: currentUserId || null,
          user_name: actorName,
          from_stage: o.stage,
          to_stage: nextStage,
          next_followup_date: nextFollowUp ?? null,
          note: "Cambio de etapa",
        };
        return {
          ...o,
          stage: nextStage,
          stage_changed_at: nowIso,
          ...(nextFollowUp ? { expected_close_date: nextFollowUp } : {}),
          activity_log: [...prevLog, optimisticEntry],
        };
      });
      queryClient.setQueryData<CrmOpportunity[]>(["bms-pipeline"], updatedList);
      if (
        current?.stage === expandedStage &&
        updatedList.filter((o) => o.stage === expandedStage).length <= 1
      ) {
        setExpandedStage(null);
      }
    }

    const res = await moveOpportunityStage(id, nextStage);
    if (res.error) {
      if (previous) {
        queryClient.setQueryData(["bms-pipeline"], previous);
      }
      toast.error(res.error);
      return;
    }
    toast.success(`Movida a ${STAGE_LABELS[nextStage]}.`);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bms-pipeline"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-dashboard-calendar"] }),
    ]);
  };

  const handleDelete = async (opp: CrmOpportunity) => {
    const confirmed = window.confirm(
      `¿Eliminar "${opp.title}"? Esta acción no se puede deshacer.`,
    );
    if (!confirmed) return;
    const res = await deleteOpportunity(opp.id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Venta eliminada.");
    if (
      opp.stage === expandedStage &&
      opportunities.filter((o) => o.stage === expandedStage && o.id !== opp.id)
        .length <= 1
    ) {
      setExpandedStage(null);
    }
    await queryClient.invalidateQueries({ queryKey: ["bms-pipeline"] });
  };

  return (
    <div
      className={cn(
        "relative flex w-full flex-col gap-3 text-foreground sm:gap-5",
        !embedded && "mx-auto max-w-[1680px] px-0 pt-0 pb-8 md:px-6 md:pt-2",
      )}
    >
      {!embedded ? (
        <div className="flex flex-col gap-3 px-3 sm:flex-row sm:items-end sm:justify-between md:px-0">
          <div className="space-y-1">
            <Link
              href="/kore/comercial"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:opacity-80"
            >
              <ArrowLeft className="size-3.5" />
              Volver
            </Link>
            <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
              Seguimiento de <span className="text-primary">Ventas</span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Seguimiento de cada venta desde el primer interés hasta aceptada o descartada.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Tabs
              value={viewMode}
              onValueChange={(v) => persistViewMode(v as VentasViewMode)}
            >
              <TabsList className="w-auto">
                <TabsTrigger value="board" className="px-3 py-2">
                  Tablero
                </TabsTrigger>
                <TabsTrigger value="list" className="px-3 py-2">
                  Lista
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <ModuleInboxButton module="clients" />
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Cargando ventas…
        </div>
      ) : (
        <div className="space-y-3">
          {/* Barra fija para que Tablero / Lista y Nueva oportunidad no cambien de lugar */}
          <div className={cn("flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between", !embedded && "px-3 md:px-0")}>
            <div className="flex items-center gap-2 sm:w-full sm:justify-between">
              <div className="flex items-center gap-2">
                {embedded ? (
                  <div className="inline-flex h-10 shrink-0 items-center gap-1 rounded-xl border border-border bg-white p-1 dark:border-zinc-700 dark:bg-zinc-900">
                    {(
                      [
                        { id: "board" as const, label: "Tablero", Icon: LayoutGrid },
                        { id: "list" as const, label: "Lista", Icon: List },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const active = viewMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => persistViewMode(id)}
                          className={cn(
                            "relative inline-flex h-full cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-bold normal-case transition-colors sm:px-3 sm:text-xs",
                            active
                              ? "text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {active ? (
                            <motion.span
                              layoutId="ventas-view-indicator"
                              transition={{ type: "spring", stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                              aria-hidden
                            />
                          ) : null}
                          <Icon className="relative z-10 size-3.5 shrink-0" />
                          <span className="relative z-10">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {viewMode === "list" ? (
                  <div className="hidden sm:block">
                    <StageFilterPopover
                      value={stageFilter}
                      onChange={(next) => {
                        setStageFilter(next);
                        setListPage(1);
                      }}
                    />
                  </div>
                ) : null}
              </div>

              {viewMode === "board" ? (
                <div className="flex flex-1 items-center gap-2 sm:flex-none">
                  <Button
                    type="button"
                    onClick={() => openNew()}
                    className="h-10 w-full flex-1 cursor-pointer justify-center rounded-xl bg-white px-3 text-[11px] font-bold normal-case hover:bg-primary/10 dark:bg-black sm:w-auto sm:flex-none sm:px-4 sm:text-xs"
                  >
                    <Plus className="size-4 shrink-0" />
                    <span className="whitespace-nowrap">Nueva oportunidad</span>
                  </Button>
                </div>
              ) : null}
            </div>

            {viewMode === "list" ? (
              <div className="sm:hidden">
                <StageFilterPopover
                  value={stageFilter}
                  onChange={(next) => {
                    setStageFilter(next);
                    setListPage(1);
                  }}
                />
              </div>
            ) : null}
          </div>

          {viewMode === "board" ? (
            <div className={cn("grid grid-cols-1 gap-3 overflow-x-auto pb-2 md:grid-cols-2 xl:grid-cols-5 sm:gap-4", !embedded && "px-3 md:px-0")}>
              {OPPORTUNITY_STAGES.map((stage) => {
                const stageItems = opportunities.filter((o) => o.stage === stage);
                const stageTotal = stageItems.reduce(
                  (acc, cur) => acc + cur.estimated_amount,
                  0,
                );
                const isExpanded = activeExpandedStage === stage;
                const hiddenByOtherExpanded =
                  activeExpandedStage !== null && activeExpandedStage !== stage;
                const remainingCount = Math.max(0, stageItems.length - 1);
                const isDropTarget = dragOverStage === stage && draggingId !== null;
                return (
                  <div
                    key={stage}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (dragOverStage !== stage) setDragOverStage(stage);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setDragOverStage((prev) => (prev === stage ? null : prev));
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedId = e.dataTransfer.getData("text/plain") || draggingId;
                      setDragOverStage(null);
                      setDraggingId(null);
                      if (droppedId) {
                        void handleMoveStage(droppedId, stage);
                      }
                    }}
                    className={cn(
                      "relative min-w-[220px] flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-150 dark:bg-zinc-900 xl:max-h-[calc(100vh-260px)] xl:min-h-[240px]",
                      hiddenByOtherExpanded ? "hidden md:flex" : "flex",
                      isDropTarget
                        ? "border-primary/70 ring-2 ring-primary/30 bg-primary/[0.03] dark:border-primary/70 dark:bg-primary/[0.06]"
                        : "border-border dark:border-zinc-700",
                    )}
                  >
                    <div
                      aria-hidden
                      className={cn(
                        "pointer-events-none absolute inset-x-0 top-0 z-10 h-5 rounded-t-2xl border-t-[5px] [mask-image:linear-gradient(to_right,rgba(0,0,0,0.35),black_18%,black_82%,rgba(0,0,0,0.35))]",
                        STAGE_TOP_BORDER[stage],
                      )}
                    />
                    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3.5 pt-4 pb-3 dark:border-zinc-800">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border px-1.5 text-[11px] font-black tabular-nums",
                            STAGE_COUNT_BADGE[stage],
                          )}
                        >
                          {stageItems.length}
                        </span>
                        <p
                          className={cn(
                            "truncate text-sm font-black tracking-tight",
                            STAGE_TEXT_COLOR[stage],
                          )}
                        >
                          {STAGE_LABELS[stage]}
                        </p>
                      </div>
                      <p className="shrink-0 text-xs font-black tabular-nums text-primary">
                        {formatCurrency(stageTotal, currency)}
                      </p>
                    </div>

                    <div
                      className={cn(
                        "custom-scrollbar flex flex-1 flex-col gap-0 divide-y divide-border/70 overflow-y-auto px-0 py-0 dark:divide-zinc-800 md:gap-2.5 md:divide-y-0 md:p-3 xl:max-h-none",
                        isExpanded ? "max-h-[70vh]" : "max-h-[420px]",
                      )}
                    >
                      {stageItems.length === 0 ? (
                        <div
                          className={cn(
                            "flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed py-8 text-center text-[11px] transition-colors",
                            isDropTarget
                              ? "border-primary/60 bg-primary/10 font-bold text-primary"
                              : "border-transparent text-muted-foreground",
                          )}
                        >
                          {isDropTarget
                            ? `Soltar en ${STAGE_LABELS[stage]}`
                            : "Sin registros"}
                        </div>
                      ) : (
                        <>
                          {(() => {
                            const renderOppCard = (opp: CrmOpportunity) => {
                              const isDragging = draggingId === opp.id;
                              const isOverdue = isSeguimientoVencido(opp);
                              return (
                                <div
                                  key={opp.id}
                                  draggable
                                  onDragStart={(e) => {
                                    setDraggingId(opp.id);
                                    e.dataTransfer.setData("text/plain", opp.id);
                                    e.dataTransfer.effectAllowed = "move";
                                  }}
                                  onDragEnd={() => {
                                    setDraggingId(null);
                                    setDragOverStage(null);
                                  }}
                                  className={cn(
                                    "group relative space-y-2 rounded-none border-0 bg-zinc-50/70 p-3.5 transition-all duration-150 dark:bg-zinc-950/60 md:cursor-grab md:rounded-xl md:border md:p-3 md:hover:border-primary/40 md:active:cursor-grabbing",
                                    isOverdue
                                      ? "md:border-destructive/50"
                                      : "md:border-border/80 md:dark:border-zinc-800",
                                    isDragging && "scale-[0.98] opacity-40 ring-1 ring-primary/40",
                                  )}
                                >
                                  {isOverdue ? (
                                    <span
                                      title="Seguimiento vencido"
                                      aria-label="Seguimiento vencido"
                                      className="pointer-events-none absolute top-1.5 left-1.5 z-10 flex size-3 md:-top-1 md:-left-1"
                                    >
                                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75" />
                                      <span className="relative inline-flex size-3 rounded-full bg-destructive ring-2 ring-white dark:ring-zinc-900" />
                                    </span>
                                  ) : null}
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex min-w-0 items-start gap-1.5">
                                      <GripVertical
                                        className="mt-0.5 hidden size-3.5 shrink-0 text-muted-foreground/45 transition-colors group-hover:text-muted-foreground md:block"
                                        aria-hidden
                                      />
                                      <p className="text-xs font-bold leading-snug text-foreground">
                                        {opp.title}
                                      </p>
                                    </div>
                                    <div className="shrink-0 md:hidden">
                                      <StagePopover
                                        value={opp.stage}
                                        onChange={(nextStage) =>
                                          void handleMoveStage(opp.id, nextStage)
                                        }
                                        align="end"
                                        compact
                                      />
                                    </div>
                                  </div>
                                  <p className="text-[11px] text-muted-foreground">
                                    {opp.cliente?.nombre || "Sin cliente"}
                                  </p>
                                  <p className="text-[10px] font-medium text-muted-foreground/80">
                                    Encargado: {opp.owner?.nombre || "Sin asignar"}
                                  </p>
                                  {opp.expected_close_date ? (
                                    <p
                                      className={cn(
                                        "text-[10px] font-medium",
                                        isOverdue
                                          ? "font-bold text-destructive"
                                          : "text-muted-foreground/80",
                                      )}
                                    >
                                      Seguimiento: {formatSeguimientoDate(opp.expected_close_date)}
                                      {isOverdue ? " · Vencido" : ""}
                                    </p>
                                  ) : null}
                                  <div className="flex items-center justify-between gap-2 pt-0.5">
                                    <p className="text-xs font-black tabular-nums text-primary">
                                      {formatCurrency(opp.estimated_amount, currency)}
                                    </p>
                                    <div className="flex shrink-0 items-center gap-1">
                                      {ACTIVE_FOLLOWUP_STAGES.has(opp.stage) ? (
                                        <button
                                          type="button"
                                          onClick={() => openFollowUp(opp)}
                                          title="Registrar seguimiento"
                                          aria-label={`Registrar seguimiento para ${opp.title}`}
                                          className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-emerald-500/35 bg-white text-emerald-500 transition-colors hover:bg-emerald-500/10 dark:bg-zinc-900"
                                        >
                                          <CalendarCheck className="size-3.5" />
                                        </button>
                                      ) : null}
                                      <button
                                        type="button"
                                        onClick={() => openHistory(opp.id)}
                                        title="Ver bitácora"
                                        aria-label={`Ver bitácora de ${opp.title}`}
                                        className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-violet-500/35 bg-white text-violet-500 transition-colors hover:bg-violet-500/10 dark:bg-zinc-900"
                                      >
                                        <History className="size-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openEdit(opp)}
                                        title="Editar"
                                        aria-label={`Editar ${opp.title}`}
                                        className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-amber-500/35 bg-white text-amber-500 transition-colors hover:bg-amber-500/10 dark:bg-zinc-900"
                                      >
                                        <Pencil className="size-3.5" />
                                      </button>
                                      {isSuper ? (
                                        <button
                                          type="button"
                                          onClick={() => void handleDelete(opp)}
                                          title="Eliminar"
                                          aria-label={`Eliminar ${opp.title}`}
                                          className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-destructive/30 bg-white text-destructive transition-colors hover:bg-destructive/10 dark:bg-zinc-900"
                                        >
                                          <Trash2 className="size-3.5" />
                                        </button>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>
                              );
                            };

                            const newestItem = stageItems[0];
                            const extraItems = stageItems.slice(1);

                            return (
                              <>
                                {newestItem ? renderOppCard(newestItem) : null}
                                {extraItems.length > 0 ? (
                                  <div
                                    className={cn(
                                      "grid transition-[grid-template-rows] duration-300 ease-in-out",
                                      isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                                    )}
                                  >
                                    <div className="overflow-hidden">
                                      <div className="flex flex-col gap-0 divide-y divide-border/70 border-t border-border/70 dark:divide-zinc-800 dark:border-zinc-800 md:gap-2.5 md:divide-y-0 md:border-t-0 md:pt-0.5">
                                        {extraItems.map(renderOppCard)}
                                      </div>
                                    </div>
                                  </div>
                                ) : null}
                              </>
                            );
                          })()}
                          {remainingCount > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedStage(
                                  activeExpandedStage === stage ? null : stage,
                                )
                              }
                              className="group/expand mx-3 my-2.5 inline-flex w-[calc(100%-1.5rem)] cursor-pointer items-center justify-between rounded-xl border border-border/80 bg-zinc-50/80 px-3 py-2 text-[11px] font-bold text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 dark:border-zinc-800 dark:bg-zinc-950/70 md:mx-0 md:my-0 md:w-full"
                            >
                              <span className="inline-flex items-center gap-2">
                                <span>{isExpanded ? "Mostrar menos" : "Ver todos"}</span>
                                {!isExpanded ? (
                                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-primary/40 bg-primary/15 px-1.5 text-[10px] font-black tabular-nums text-primary">
                                    +{remainingCount}
                                  </span>
                                ) : null}
                              </span>
                              <ChevronDown
                                className={cn(
                                  "size-4 text-muted-foreground transition-transform duration-200 group-hover/expand:text-primary",
                                  isExpanded && "rotate-180 text-primary",
                                )}
                              />
                            </button>
                          ) : null}
                        </>
                      )}
                      {isDropTarget && stageItems.length > 0 ? (
                        <div className="rounded-xl border border-dashed border-primary/60 bg-primary/10 py-2.5 text-center text-[10px] font-black uppercase tracking-wider text-primary">
                          Soltar en {STAGE_LABELS[stage]}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={cn("relative flex w-full min-w-0 flex-col", koreTableCardShellClass)}>
              <div className={koreTableTopBorderClass} aria-hidden />
              <div className={koreTableToolbarSectionClass}>
                <div className={koreTableToolbarGridClass}>
                  <div className="relative min-w-0 w-full">
                    <Search
                      className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      type="search"
                      placeholder="Buscar por oportunidad, cliente, encargado o etapa..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setListPage(1);
                      }}
                      className={koreTableSearchInputClass}
                    />
                  </div>
                  <div className="flex w-full shrink-0 items-center justify-end lg:w-auto">
                    <button
                      type="button"
                      onClick={() => openNew()}
                      className={koreTableOutlineButtonClass}
                    >
                      <Plus className="size-4 shrink-0" aria-hidden />
                      Nueva oportunidad
                    </button>
                  </div>
                </div>
              </div>
              <div className="w-full min-w-0 overflow-x-auto">
                <table className="w-full min-w-[820px] table-fixed border-collapse text-left text-xs">
                  <colgroup>
                    <col />
                    <col />
                    <col />
                    <col className="w-[172px]" />
                    <col className="w-[124px]" />
                    <col className="w-[122px]" />
                    <col className="w-[56px]" />
                  </colgroup>
                  <thead className="sticky top-0 z-10 bg-white dark:bg-black">
                    <tr className={koreTableHeadRowClass}>
                      <th className={cn("px-3 py-2 text-center text-[10px]", koreTableCellDividerClass)}>
                        Oportunidad
                      </th>
                      <th className={cn("px-3 py-2 text-center text-[10px]", koreTableCellDividerClass)}>
                        Cliente
                      </th>
                      <th className={cn("px-3 py-2 text-center text-[10px]", koreTableCellDividerClass)}>
                        Encargado
                      </th>
                      <th className={cn("whitespace-nowrap px-2.5 py-2 text-center text-[10px]", koreTableCellDividerClass)}>
                        Etapa
                      </th>
                      <th className={cn("whitespace-nowrap px-2.5 py-2 text-center text-[10px]", koreTableCellDividerClass)}>
                        Seguimiento
                      </th>
                      <th className={cn("whitespace-nowrap px-2.5 py-2 text-center text-[10px]", koreTableCellDividerClass)}>
                        Monto est.
                      </th>
                      <th className="whitespace-nowrap px-2 py-2 text-center text-[10px]">
                        Acc.
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-black">
                    {paginatedFiltered.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-14 text-center text-sm font-semibold text-muted-foreground"
                        >
                          {searchTerm.trim()
                            ? "Sin coincidencias con la búsqueda."
                            : "Sin oportunidades en esta etapa."}
                        </td>
                      </tr>
                    ) : (
                      <>
                        {paginatedFiltered.map((opp) => (
                          <tr
                            key={opp.id}
                            className={cn(
                              koreTableBodyRowClass,
                              "bg-white dark:bg-black dark:hover:bg-zinc-900",
                            )}
                          >
                            <td
                              title={opp.title}
                              className={cn("truncate px-3 py-2 font-bold text-foreground", koreTableCellDividerClass)}
                            >
                              {opp.title}
                            </td>
                            <td
                              title={opp.cliente?.nombre || "—"}
                              className={cn("truncate px-3 py-2 text-muted-foreground", koreTableCellDividerClass)}
                            >
                              {opp.cliente?.nombre || "—"}
                            </td>
                            <td
                              title={opp.owner?.nombre || "Sin asignar"}
                              className={cn("truncate px-3 py-2 text-muted-foreground", koreTableCellDividerClass)}
                            >
                              {opp.owner?.nombre || "Sin asignar"}
                            </td>
                            <td className={cn("px-2.5 py-2 text-center", koreTableCellDividerClass)}>
                              <StagePopover
                                value={opp.stage}
                                onChange={(nextStage) =>
                                  void handleMoveStage(opp.id, nextStage)
                                }
                                align="center"
                                compact
                              />
                            </td>
                            <td className={cn("whitespace-nowrap px-2.5 py-2 text-center tabular-nums", koreTableCellDividerClass)}>
                              {opp.expected_close_date ? (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1.5",
                                    isSeguimientoVencido(opp)
                                      ? "font-bold text-destructive"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {isSeguimientoVencido(opp) ? (
                                    <span
                                      title="Seguimiento vencido"
                                      className="relative flex size-2 shrink-0"
                                    >
                                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-destructive opacity-75" />
                                      <span className="relative inline-flex size-2 rounded-full bg-destructive" />
                                    </span>
                                  ) : null}
                                  {formatSeguimientoDate(opp.expected_close_date)}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className={cn("whitespace-nowrap px-2.5 py-2 text-right font-bold tabular-nums text-primary", koreTableCellDividerClass)}>
                              {formatCurrency(opp.estimated_amount, currency)}
                            </td>
                            <td className="px-2 py-2 text-center">
                              <OpportunityActionsPopover
                                oppTitle={opp.title}
                                canFollowUp={ACTIVE_FOLLOWUP_STAGES.has(opp.stage)}
                                canDelete={isSuper}
                                onFollowUp={() => openFollowUp(opp)}
                                onHistory={() => openHistory(opp.id)}
                                onEdit={() => openEdit(opp)}
                                onDelete={() => void handleDelete(opp)}
                              />
                            </td>
                          </tr>
                        ))}
                        <KoreTableFillerRows
                          pageSize={listPageSize}
                          renderedCount={paginatedFiltered.length}
                          colCount={7}
                          rowClassName="h-[53px]"
                        />
                      </>
                    )}
                  </tbody>
                </table>
              </div>
              {filtered.length > 0 ? (
                <KoreTablePaginationFooter
                  pageSize={listPageSize}
                  onPageSizeChange={(next) => {
                    setListPageSize(next);
                    setListPage(1);
                  }}
                  page={listPageSafe}
                  totalPages={listTotalPages}
                  onPageChange={setListPage}
                />
              ) : null}
            </div>
          )}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setDialogHovered(false);
        }}
      >
        <DialogContent
          showCloseButton={false}
          onMouseEnter={() => setDialogHovered(true)}
          onMouseLeave={() => setDialogHovered(false)}
          className="gap-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl shadow-black/50 dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-xl"
        >
          <DialogHeader className="border-b border-zinc-200 px-5 py-3.5 text-left dark:border-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <MorphHoverIcon
                    from={GitBranchIcon}
                    to={TrendingUpIcon}
                    hovered={dialogHovered}
                    size={18}
                    color="var(--primary)"
                    spring="snappy"
                  />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base font-black uppercase tracking-tight text-foreground">
                    {editing ? "Editar oportunidad" : "Nueva oportunidad"}
                  </DialogTitle>
                  <DialogDescription className="text-[11px] text-muted-foreground">
                    Registra los datos comerciales y el monto estimado.
                  </DialogDescription>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                aria-label="Cerrar"
                title="Cerrar"
                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary/50 bg-transparent text-primary transition-colors hover:bg-primary/10"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          </DialogHeader>

          <form onSubmit={(e) => void handleSave(e)} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Título *
                </Label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ej. Sistema web municipal"
                  className="h-10 rounded-xl border-zinc-300 bg-white text-sm dark:border-zinc-700/80 dark:bg-zinc-950/60"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Cliente
                </Label>
                <ClienteSearchInput
                  value={form.cliente_id}
                  onChange={(clienteId) =>
                    setForm((p) => ({ ...p, cliente_id: clienteId }))
                  }
                  clientes={catalogs?.clientes || []}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Responsable
                </Label>
                <ResponsableCombobox
                  value={form.owner_id}
                  onChange={(ownerId) =>
                    setForm((p) => ({ ...p, owner_id: ownerId }))
                  }
                  members={memberOptions}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    Monto ({currency})
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={form.estimated_amount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, estimated_amount: e.target.value }))
                    }
                    className="h-10 rounded-xl border-zinc-300 bg-white text-sm tabular-nums dark:border-zinc-700/80 dark:bg-zinc-950/60"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                    Seguimiento
                  </Label>
                  <Input
                    type="date"
                    value={form.expected_close_date}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, expected_close_date: e.target.value }))
                    }
                    className="h-10 rounded-xl border-zinc-300 bg-white text-sm dark:border-zinc-700/80 dark:bg-zinc-950/60"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Notas
                </Label>
                <Textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Contexto de la negociación..."
                  className="resize-none rounded-xl border-zinc-300 bg-white text-sm dark:border-zinc-700/80 dark:bg-zinc-950/60"
                />
              </div>
            </div>

            <DialogFooter className="mt-auto grid shrink-0 grid-cols-2 gap-2.5 border-t border-zinc-200 bg-zinc-50/70 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-950/40 sm:mt-0 sm:flex sm:items-center sm:justify-end sm:gap-2 sm:py-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                className="h-10 w-full rounded-xl border-zinc-300 bg-transparent px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-zinc-200/60 hover:text-foreground dark:border-zinc-700 dark:hover:bg-zinc-800 sm:h-9 sm:w-auto"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-10 w-full rounded-xl bg-primary px-5 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-sm hover:bg-primary/90 sm:h-9 sm:w-auto"
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(historyOpp)}
        onOpenChange={(open) => {
          if (!open) {
            setHistoryOppId(null);
            setHistoryHovered(false);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          onMouseEnter={() => setHistoryHovered(true)}
          onMouseLeave={() => setHistoryHovered(false)}
          className="gap-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl shadow-black/50 dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-4xl"
        >
          <DialogHeader className="border-b border-zinc-200 px-5 py-3.5 text-left dark:border-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <MorphHoverIcon
                    from={ClockIcon}
                    to={HistoryIcon}
                    hovered={historyHovered}
                    size={18}
                    color="var(--primary)"
                    spring="snappy"
                  />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base font-black uppercase tracking-tight text-foreground">
                    Bitácora de actividad
                  </DialogTitle>
                  <DialogDescription className="truncate text-[11px] text-muted-foreground">
                    {historyOpp
                      ? `${historyOpp.title} · ${historyOpp.cliente?.nombre || "Sin cliente"}`
                      : ""}
                  </DialogDescription>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHistoryOppId(null);
                  setHistoryHovered(false);
                }}
                aria-label="Cerrar"
                title="Cerrar"
                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary/50 bg-transparent text-primary transition-colors hover:bg-primary/10"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          </DialogHeader>

          {historyOpp ? (
            (() => {
              const entries = [...(historyOpp.activity_log || [])].reverse();
              const displayEntries: OpportunityActivityEntry[] =
                entries.length > 0
                  ? entries
                  : [
                      {
                        id: `fallback-${historyOpp.id}`,
                        type: "created",
                        at: historyOpp.created_at,
                        user_name: historyOpp.owner?.nombre || null,
                        to_stage: historyOpp.stage,
                        note: "Oportunidad creada",
                      },
                    ];

              const pageSize = isMobileHistory ? 5 : HISTORY_PAGE_SIZE;
              const totalPages = Math.max(
                1,
                Math.ceil(displayEntries.length / pageSize),
              );
              const safePage = Math.min(historyPage, totalPages - 1);
              const pageEntries = displayEntries.slice(
                safePage * pageSize,
                safePage * pageSize + pageSize,
              );
              const col1 = pageEntries.slice(0, 5);
              const col2 = pageEntries.slice(5, 10);

              const renderEntry = (entry: OpportunityActivityEntry) => {
                const entryStage = entry.to_stage || historyOpp.stage;
                const stageIcon = STAGE_ICONS[entryStage];
                const stageTextColor = STAGE_TEXT_COLOR[entryStage];
                const isEntryHovered = hoveredHistoryEntryId === entry.id;
                const description =
                  entry.type === "stage_change" &&
                  entry.from_stage &&
                  entry.to_stage
                    ? `${STAGE_LABELS[entry.from_stage]} → ${STAGE_LABELS[entry.to_stage]}`
                    : entry.type === "followup_call"
                      ? "Seguimiento registrado"
                      : entry.type === "created" && entry.to_stage
                        ? `Creada en ${STAGE_LABELS[entry.to_stage]}`
                        : entry.note || "Datos actualizados";
                const showNote =
                  entry.type === "followup_call" &&
                  entry.note &&
                  entry.note !== "Seguimiento registrado" &&
                  entry.note !== "Llamada de seguimiento registrada";
                const isNoteExpanded = expandedHistoryEntryId === entry.id;
                const hiddenByExpandedNote =
                  expandedHistoryEntryId !== null && !isNoteExpanded;

                return (
                  <li
                    key={entry.id}
                    onMouseEnter={() => setHoveredHistoryEntryId(entry.id)}
                    onMouseLeave={() =>
                      setHoveredHistoryEntryId((prev) =>
                        prev === entry.id ? null : prev,
                      )
                    }
                    className={cn(
                      "grid min-w-0 transition-[grid-template-rows,opacity,margin] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      hiddenByExpandedNote
                        ? "pointer-events-none !mt-0 grid-rows-[0fr] opacity-0"
                        : "grid-rows-[1fr] opacity-100",
                    )}
                  >
                    <div className={cn("min-w-0", hiddenByExpandedNote && "overflow-hidden")}>
                      <div className="relative min-w-0">
                        <span
                          aria-hidden
                          className="absolute top-1.5 -left-8 flex size-6 items-center justify-center rounded-full border border-border/80 bg-white ring-4 ring-white transition-colors dark:border-zinc-700/80 dark:bg-zinc-950 dark:ring-zinc-900"
                        >
                          <MorphHoverIcon
                            from={stageIcon.from}
                            to={stageIcon.to}
                            hovered={isEntryHovered}
                            size={13}
                            color={stageIcon.color}
                            spring="snappy"
                          />
                        </span>
                        <div
                          onClick={() => {
                            if (!showNote) return;
                            setExpandedHistoryEntryId((prev) =>
                              prev === entry.id ? null : entry.id,
                            );
                          }}
                          className={cn(
                            "flex min-h-[96px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-border/70 bg-zinc-50/60 px-3 py-2 text-left transition-colors hover:border-primary/40 dark:border-zinc-800 dark:bg-zinc-950/50",
                            showNote && "cursor-pointer",
                            isNoteExpanded && "border-primary/50",
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold text-foreground">
                                {entry.type === "followup_call" ? (
                                  <CalendarCheck className="size-3 shrink-0 text-amber-500" />
                                ) : null}
                                <span className="truncate">{description}</span>
                              </p>
                              <span
                                className={cn(
                                  "shrink-0 text-[10px] font-bold",
                                  stageTextColor,
                                )}
                              >
                                {STAGE_LABELS[entryStage]}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-[10px] font-medium tabular-nums text-muted-foreground">
                              {formatActivityDateTime(entry.at)}
                            </p>
                            <p
                              className={cn(
                                "mt-1 min-h-[16px] text-[11px] leading-[16px] transition-all duration-200",
                                showNote
                                  ? isNoteExpanded
                                    ? "whitespace-pre-wrap break-words text-foreground/90"
                                    : "truncate text-foreground/85"
                                  : "select-none text-transparent",
                              )}
                              aria-hidden={!showNote}
                              title={
                                showNote && !isNoteExpanded
                                  ? "Clic para ver nota completa"
                                  : undefined
                              }
                            >
                              {showNote ? entry.note : "\u00A0"}
                            </p>
                          </div>
                          <div className="mt-1.5 space-y-1 border-t border-border/60 pt-1.5 dark:border-zinc-800/80">
                            <p
                              className={cn(
                                "min-h-[14px] text-[10px] font-semibold leading-[14px]",
                                entry.next_followup_date
                                  ? "text-violet-500 dark:text-violet-400"
                                  : "select-none text-transparent",
                              )}
                              aria-hidden={!entry.next_followup_date}
                            >
                              {entry.next_followup_date
                                ? `Próximo seguimiento: ${formatSeguimientoDate(entry.next_followup_date)}`
                                : "\u00A0"}
                            </p>
                            <p
                              className={cn(
                                "min-h-[14px] text-left text-[10px] font-medium leading-[14px]",
                                entry.user_name
                                  ? "text-muted-foreground"
                                  : "select-none text-transparent",
                              )}
                              aria-hidden={!entry.user_name}
                            >
                              {entry.user_name ? `Por ${entry.user_name}` : "\u00A0"}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              };

              return (
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="custom-scrollbar flex-1 overflow-y-auto px-2.5 py-3 sm:px-5 sm:py-4 md:h-[692px] md:flex-none">
                    {(() => {
                      const hasExpanded = expandedHistoryEntryId !== null;
                      const expandedInCol1 =
                        hasExpanded && col1.some((e) => e.id === expandedHistoryEntryId);
                      const expandedInCol2 =
                        hasExpanded && col2.some((e) => e.id === expandedHistoryEntryId);

                      return (
                        <div
                          className={cn(
                            "grid grid-cols-1 gap-3 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                            !hasExpanded && "md:grid-cols-2 md:gap-5",
                          )}
                        >
                          {!expandedInCol2 ? (
                            <ol className="relative min-w-0 space-y-3 pl-8">
                              <span
                                aria-hidden
                                className={cn(
                                  "absolute top-3 bottom-3 left-[11px] w-px bg-border transition-opacity duration-500 dark:bg-zinc-800",
                                  hasExpanded && "opacity-0",
                                )}
                              />
                              {col1.map(renderEntry)}
                            </ol>
                          ) : null}

                          {!expandedInCol1 ? (
                            col2.length > 0 ? (
                              <ol className="relative min-w-0 space-y-3 pl-8">
                                <span
                                  aria-hidden
                                  className={cn(
                                    "absolute top-3 bottom-3 left-[11px] w-px bg-border transition-opacity duration-500 dark:bg-zinc-800",
                                    hasExpanded && "opacity-0",
                                  )}
                                />
                                {col2.map(renderEntry)}
                              </ol>
                            ) : !hasExpanded ? (
                              <div className="hidden md:block" aria-hidden />
                            ) : null
                          ) : null}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="mt-auto flex shrink-0 items-center justify-end gap-3 border-t border-zinc-200 bg-zinc-50/70 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-950/40 sm:mt-0 sm:py-3">
                    <button
                      type="button"
                      disabled={safePage === 0}
                      onClick={() => setHistoryPage((p) => Math.max(0, p - 1))}
                      aria-label="Página anterior"
                      className="flex size-8 cursor-pointer items-center justify-center rounded-xl border border-zinc-300 bg-white text-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <span className="min-w-[52px] text-center text-xs font-black tabular-nums text-foreground">
                      {safePage + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages - 1}
                      onClick={() =>
                        setHistoryPage((p) => Math.min(totalPages - 1, p + 1))
                      }
                      aria-label="Página siguiente"
                      className="flex size-8 cursor-pointer items-center justify-center rounded-xl border border-zinc-300 bg-white text-foreground transition-colors hover:border-primary/50 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })()
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(followUpOpp)}
        onOpenChange={(open) => {
          if (!open) {
            setFollowUpOpp(null);
            setFollowUpHovered(false);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          onMouseEnter={() => setFollowUpHovered(true)}
          onMouseLeave={() => setFollowUpHovered(false)}
          className="gap-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl shadow-black/50 dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-md"
        >
          <DialogHeader className="border-b border-zinc-200 px-5 py-3.5 text-left dark:border-zinc-800">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <MorphHoverIcon
                    from={CalendarClockIcon}
                    to={CalendarCheckIcon}
                    hovered={followUpHovered}
                    size={18}
                    color="var(--primary)"
                    spring="snappy"
                  />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="text-base font-black uppercase tracking-tight text-foreground">
                    Registrar seguimiento
                  </DialogTitle>
                  <DialogDescription className="truncate text-[11px] text-muted-foreground">
                    {followUpOpp
                      ? `${followUpOpp.title} · ${followUpOpp.cliente?.nombre || "Sin cliente"}`
                      : ""}
                  </DialogDescription>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFollowUpOpp(null);
                  setFollowUpHovered(false);
                }}
                aria-label="Cerrar"
                title="Cerrar"
                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary/50 bg-transparent text-primary transition-colors hover:bg-primary/10"
              >
                <XIcon className="size-4" />
              </button>
            </div>
          </DialogHeader>

          <form
            onSubmit={(e) => void handleSaveFollowUp(e)}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div className="rounded-xl border border-border/80 bg-zinc-50/70 px-3.5 py-2.5 text-[11px] text-muted-foreground dark:border-zinc-800 dark:bg-zinc-950/60">
                <p className="font-bold text-foreground">
                  Seguimiento registrado hoy ({formatSeguimientoDate(format(new Date(), "yyyy-MM-dd"))})
                </p>
                <p className="mt-0.5">
                  El próximo seguimiento se preselecciona +5 días hábiles, y puedes ajustarlo abajo.
                </p>
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Próxima fecha de seguimiento *
                </Label>
                <Input
                  type="date"
                  required
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                  className="h-10 rounded-xl border-zinc-300 bg-white text-sm dark:border-zinc-700/80 dark:bg-zinc-950/60"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                  Nota del seguimiento (opcional)
                </Label>
                <Textarea
                  rows={3}
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                  placeholder="Ej. Se contactó al cliente, pidió volver a escribir el próximo lunes..."
                  className="resize-none rounded-xl border-zinc-300 bg-white text-sm dark:border-zinc-700/80 dark:bg-zinc-950/60"
                />
              </div>
            </div>

            <DialogFooter className="mt-auto grid shrink-0 grid-cols-2 gap-2.5 border-t border-zinc-200 bg-zinc-50/70 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-950/40 sm:mt-0 sm:flex sm:items-center sm:justify-end sm:gap-2 sm:py-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFollowUpOpp(null);
                  setFollowUpHovered(false);
                }}
                className="h-10 w-full rounded-xl border-zinc-300 bg-transparent px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-zinc-200/60 hover:text-foreground dark:border-zinc-700 dark:hover:bg-zinc-800 sm:h-9 sm:w-auto"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={savingFollowUp}
                className="h-10 w-full rounded-xl bg-primary px-5 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-sm hover:bg-primary/90 sm:h-9 sm:w-auto"
              >
                {savingFollowUp ? <Loader2 className="size-4 animate-spin" /> : null}
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
