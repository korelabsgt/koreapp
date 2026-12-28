"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRightCircle,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "react-toastify";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { ModuleInboxButton } from "@/components/(Kore)/notifications/ModuleInboxButton";
import { ClienteSearchInput } from "@/components/(Kore)/clientes/ui/ClienteSearchInput";
import { getPipelineCatalogs } from "@/components/(Kore)/pipeline/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  QUOTE_STATUSES,
  formatCurrency,
  type Quote,
  type QuoteStatus,
} from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  convertQuoteToProject,
  createQuote,
  deleteQuote,
  getQuotes,
  updateQuote,
  updateQuoteStatus,
} from "./lib/actions";
import { downloadQuotePdf } from "./lib/pdf";

const STATUS_BADGE: Record<QuoteStatus, string> = {
  Borrador: "border-zinc-500/30 bg-zinc-500/10 text-zinc-400",
  Enviada: "border-sky-500/30 bg-sky-500/10 text-sky-400",
  Aprobada: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  Rechazada: "border-destructive/30 bg-destructive/10 text-destructive",
  Convertida: "border-primary/30 bg-primary/10 text-primary",
};

interface EditableItem {
  description: string;
  quantity: string;
  unit_price: string;
  discount: string;
}

const EMPTY_ITEM: EditableItem = {
  description: "",
  quantity: "1",
  unit_price: "0",
  discount: "0",
};

export function CotizacionesClient({ embedded = false }: { embedded?: boolean } = {}) {
  const { organization } = useUserContext();
  const currency = organization?.currency || "GTQ";
  const queryClient = useQueryClient();
  const router = useRouter();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Quote | null>(null);
  const [title, setTitle] = useState("");
  const [clienteId, setClienteId] = useState("");
  const [status, setStatus] = useState<QuoteStatus>("Borrador");
  const [validUntil, setValidUntil] = useState("");
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("50% anticipo, 50% contra entrega.");
  const [items, setItems] = useState<EditableItem[]>([{ ...EMPTY_ITEM }]);
  const [saving, setSaving] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [pageSize, setPageSize] = useState<SigetTablaPageSizeValue>(15);
  const [currentPage, setCurrentPage] = useState(1);

  const { data: quotes = [], isLoading } = useQuery({
    queryKey: ["bms-quotes"],
    queryFn: () => getQuotes(),
  });

  const filteredQuotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return quotes;
    return quotes.filter((item) => {
      const num = item.quote_number?.toLowerCase() ?? "";
      const titleText = item.title?.toLowerCase() ?? "";
      const clientName = item.cliente?.nombre?.toLowerCase() ?? "";
      const statusText = item.status?.toLowerCase() ?? "";
      return (
        num.includes(q) ||
        titleText.includes(q) ||
        clientName.includes(q) ||
        statusText.includes(q)
      );
    });
  }, [quotes, searchTerm]);

  const showAll = pageSize === "all";
  const totalPages = showAll
    ? 1
    : Math.max(1, Math.ceil(filteredQuotes.length / pageSize));
  const pageSafe = showAll ? 1 : Math.min(currentPage, totalPages);
  const rowOffset = showAll ? 0 : (pageSafe - 1) * pageSize;
  const paginatedQuotes = showAll
    ? filteredQuotes
    : filteredQuotes.slice(rowOffset, rowOffset + pageSize);

  const { data: catalogs } = useQuery({
    queryKey: ["bms-pipeline-catalogs"],
    queryFn: () => getPipelineCatalogs(),
  });

  const subtotal = items.reduce(
    (acc, item) =>
      acc + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
    0,
  );
  const discountTotal = items.reduce(
    (acc, item) => acc + Math.max(0, Number(item.discount) || 0),
    0,
  );
  const total = Math.max(0, subtotal - discountTotal);

  const openNew = () => {
    setEditing(null);
    setTitle("");
    setClienteId("");
    setStatus("Borrador");
    setValidUntil("");
    setNotes("");
    setTerms("50% anticipo, 50% contra entrega.");
    setItems([{ ...EMPTY_ITEM }]);
    setDialogOpen(true);
  };

  const openEdit = (q: Quote) => {
    setEditing(q);
    setTitle(q.title);
    setClienteId(q.cliente_id || "");
    setStatus(q.status);
    setValidUntil(q.valid_until || "");
    setNotes(q.notes || "");
    setTerms(q.terms || "");
    setItems(
      q.items && q.items.length > 0
        ? q.items.map((i) => ({
            description: i.description,
            quantity: String(i.quantity),
            unit_price: String(i.unit_price),
            discount: String(i.discount),
          }))
        : [{ ...EMPTY_ITEM }],
    );
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title,
      cliente_id: clienteId === "__none__" ? "" : clienteId,
      status,
      valid_until: validUntil,
      notes,
      terms,
      items: items.map((i) => ({
        description: i.description,
        quantity: Number(i.quantity) || 1,
        unit_price: Number(i.unit_price) || 0,
        discount: Number(i.discount) || 0,
      })),
    };

    const res = editing
      ? await updateQuote(editing.id, payload)
      : await createQuote(payload);
    setSaving(false);

    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(editing ? "Cotización actualizada." : "Cotización creada.");
    setDialogOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["bms-quotes"] });
  };

  const handleConvert = async (quote: Quote) => {
    setConvertingId(quote.id);
    const res = await convertQuoteToProject(quote.id);
    setConvertingId(null);
    if (res.error || !res.projectId) {
      toast.error(res.error || "No se pudo convertir.");
      return;
    }
    toast.success(`Proyecto creado desde ${quote.quote_number}.`);
    await queryClient.invalidateQueries({ queryKey: ["bms-quotes"] });
    await queryClient.invalidateQueries({ queryKey: ["proyectos-list"] });
    router.push(`/kore/proyectos/ver/${res.projectId}`);
  };

  const handleStatusChange = async (quoteId: string, nextStatus: QuoteStatus) => {
    const res = await updateQuoteStatus(quoteId, nextStatus);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(`Estado actualizado a ${nextStatus}.`);
    await queryClient.invalidateQueries({ queryKey: ["bms-quotes"] });
  };

  const handleDelete = async (quoteId: string) => {
    const res = await deleteQuote(quoteId);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Cotización eliminada.");
    await queryClient.invalidateQueries({ queryKey: ["bms-quotes"] });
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
              Gestión de <span className="text-primary">Cotizaciones</span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Emite propuestas comerciales en PDF y conviértelas en proyectos en un clic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ModuleInboxButton module="quotes" />
          </div>
        </div>
      ) : null}

      <div
        className={cn(
          "relative flex w-full min-w-0 flex-col",
          koreTableCardShellClass,
        )}
      >
        <div className={koreTableTopBorderClass} aria-hidden />
        <div className="flex min-h-0 flex-1 flex-col">
          <div className={koreTableToolbarSectionClass}>
            <div className={koreTableToolbarGridClass}>
              <div className="relative min-w-0 w-full">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  type="search"
                  placeholder="Buscar por número, propuesta, cliente o estado..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={koreTableSearchInputClass}
                />
              </div>
              <div className="flex w-full shrink-0 items-center justify-end lg:w-auto">
                <button
                  type="button"
                  onClick={openNew}
                  className={koreTableOutlineButtonClass}
                >
                  <Plus className="size-4 shrink-0" aria-hidden />
                  Nueva cotización
                </button>
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-primary" />
              Cargando cotizaciones…
            </div>
          ) : (
            <div className="w-full min-w-0 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className={koreTableHeadRowClass}>
                    <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                      Número
                    </th>
                    <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                      Propuesta
                    </th>
                    <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                      Cliente
                    </th>
                    <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                      Total
                    </th>
                    <th className={cn("px-4 py-3.5 text-center", koreTableCellDividerClass)}>
                      Estado
                    </th>
                    <th className="px-4 py-3.5 text-center">Acc.</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedQuotes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-14 text-center text-sm font-semibold text-muted-foreground"
                      >
                        {searchTerm.trim() ? (
                          "Sin coincidencias con la búsqueda."
                        ) : (
                          <span className="inline-flex items-center gap-2">
                            <FileSpreadsheet className="size-4" />
                            Aún no has creado cotizaciones.
                          </span>
                        )}
                      </td>
                    </tr>
                  ) : (
                    <>
                      {paginatedQuotes.map((q) => (
                        <tr key={q.id} className={koreTableBodyRowClass}>
                          <td className={cn("whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-primary", koreTableCellDividerClass)}>
                            {q.quote_number}
                          </td>
                          <td className={cn("px-4 py-3", koreTableCellDividerClass)}>
                            <p className="font-bold text-foreground">{q.title}</p>
                            {q.valid_until ? (
                              <p className="text-[11px] text-muted-foreground">
                                Válida hasta {q.valid_until}
                              </p>
                            ) : null}
                          </td>
                          <td className={cn("px-4 py-3 text-muted-foreground", koreTableCellDividerClass)}>
                            {q.cliente?.nombre || "—"}
                          </td>
                          <td className={cn("whitespace-nowrap px-4 py-3 text-right font-black tabular-nums text-foreground", koreTableCellDividerClass)}>
                            {formatCurrency(q.total, currency)}
                          </td>
                          <td className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                            {q.status === "Convertida" ? (
                              <span
                                className={cn(
                                  "inline-flex rounded-md border px-2 py-0.5 text-[10px] font-black uppercase",
                                  STATUS_BADGE.Convertida,
                                )}
                              >
                                Convertida
                              </span>
                            ) : (
                              <Select
                                value={q.status}
                                onValueChange={(val) =>
                                  void handleStatusChange(q.id, val as QuoteStatus)
                                }
                              >
                                <SelectTrigger
                                  className={cn(
                                    "mx-auto h-7 w-32 rounded-md border text-[10px] font-black uppercase",
                                    STATUS_BADGE[q.status],
                                  )}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {QUOTE_STATUSES.filter((s) => s !== "Convertida").map(
                                    (st) => (
                                      <SelectItem key={st} value={st} className="text-xs">
                                        {st}
                                      </SelectItem>
                                    ),
                                  )}
                                </SelectContent>
                              </Select>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                              {q.status === "Aprobada" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={convertingId === q.id}
                                  onClick={() => void handleConvert(q)}
                                  className="cursor-pointer"
                                >
                                  {convertingId === q.id ? (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  ) : (
                                    <ArrowRightCircle className="size-3.5" />
                                  )}
                                  Convertir
                                </Button>
                              ) : null}
                              {q.status === "Convertida" && q.converted_project_id ? (
                                <Link
                                  href={`/kore/proyectos/ver/${q.converted_project_id}`}
                                  className="inline-flex h-8 items-center rounded-xl border border-primary bg-transparent px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/10"
                                >
                                  Ver proyecto
                                </Link>
                              ) : null}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                title="Descargar PDF"
                                onClick={() => void downloadQuotePdf(q, organization)}
                                className="cursor-pointer"
                              >
                                <Download className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openEdit(q)}
                                className="cursor-pointer"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void handleDelete(q.id)}
                                className="cursor-pointer text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      <KoreTableFillerRows
                        pageSize={pageSize}
                        renderedCount={paginatedQuotes.length}
                        colCount={6}
                        rowClassName="h-[58px]"
                      />
                    </>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && filteredQuotes.length > 0 ? (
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
          ) : null}
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              {editing ? `Editar ${editing.quote_number}` : "Nueva Cotización"}
            </DialogTitle>
            <DialogDescription>
              Agrega los ítems, descuentos y términos. El total se calcula automáticamente en {currency}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Título de la propuesta *</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Desarrollo de Portal Administrativo"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Cliente</Label>
                <ClienteSearchInput
                  value={clienteId}
                  onChange={setClienteId}
                  clientes={catalogs?.clientes || []}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Estado</Label>
                  <Select
                    value={status}
                    onValueChange={(v) => setStatus(v as QuoteStatus)}
                  >
                    <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {QUOTE_STATUSES.filter((s) => s !== "Convertida").map((st) => (
                        <SelectItem key={st} value={st}>
                          {st}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Válida hasta</Label>
                  <Input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Ítems dinámicos */}
            <div className="space-y-2.5 border-t border-border/60 pt-4 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <p className="text-xs font-black uppercase tracking-wider text-foreground">
                  Ítems de la cotización
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setItems((prev) => [...prev, { ...EMPTY_ITEM }])}
                  className="cursor-pointer rounded-lg border-primary/40 text-xs text-primary"
                >
                  <Plus className="size-3.5" />
                  Agregar ítem
                </Button>
              </div>

              <div className="space-y-2">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 items-end gap-2 border-b border-border/50 pb-2 dark:border-zinc-800"
                  >
                    <div className="col-span-12 sm:col-span-5">
                      <Label className="text-[10px]">Descripción *</Label>
                      <Input
                        required
                        value={item.description}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, description: e.target.value } : row,
                            ),
                          )
                        }
                        placeholder="Servicio o entregable"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <Label className="text-[10px]">Cant.</Label>
                      <Input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.quantity}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantity: e.target.value } : row,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <Label className="text-[10px]">Precio Unit.</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.unit_price}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, unit_price: e.target.value } : row,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="col-span-3 sm:col-span-2">
                      <Label className="text-[10px]">Descuento</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={item.discount}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, discount: e.target.value } : row,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={items.length === 1}
                        onClick={() =>
                          setItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col items-end gap-1 pt-2 text-xs">
                <p className="text-muted-foreground">
                  Subtotal:{" "}
                  <span className="font-bold tabular-nums text-foreground">
                    {formatCurrency(subtotal, currency)}
                  </span>
                </p>
                <p className="text-muted-foreground">
                  Descuento:{" "}
                  <span className="font-bold tabular-nums text-foreground">
                    - {formatCurrency(discountTotal, currency)}
                  </span>
                </p>
                <p className="text-base font-black tabular-nums text-primary">
                  Total: {formatCurrency(total, currency)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Notas / Alcance</Label>
                <Textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Detalle adicional..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Términos y condiciones</Label>
                <Textarea
                  rows={2}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                />
              </div>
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
                Guardar cotización
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
