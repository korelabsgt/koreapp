"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import { toast } from "react-toastify";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { ModuleInboxButton } from "@/components/(Kore)/notifications/ModuleInboxButton";
import { getProjectsForBilling } from "@/components/(Kore)/finanzas/lib/cobros-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { FileDropzone } from "@/components/ui/file-dropzone";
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
import { uploadBmsFile } from "@/lib/bms/storage";
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  formatCurrency,
  type BmsExpense,
} from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  createBmsExpense,
  deleteBmsExpense,
  getBmsExpenses,
  openExpenseReceipt,
  updateBmsExpense,
} from "./lib/actions";

interface ExpenseFormState {
  fecha: string;
  monto: string;
  tipo: string;
  proveedor: string;
  descripcion: string;
  metodo_pago: string;
  es_deducible: boolean;
  proyecto_id: string;
  comprobante_url: string;
}

const EMPTY_FORM: ExpenseFormState = {
  fecha: new Date().toISOString().split("T")[0],
  monto: "",
  tipo: "Hosting/Vercel/Supabase",
  proveedor: "",
  descripcion: "",
  metodo_pago: "Transferencia",
  es_deducible: true,
  proyecto_id: "",
  comprobante_url: "",
};

export function GastosClient({ embedded = false }: { embedded?: boolean } = {}) {
  const { organization } = useUserContext();
  const currency = organization?.currency || "GTQ";
  const queryClient = useQueryClient();

  const [monthFilter, setMonthFilter] = useState(
    new Date().toISOString().slice(0, 7),
  );
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [deductibleFilter, setDeductibleFilter] = useState<
    "all" | "yes" | "no"
  >("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<BmsExpense | null>(null);
  const [form, setForm] = useState<ExpenseFormState>(EMPTY_FORM);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ["bms-expenses"],
    queryFn: () => getBmsExpenses(),
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["bms-billing-projects"],
    queryFn: () => getProjectsForBilling(),
  });

  const filtered = useMemo(() => {
    return expenses.filter((g) => {
      if (monthFilter && !g.fecha?.startsWith(monthFilter)) return false;
      if (categoryFilter !== "all" && g.tipo !== categoryFilter) return false;
      if (projectFilter !== "all") {
        if (projectFilter === "none" && g.proyecto_id) return false;
        if (projectFilter !== "none" && g.proyecto_id !== projectFilter) return false;
      }
      if (deductibleFilter === "yes" && !g.es_deducible) return false;
      if (deductibleFilter === "no" && g.es_deducible) return false;
      return true;
    });
  }, [expenses, monthFilter, categoryFilter, projectFilter, deductibleFilter]);

  const totalPeriod = filtered.reduce((acc, g) => acc + g.monto, 0);
  const totalDeductible = filtered
    .filter((g) => g.es_deducible)
    .reduce((acc, g) => acc + g.monto, 0);
  const selectedProject =
    projectFilter !== "all" && projectFilter !== "none"
      ? projects.find((p) => p.id === projectFilter)
      : null;

  const openNew = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setReceiptFile(null);
    setDialogOpen(true);
  };

  const openEdit = (g: BmsExpense) => {
    setEditing(g);
    setForm({
      fecha: g.fecha ? g.fecha.split("T")[0] : EMPTY_FORM.fecha,
      monto: String(g.monto),
      tipo: g.tipo,
      proveedor: g.proveedor || "",
      descripcion: g.descripcion,
      metodo_pago: g.metodo_pago || "Transferencia",
      es_deducible: Boolean(g.es_deducible),
      proyecto_id: g.proyecto_id || "",
      comprobante_url: g.comprobante_url || "",
    });
    setReceiptFile(null);
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let receiptPath = form.comprobante_url;
      if (receiptFile) {
        const fd = new FormData();
        fd.append("file", receiptFile);
        fd.append("folder", "expenses");
        const up = await uploadBmsFile(fd);
        if (up.error || !up.path) {
          toast.error(up.error || "Error subiendo factura.");
          return;
        }
        receiptPath = up.path;
      }

      const payload = {
        ...form,
        monto: Number(form.monto) || 0,
        proyecto_id: form.proyecto_id === "__none__" ? "" : form.proyecto_id,
        comprobante_url: receiptPath,
      };

      const res = editing
        ? await updateBmsExpense(editing.id, payload)
        : await createBmsExpense(payload);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(editing ? "Gasto actualizado." : "Gasto registrado.");
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["bms-expenses"] });
      await queryClient.invalidateQueries({ queryKey: ["flujo-caja"] });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenReceipt = async (path: string) => {
    const res = await openExpenseReceipt(path);
    if (res.error || !res.url) {
      toast.error(res.error || "No se pudo abrir la factura.");
      return;
    }
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const handleDelete = async (id: string) => {
    const res = await deleteBmsExpense(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Gasto eliminado.");
    await queryClient.invalidateQueries({ queryKey: ["bms-expenses"] });
  };

  return (
    <div
      className={cn(
        "relative flex w-full flex-col gap-3 text-foreground sm:gap-5",
        !embedded && "mx-auto max-w-[1680px] px-0 pt-3 pb-8 md:px-6 md:pt-6",
      )}
    >
      {!embedded ? (
        <div className="flex flex-col gap-3 px-3 sm:flex-row sm:items-end sm:justify-between md:px-0">
          <div className="space-y-1">
            <Link
              href="/kore/finanzas"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:opacity-80"
            >
              <ArrowLeft className="size-3.5" />
              Volver
            </Link>
            <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
              Gestión de <span className="text-primary">Gastos</span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Controla facturas, gastos deducibles y rentabilidad por proyecto.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ModuleInboxButton module="expenses" />
          </div>
        </div>
      ) : null}

      {/* KPIs del período */}
      <div className="grid grid-cols-1 gap-3 px-3 sm:grid-cols-3 md:px-0">
        <div className="rounded-2xl border border-border bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            Total gastado (período)
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-primary">
            {formatCurrency(totalPeriod, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            Gastos deducibles
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-emerald-500">
            {formatCurrency(totalDeductible, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            {selectedProject ? `Margen · ${selectedProject.nombre}` : "Registros filtrados"}
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-foreground">
            {selectedProject
              ? formatCurrency(selectedProject.valor - totalPeriod, currency)
              : filtered.length}
          </p>
        </div>
      </div>

      <div className={koreTableCardShellClass}>
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-300/80 px-5 py-3.5 dark:border-zinc-600/70">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
            <Receipt className="size-4 text-primary" />
            Gastos registrados
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-9 w-40 rounded-lg bg-white text-xs dark:bg-zinc-900"
            />
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="h-9 w-44 rounded-lg bg-white text-xs dark:bg-zinc-900">
                <SelectValue placeholder="Categoría" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las categorías</SelectItem>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={projectFilter} onValueChange={setProjectFilter}>
              <SelectTrigger className="h-9 w-44 rounded-lg bg-white text-xs dark:bg-zinc-900">
                <SelectValue placeholder="Proyecto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los proyectos</SelectItem>
                <SelectItem value="none">Gasto general</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={deductibleFilter}
              onValueChange={(v) => setDeductibleFilter(v as "all" | "yes" | "no")}
            >
              <SelectTrigger className="h-9 w-36 rounded-lg bg-white text-xs dark:bg-zinc-900">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Deducible: Todos</SelectItem>
                <SelectItem value="yes">Solo deducibles</SelectItem>
                <SelectItem value="no">No deducibles</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              onClick={openNew}
              className="h-9 cursor-pointer rounded-xl text-xs"
            >
              <Plus className="size-4" />
              Nuevo gasto
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Cargando gastos…
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            No hay gastos registrados para los filtros seleccionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={koreTableHeadRowClass}>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Fecha
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Categoría
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Descripción / Proveedor
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Proyecto
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Deducible
                  </th>
                  <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                    Monto
                  </th>
                  <th className="px-4 py-3.5 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((g) => (
                  <tr key={g.id} className={koreTableBodyRowClass}>
                    <td className={cn("whitespace-nowrap px-4 py-3 text-center text-xs text-muted-foreground", koreTableCellDividerClass)}>
                      {g.fecha ? g.fecha.split("T")[0] : "—"}
                    </td>
                    <td className={cn("whitespace-nowrap px-4 py-3 text-center", koreTableCellDividerClass)}>
                      <span className="inline-flex rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-black uppercase text-primary">
                        {g.tipo}
                      </span>
                    </td>
                    <td className={cn("px-4 py-3", koreTableCellDividerClass)}>
                      <p className="font-bold text-foreground">{g.descripcion}</p>
                      {g.proveedor ? (
                        <p className="text-[11px] text-muted-foreground">{g.proveedor}</p>
                      ) : null}
                    </td>
                    <td className={cn("px-4 py-3 text-xs text-muted-foreground", koreTableCellDividerClass)}>
                      {g.proyecto?.nombre || "General"}
                    </td>
                    <td className={cn("px-4 py-3 text-center text-xs font-bold", koreTableCellDividerClass)}>
                      {g.es_deducible ? (
                        <span className="text-emerald-500">Sí</span>
                      ) : (
                        <span className="text-muted-foreground">No</span>
                      )}
                    </td>
                    <td className={cn("whitespace-nowrap px-4 py-3 text-right font-black tabular-nums text-foreground", koreTableCellDividerClass)}>
                      {formatCurrency(g.monto, currency)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        {g.comprobante_url ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleOpenReceipt(g.comprobante_url!)}
                            title="Ver factura / recibo"
                          >
                            <FileText className="size-3.5" />
                          </Button>
                        ) : null}
                        <Button type="button" size="sm" variant="outline" onClick={() => openEdit(g)}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDelete(g.id)}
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
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              {editing ? "Editar Gasto" : "Nuevo Gasto"}
            </DialogTitle>
            <DialogDescription>
              Adjunta la factura o recibo y asócialo a un proyecto si aplica.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fecha *</Label>
                <Input
                  required
                  type="date"
                  value={form.fecha}
                  onChange={(e) => setForm((p) => ({ ...p, fecha: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Monto ({currency}) *</Label>
                <Input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.monto}
                  onChange={(e) => setForm((p) => ({ ...p, monto: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Categoría *</Label>
                <Select
                  value={form.tipo}
                  onValueChange={(v) => setForm((p) => ({ ...p, tipo: v }))}
                >
                  <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Método de pago</Label>
                <Select
                  value={form.metodo_pago}
                  onValueChange={(v) => setForm((p) => ({ ...p, metodo_pago: v }))}
                >
                  <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Proveedor</Label>
              <Input
                value={form.proveedor}
                onChange={(e) => setForm((p) => ({ ...p, proveedor: e.target.value }))}
                placeholder="Ej. Vercel Inc., Supabase, Namecheap..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Descripción *</Label>
              <Input
                required
                value={form.descripcion}
                onChange={(e) => setForm((p) => ({ ...p, descripcion: e.target.value }))}
                placeholder="Ej. Plan Pro mensual"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Proyecto asociado (opcional)</Label>
                <Select
                  value={form.proyecto_id || "__none__"}
                  onValueChange={(v) =>
                    setForm((p) => ({ ...p, proyecto_id: v === "__none__" ? "" : v }))
                  }
                >
                  <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                    <SelectValue placeholder="Gasto general" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Gasto general</SelectItem>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2 dark:border-zinc-700">
                <div>
                  <p className="text-xs font-bold text-foreground">¿Es deducible?</p>
                  <p className="text-[10px] text-muted-foreground">Con factura fiscal</p>
                </div>
                <Switch
                  checked={form.es_deducible}
                  onCheckedChange={(checked) =>
                    setForm((p) => ({ ...p, es_deducible: checked }))
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Factura o recibo (imagen o PDF)</Label>
              <FileDropzone value={receiptFile} onChange={setReceiptFile} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Guardar gasto
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
