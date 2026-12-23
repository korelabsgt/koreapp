"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  FileCheck,
  Loader2,
  Plus,
  Split,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "react-toastify";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  koreTableCellDividerClass,
  koreTableHeadRowClass,
} from "@/components/ui/kore-table";
import { uploadBmsFile } from "@/lib/bms/storage";
import {
  PAYMENT_METHODS,
  formatCurrency,
  type PaymentMethod,
  type PaymentPlan,
  type PaymentPlanStatus,
} from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  createPaymentPlan,
  createSplit5050Plan,
  deletePaymentPlan,
  getPaymentPlans,
  getProjectsForBilling,
  markPaymentPlanPaid,
  openPaymentReceipt,
} from "./lib/cobros-actions";

const STATUS_BADGE: Record<PaymentPlanStatus, string> = {
  Pendiente: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  Vencido: "border-destructive/30 bg-destructive/10 text-destructive",
  Pagado: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
};

export function CobrosPanel() {
  const { organization } = useUserContext();
  const currency = organization?.currency || "GTQ";
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<PaymentPlanStatus | "all">("all");
  const [newOpen, setNewOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<PaymentPlan | null>(null);

  const [planForm, setPlanForm] = useState({
    proyecto_id: "",
    concept: "",
    amount: "",
    due_date: new Date().toISOString().split("T")[0],
    notes: "",
  });

  const [splitForm, setSplitForm] = useState({
    proyecto_id: "",
    total: "",
    first_due_date: new Date().toISOString().split("T")[0],
    second_due_date: new Date(Date.now() + 30 * 86400_000).toISOString().split("T")[0],
  });

  const [payForm, setPayForm] = useState<{
    paid_at: string;
    payment_method: PaymentMethod;
    reference_number: string;
    notes: string;
  }>({
    paid_at: new Date().toISOString().split("T")[0],
    payment_method: "Transferencia",
    reference_number: "",
    notes: "",
  });
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["bms-payment-plans"],
    queryFn: () => getPaymentPlans(),
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["bms-billing-projects"],
    queryFn: () => getProjectsForBilling(),
  });

  const filtered = useMemo(() => {
    if (statusFilter === "all") return plans;
    return plans.filter((p) => p.computed_status === statusFilter);
  }, [plans, statusFilter]);

  const summary = useMemo(() => {
    let cobrado = 0;
    let pendiente = 0;
    let vencido = 0;
    for (const p of plans) {
      if (p.computed_status === "Pagado") cobrado += p.amount;
      else if (p.computed_status === "Vencido") {
        pendiente += p.amount;
        vencido += p.amount;
      } else {
        pendiente += p.amount;
      }
    }
    return { cobrado, pendiente, vencido };
  }, [plans]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createPaymentPlan({
      proyecto_id: planForm.proyecto_id,
      concept: planForm.concept,
      amount: Number(planForm.amount) || 0,
      due_date: planForm.due_date,
      notes: planForm.notes,
    });
    setSubmitting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Cuota agregada al plan de pagos.");
    setNewOpen(false);
    setPlanForm({
      proyecto_id: "",
      concept: "",
      amount: "",
      due_date: new Date().toISOString().split("T")[0],
      notes: "",
    });
    await queryClient.invalidateQueries({ queryKey: ["bms-payment-plans"] });
  };

  const handleSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createSplit5050Plan({
      proyecto_id: splitForm.proyecto_id,
      total: Number(splitForm.total) || 0,
      first_due_date: splitForm.first_due_date,
      second_due_date: splitForm.second_due_date,
    });
    setSubmitting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Plan 50% / 50% creado.");
    setSplitOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["bms-payment-plans"] });
  };

  const handleMarkPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    setSubmitting(true);
    try {
      let receiptPath = "";
      if (receiptFile) {
        const fd = new FormData();
        fd.append("file", receiptFile);
        fd.append("folder", "receipts");
        const up = await uploadBmsFile(fd);
        if (up.error || !up.path) {
          toast.error(up.error || "Error subiendo comprobante.");
          return;
        }
        receiptPath = up.path;
      }

      const res = await markPaymentPlanPaid(payTarget.id, {
        ...payForm,
        receipt_path: receiptPath,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Pago registrado con éxito.");
      setPayTarget(null);
      setReceiptFile(null);
      await queryClient.invalidateQueries({ queryKey: ["bms-payment-plans"] });
      await queryClient.invalidateQueries({ queryKey: ["flujo-caja"] });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenReceipt = async (path: string) => {
    const res = await openPaymentReceipt(path);
    if (res.error || !res.url) {
      toast.error(res.error || "No se pudo abrir el comprobante.");
      return;
    }
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const handleDelete = async (id: string) => {
    const res = await deletePaymentPlan(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Cobro eliminado.");
    await queryClient.invalidateQueries({ queryKey: ["bms-payment-plans"] });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            Cobrado en plan
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-emerald-500">
            {formatCurrency(summary.cobrado, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            Por cobrar
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-foreground">
            {formatCurrency(summary.pendiente, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            Vencido
          </p>
          <p className="mt-1 text-xl font-black tabular-nums text-destructive">
            {formatCurrency(summary.vencido, currency)}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider">
            <Wallet className="size-4 text-primary" />
            Plan de Pagos y Cuentas por Cobrar ({filtered.length})
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as PaymentPlanStatus | "all")}
            >
              <SelectTrigger className="h-9 w-36 rounded-lg bg-white text-xs dark:bg-zinc-900">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="Pendiente">Pendientes</SelectItem>
                <SelectItem value="Vencido">Vencidos</SelectItem>
                <SelectItem value="Pagado">Pagados</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSplitOpen(true)}
              className="h-9 cursor-pointer rounded-xl border-primary text-xs text-primary"
            >
              <Split className="size-3.5" />
              Plan 50/50
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setNewOpen(true)}
              className="h-9 cursor-pointer rounded-xl text-xs"
            >
              <Plus className="size-3.5" />
              Agregar cobro
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Cargando cobros…
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            Sin cobros programados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={koreTableHeadRowClass}>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Proyecto
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Concepto
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Vencimiento
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Monto
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Estado
                  </th>
                  <th className="px-4 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((plan) => (
                  <tr key={plan.id} className={koreTableBodyRowClass}>
                    <td className={cn("px-4 py-3", koreTableCellDividerClass)}>
                      <p className="font-bold text-foreground">
                        {plan.proyecto?.nombre || "Proyecto"}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {plan.proyecto?.cliente?.nombre || "Sin cliente"}
                      </p>
                    </td>
                    <td className={cn("px-4 py-3 text-foreground", koreTableCellDividerClass)}>
                      {plan.concept}
                      {plan.reference_number ? (
                        <p className="text-[10px] text-muted-foreground">
                          Ref: {plan.reference_number}
                        </p>
                      ) : null}
                    </td>
                    <td className={cn("whitespace-nowrap px-4 py-3 text-center text-xs text-muted-foreground", koreTableCellDividerClass)}>
                      {plan.due_date}
                    </td>
                    <td className={cn("whitespace-nowrap px-4 py-3 text-right font-black tabular-nums text-foreground", koreTableCellDividerClass)}>
                      {formatCurrency(plan.amount, currency)}
                    </td>
                    <td className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                      <span
                        className={cn(
                          "inline-flex rounded-md border px-2 py-0.5 text-[10px] font-black uppercase",
                          STATUS_BADGE[plan.computed_status],
                        )}
                      >
                        {plan.computed_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        {plan.computed_status !== "Pagado" ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setPayTarget(plan);
                              setReceiptFile(null);
                              setPayForm({
                                paid_at: new Date().toISOString().split("T")[0],
                                payment_method: "Transferencia",
                                reference_number: "",
                                notes: "",
                              });
                            }}
                            className="cursor-pointer"
                          >
                            <CheckCircle2 className="size-3.5" />
                            Cobrar
                          </Button>
                        ) : null}
                        {plan.receipt_path ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleOpenReceipt(plan.receipt_path!)}
                            className="cursor-pointer text-xs"
                          >
                            <FileCheck className="size-3.5" />
                            Comprobante
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleDelete(plan.id)}
                          className="cursor-pointer text-destructive hover:bg-destructive/10"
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

      {/* Nuevo cobro */}
      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              Programar Cobro
            </DialogTitle>
            <DialogDescription>
              Agrega una cuota o mensualidad vinculada a un proyecto.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Proyecto *</Label>
              <Select
                value={planForm.proyecto_id}
                onValueChange={(v) => setPlanForm((p) => ({ ...p, proyecto_id: v }))}
              >
                <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                  <SelectValue placeholder="Seleccionar proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((pr) => (
                    <SelectItem key={pr.id} value={pr.id}>
                      {pr.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Concepto *</Label>
              <Input
                required
                value={planForm.concept}
                onChange={(e) => setPlanForm((p) => ({ ...p, concept: e.target.value }))}
                placeholder="Ej. Anticipo 50% / Mensualidad mayo"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Monto ({currency}) *</Label>
                <Input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={planForm.amount}
                  onChange={(e) => setPlanForm((p) => ({ ...p, amount: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Vencimiento *</Label>
                <Input
                  required
                  type="date"
                  value={planForm.due_date}
                  onChange={(e) => setPlanForm((p) => ({ ...p, due_date: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Plan rápido 50/50 */}
      <Dialog open={splitOpen} onOpenChange={setSplitOpen}>
        <DialogContent className="border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              Generar Plan 50% / 50%
            </DialogTitle>
            <DialogDescription>
              Crea automáticamente anticipo y saldo contra entrega.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSplit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Proyecto *</Label>
              <Select
                value={splitForm.proyecto_id}
                onValueChange={(v) => {
                  const pr = projects.find((x) => x.id === v);
                  setSplitForm((p) => ({
                    ...p,
                    proyecto_id: v,
                    total: pr ? String(pr.valor) : p.total,
                  }));
                }}
              >
                <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                  <SelectValue placeholder="Seleccionar proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((pr) => (
                    <SelectItem key={pr.id} value={pr.id}>
                      {pr.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Monto total ({currency}) *</Label>
              <Input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={splitForm.total}
                onChange={(e) => setSplitForm((p) => ({ ...p, total: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fecha anticipo</Label>
                <Input
                  required
                  type="date"
                  value={splitForm.first_due_date}
                  onChange={(e) => setSplitForm((p) => ({ ...p, first_due_date: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Fecha entrega</Label>
                <Input
                  required
                  type="date"
                  value={splitForm.second_due_date}
                  onChange={(e) => setSplitForm((p) => ({ ...p, second_due_date: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSplitOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                Generar cuotas
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Registrar pago + comprobante */}
      <Dialog open={Boolean(payTarget)} onOpenChange={(o) => !o && setPayTarget(null)}>
        <DialogContent className="border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              Registrar Ingreso
            </DialogTitle>
            <DialogDescription>
              {payTarget?.concept} · {formatCurrency(payTarget?.amount || 0, currency)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleMarkPaid(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fecha de pago *</Label>
                <Input
                  required
                  type="date"
                  value={payForm.paid_at}
                  onChange={(e) => setPayForm((p) => ({ ...p, paid_at: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Método *</Label>
                <Select
                  value={payForm.payment_method}
                  onValueChange={(v) =>
                    setPayForm((p) => ({ ...p, payment_method: v as PaymentMethod }))
                  }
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
              <Label>No. de boleta / referencia</Label>
              <Input
                value={payForm.reference_number}
                onChange={(e) =>
                  setPayForm((p) => ({ ...p, reference_number: e.target.value }))
                }
                placeholder="Ej. BOL-88412"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Comprobante de pago (imagen o PDF)</Label>
              <FileDropzone value={receiptFile} onChange={setReceiptFile} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                Confirmar cobro
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
