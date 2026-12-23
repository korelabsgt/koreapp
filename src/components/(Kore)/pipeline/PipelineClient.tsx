"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  GitBranch,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "react-toastify";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  koreTableAccentBarClass,
  koreTableBodyRowClass,
  koreTableCardShellClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
} from "@/components/ui/kore-table";
import {
  OPPORTUNITY_STAGES,
  formatCurrency,
  type CrmOpportunity,
  type OpportunityStage,
} from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  createOpportunity,
  deleteOpportunity,
  getOpportunities,
  getPipelineCatalogs,
  moveOpportunityStage,
  updateOpportunity,
} from "./lib/actions";

const STAGE_BADGE: Record<OpportunityStage, string> = {
  Prospecto: "border-zinc-500/30 bg-zinc-500/10 text-zinc-400",
  "Propuesta enviada": "border-sky-500/30 bg-sky-500/10 text-sky-400",
  Negociación: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  Ganado: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  Perdido: "border-destructive/30 bg-destructive/10 text-destructive",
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

const EMPTY_FORM: OppFormState = {
  title: "",
  cliente_id: "",
  stage: "Prospecto",
  estimated_amount: "0",
  expected_close_date: "",
  owner_id: "",
  notes: "",
};

export function PipelineClient({ embedded = false }: { embedded?: boolean } = {}) {
  const { organization } = useUserContext();
  const currency = organization?.currency || "GTQ";
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<"board" | "list">("board");
  const [stageFilter, setStageFilter] = useState<OpportunityStage | "all">("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CrmOpportunity | null>(null);
  const [form, setForm] = useState<OppFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const { data: opportunities = [], isLoading } = useQuery({
    queryKey: ["bms-pipeline"],
    queryFn: () => getOpportunities(),
  });

  const { data: catalogs } = useQuery({
    queryKey: ["bms-pipeline-catalogs"],
    queryFn: () => getPipelineCatalogs(),
  });

  const filtered = useMemo(() => {
    if (stageFilter === "all") return opportunities;
    return opportunities.filter((o) => o.stage === stageFilter);
  }, [opportunities, stageFilter]);

  const openNew = (defaultStage: OpportunityStage = "Prospecto") => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, stage: defaultStage });
    setDialogOpen(true);
  };

  const openEdit = (opp: CrmOpportunity) => {
    setEditing(opp);
    setForm({
      title: opp.title,
      cliente_id: opp.cliente_id || "",
      stage: opp.stage,
      estimated_amount: String(opp.estimated_amount ?? 0),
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
    await queryClient.invalidateQueries({ queryKey: ["bms-pipeline"] });
  };

  const handleMoveStage = async (id: string, nextStage: OpportunityStage) => {
    const res = await moveOpportunityStage(id, nextStage);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Etapa actualizada a ${nextStage}.`);
    await queryClient.invalidateQueries({ queryKey: ["bms-pipeline"] });
  };

  const handleDelete = async (id: string) => {
    const res = await deleteOpportunity(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Oportunidad eliminada.");
    await queryClient.invalidateQueries({ queryKey: ["bms-pipeline"] });
  };

  return (
    <div
      className={cn(
        "relative flex w-full flex-col gap-3 text-foreground sm:gap-5",
        !embedded && "mx-auto max-w-7xl px-0 pt-3 pb-8 md:px-6 md:pt-6",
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
              Pipeline de <span className="text-primary">Oportunidades</span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Seguimiento comercial desde prospecto hasta cierre ganado o perdido.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Tabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as "board" | "list")}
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
          Cargando pipeline…
        </div>
      ) : viewMode === "board" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 md:px-0">
            {embedded ? (
              <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-white p-1 dark:border-zinc-700 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setViewMode("board")}
                  className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-primary-foreground transition-colors"
                >
                  Tablero
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className="cursor-pointer rounded-lg px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                >
                  Lista
                </button>
              </div>
            ) : (
              <div />
            )}
            <Button
              type="button"
              onClick={() => openNew()}
              className="h-9 cursor-pointer rounded-xl text-xs"
            >
              <Plus className="size-4" />
              Nueva oportunidad
            </Button>
          </div>
        <div className="grid grid-cols-1 gap-4 overflow-x-auto px-3 pb-2 md:grid-cols-2 md:px-0 xl:grid-cols-5">
          {OPPORTUNITY_STAGES.map((stage) => {
            const stageItems = opportunities.filter((o) => o.stage === stage);
            const stageTotal = stageItems.reduce(
              (acc, cur) => acc + cur.estimated_amount,
              0,
            );
            return (
              <div
                key={stage}
                className="flex min-w-[220px] flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
              >
                <div className="h-1 w-full bg-primary/70" aria-hidden />
                <div className="flex items-center justify-between border-b border-border px-3.5 py-3 dark:border-zinc-800">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-foreground">
                      {stage}
                    </p>
                    <p className="text-[11px] font-bold tabular-nums text-primary">
                      {formatCurrency(stageTotal, currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNew(stage)}
                    className="flex size-7 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                    title={`Agregar en ${stage}`}
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-3">
                  {stageItems.length === 0 ? (
                    <p className="py-6 text-center text-[11px] text-muted-foreground">
                      Sin oportunidades
                    </p>
                  ) : (
                    stageItems.map((opp) => (
                      <div
                        key={opp.id}
                        className="space-y-2 rounded-xl border border-border/80 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold leading-snug text-foreground">
                            {opp.title}
                          </p>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(opp)}
                              className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-primary/10 hover:text-primary"
                            >
                              <Pencil className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(opp.id)}
                              className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {opp.cliente?.nombre || "Sin cliente"}
                        </p>
                        <p className="text-xs font-black tabular-nums text-primary">
                          {formatCurrency(opp.estimated_amount, currency)}
                        </p>
                        <Select
                          value={opp.stage}
                          onValueChange={(val) =>
                            void handleMoveStage(opp.id, val as OpportunityStage)
                          }
                        >
                          <SelectTrigger className="h-7 w-full rounded-lg bg-white text-[10px] font-bold dark:bg-zinc-900">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {OPPORTUNITY_STAGES.map((st) => (
                              <SelectItem key={st} value={st} className="text-xs">
                                {st}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
        </div>
      ) : (
        <div className={koreTableCardShellClass}>
          <div className={koreTableAccentBarClass} aria-hidden />
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-300/80 px-5 py-3.5 dark:border-zinc-600/70">
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
              <GitBranch className="size-4 text-primary" />
              Oportunidades ({filtered.length})
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {embedded ? (
                <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-950">
                  <button
                    type="button"
                    onClick={() => setViewMode("board")}
                    className="cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Tablero
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className="cursor-pointer rounded-lg bg-primary px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-primary-foreground transition-colors"
                  >
                    Lista
                  </button>
                </div>
              ) : null}
              <Select
                value={stageFilter}
                onValueChange={(v) => setStageFilter(v as OpportunityStage | "all")}
              >
                <SelectTrigger className="h-9 w-48 rounded-lg bg-white text-xs dark:bg-zinc-900">
                  <SelectValue placeholder="Filtrar etapa" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas las etapas</SelectItem>
                  {OPPORTUNITY_STAGES.map((st) => (
                    <SelectItem key={st} value={st}>
                      {st}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                onClick={() => openNew()}
                className="h-9 cursor-pointer rounded-xl text-xs"
              >
                <Plus className="size-4" />
                Nueva oportunidad
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={koreTableHeadRowClass}>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Oportunidad
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Cliente
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Etapa
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Monto est.
                  </th>
                  <th className="px-4 py-3.5 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((opp) => (
                  <tr key={opp.id} className={koreTableBodyRowClass}>
                    <td className={cn("px-4 py-3 font-bold text-foreground", koreTableCellDividerClass)}>
                      {opp.title}
                    </td>
                    <td className={cn("px-4 py-3 text-muted-foreground", koreTableCellDividerClass)}>
                      {opp.cliente?.nombre || "—"}
                    </td>
                    <td className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                      <span
                        className={cn(
                          "inline-flex rounded-md border px-2 py-0.5 text-[10px] font-black uppercase",
                          STAGE_BADGE[opp.stage],
                        )}
                      >
                        {opp.stage}
                      </span>
                    </td>
                    <td className={cn("px-4 py-3 text-right font-bold tabular-nums text-primary", koreTableCellDividerClass)}>
                      {formatCurrency(opp.estimated_amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openEdit(opp)}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDelete(opp.id)}
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              {editing ? "Editar Oportunidad" : "Nueva Oportunidad"}
            </DialogTitle>
            <DialogDescription>
              Registra los datos comerciales y el monto estimado.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Título *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Ej. Sistema web municipal"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Cliente</Label>
                <ClienteSearchInput
                  value={form.cliente_id}
                  onChange={(clienteId) =>
                    setForm((p) => ({ ...p, cliente_id: clienteId }))
                  }
                  clientes={catalogs?.clientes || []}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Etapa</Label>
                <Select
                  value={form.stage}
                  onValueChange={(v) =>
                    setForm((p) => ({ ...p, stage: v as OpportunityStage }))
                  }
                >
                  <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OPPORTUNITY_STAGES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Monto estimado ({currency})</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.estimated_amount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, estimated_amount: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Cierre estimado</Label>
                <Input
                  type="date"
                  value={form.expected_close_date}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, expected_close_date: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Responsable</Label>
              <Select
                value={form.owner_id || "__none__"}
                onValueChange={(v) =>
                  setForm((p) => ({ ...p, owner_id: v === "__none__" ? "" : v }))
                }
              >
                <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                  <SelectValue placeholder="Asignar responsable" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Sin asignar</SelectItem>
                  {(catalogs?.members || []).map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.nombre || "Sin nombre"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Notas</Label>
              <Textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Contexto de la negociación..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
