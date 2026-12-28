"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Users,
  Phone,
  Mail,
  Edit,
  Trash2,
  Search,
  MapPin,
  Plus,
  EllipsisVertical,
  IdCard,
  FolderKanban,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Swal from "sweetalert2";
import { ModuleInboxButton } from "@/components/(Kore)/notifications/ModuleInboxButton";
import { getClienteVerPath } from "@/components/(Kore)/clientes/lib/helpers";
import {
  useClientes,
  useDeleteCliente,
} from "@/components/(Kore)/clientes/lib/hooks";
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
  sigetTablaAccionesMenuBotonClass,
  sigetTablaCeldaAccionesClass,
  sigetTablaCeldaBotonCentrarClass,
  sigetTablaCeldaBotonCompactClass,
  sigetTablaCeldaBotonHeaderClass,
} from "@/components/ui/siget-tabla-acciones-ui";
import {
  SigetMobileRecordFooter,
  SigetMobileRecordHeader,
  SigetMobileRecordList,
  SigetMobileRecordMeta,
  SigetMobileRecordMetaRow,
  SigetMobileRecordRow,
  sigetMobileRecordMetaIconClass,
} from "@/components/ui/siget-mobile-record";
import { cn } from "@/lib/utils";

interface ClienteProyecto {
  id: string;
  nombre: string;
  estado: string;
  precio: number;
  fecha?: string | null;
}

interface Cliente {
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
  created_at: string;
  proyectosCount: number;
  totalPagado: number;
  proyectosList: ClienteProyecto[];
}

const getWhatsAppLink = (phone: string) => {
  const clean = phone.replace(/\D/g, "");
  if (clean.length === 8) return `https://wa.me/502${clean}`;
  return `https://wa.me/${clean}`;
};

const COUNTRIES = [
  { code: "+502", flag: "🇬🇹", name: "Guatemala" },
  { code: "+34", flag: "🇪🇸", name: "España" },
  { code: "+1", flag: "🇺🇸", name: "EE.UU." },
  { code: "+52", flag: "🇲🇽", name: "México" },
  { code: "+503", flag: "🇸🇻", name: "El Salvador" },
  { code: "+504", flag: "🇭🇳", name: "Honduras" },
  { code: "+505", flag: "🇳🇮", name: "Nicaragua" },
  { code: "+506", flag: "🇨🇷", name: "Costa Rica" },
  { code: "+507", flag: "🇵🇦", name: "Panamá" },
  { code: "+57", flag: "🇨🇴", name: "Colombia" },
];

const parsePhoneNumber = (phone: string) => {
  if (!phone) return { countryCode: "+502", localNumber: "" };
  const sorted = [...COUNTRIES].sort((a, b) => b.code.length - a.code.length);
  const matched = sorted.find((c) => phone.startsWith(c.code));
  if (matched) {
    return {
      countryCode: matched.code,
      localNumber: phone.slice(matched.code.length),
    };
  }
  if (phone.startsWith("+")) {
    return { countryCode: "+502", localNumber: phone };
  }
  return { countryCode: "+502", localNumber: phone };
};

function ClienteFilaMenu({
  client,
  onEdit,
  onDelete,
}: {
  client: Cliente;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={sigetTablaAccionesMenuBotonClass}
          aria-label={`Acciones para ${client.nombre}`}
        >
          <EllipsisVertical className="size-5" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="left"
        align="center"
        sideOffset={6}
        className="z-[200] w-36 border-border bg-white p-1 opacity-100 dark:border-zinc-700 dark:bg-black"
      >
        <DropdownMenuItem
          className="cursor-pointer gap-2 px-2.5 py-2 font-semibold"
          onSelect={onEdit}
        >
          <Edit className="size-4 text-primary" />
          Editar
        </DropdownMenuItem>
        <DropdownMenuItem
          className="cursor-pointer gap-2 px-2.5 py-2 font-semibold text-destructive focus:text-destructive"
          onSelect={onDelete}
        >
          <Trash2 className="size-4" />
          Eliminar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function ClientesDashboard({ embedded = false }: { embedded?: boolean } = {}) {
  const router = useRouter();

  const { data: clientes = [], isLoading: loading } = useClientes();
  const deleteMutation = useDeleteCliente();
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<SigetTablaPageSizeValue>(15);
  const [placeholderBuscar, setPlaceholderBuscar] = useState(
    "Buscar por nombre, NIT, teléfono o correo...",
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () =>
      setPlaceholderBuscar(
        mq.matches ? "Buscar" : "Buscar por nombre, NIT, teléfono o correo...",
      );
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const filteredClients = useMemo<Cliente[]>(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return clientes;

    return clientes.filter(
      (c: Cliente) =>
        c.nombre.toLowerCase().includes(term) ||
        (c.nit ?? "").toLowerCase().includes(term) ||
        c.telefono.toLowerCase().includes(term) ||
        c.correo.toLowerCase().includes(term),
    );
  }, [clientes, searchTerm]);

  const showAll = pageSize === "all";
  const totalPages = showAll
    ? 1
    : Math.max(1, Math.ceil(filteredClients.length / pageSize));
  const pageSafe = showAll ? 1 : Math.min(currentPage, totalPages);
  const rowOffset = showAll ? 0 : (pageSafe - 1) * pageSize;
  const sliceSize = showAll ? filteredClients.length : pageSize;
  const paginatedClients = filteredClients.slice(
    rowOffset,
    rowOffset + sliceSize,
  );

  const startEdit = (client: Cliente) => {
    sessionStorage.setItem("selectedClienteId", client.id);
    router.push("/kore/clientes/editar");
  };

  const openClientDetails = (client: Cliente) => {
    sessionStorage.setItem("selectedClienteId", client.id);
    router.push(getClienteVerPath(client));
  };

  const handleDelete = async (client: Cliente) => {
    const isDark =
      typeof window !== "undefined" &&
      document.documentElement.classList.contains("dark");
    let timerInterval: ReturnType<typeof setInterval>;
    const result = await Swal.fire({
      title: "Eliminar Cliente",
      html: `Esta acción eliminará a <strong>${client.nombre}</strong> de forma permanente.<br/><br/>El botón se habilitará en <b class="text-red-500 font-bold">7</b> segundos.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: isDark ? "#27272a" : "#71717a",
      confirmButtonText: "Sí, eliminar (7)",
      cancelButtonText: "Cancelar",
      background: isDark ? "#09090b" : "#ffffff",
      color: isDark ? "#ffffff" : "#000000",
      didOpen: () => {
        Swal.disableButtons();
        const b = Swal.getHtmlContainer()?.querySelector("b");
        let secondsLeft = 7;
        if (b) b.textContent = String(secondsLeft);
        timerInterval = setInterval(() => {
          secondsLeft--;
          if (b) b.textContent = String(secondsLeft);
          const confirmBtn = Swal.getConfirmButton();
          if (confirmBtn) {
            confirmBtn.textContent = `Sí, eliminar (${secondsLeft})`;
          }
          if (secondsLeft <= 0) {
            clearInterval(timerInterval);
            Swal.enableButtons();
            if (confirmBtn) {
              confirmBtn.textContent = "Sí, eliminar";
            }
          }
        }, 1000);
      },
      willClose: () => {
        clearInterval(timerInterval);
      },
    });
    if (result.isConfirmed) {
      deleteMutation.mutate(client.id);
    }
  };

  return (
    <>
      <div
        className={cn(
          "relative flex w-full flex-col gap-3 text-foreground sm:gap-5",
          !embedded && "mx-auto max-w-[1680px] px-0 pt-0 pb-8 md:px-6 md:pt-2",
        )}
      >
        {!embedded ? (
          <header className="flex flex-wrap items-end justify-between gap-2 px-3 md:px-0">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => router.push("/kore/comercial")}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
              >
                <ArrowLeft className="size-3.5" />
                Volver
              </button>
              <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
                Gestión de <span className="text-primary">Clientes</span>
              </h1>
            </div>
            <ModuleInboxButton module="clients" />
          </header>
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
                    placeholder={placeholderBuscar}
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
                    onClick={() => router.push("/kore/clientes/nuevo")}
                    className={koreTableOutlineButtonClass}
                  >
                    <Plus className="size-4 shrink-0" aria-hidden />
                    Añadir
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3 px-5 pb-6">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex items-center space-x-4 rounded-xl border border-border p-4"
                  >
                    <Skeleton className="h-9 w-9 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-56" />
                      <Skeleton className="h-3.5 w-40" />
                    </div>
                  </div>
                ))}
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
                          Nombre
                        </th>
                        <th
                          className={cn(
                            "w-0 whitespace-nowrap px-3 py-3.5 text-center",
                            koreTableCellDividerClass,
                          )}
                        >
                          NIT
                        </th>
                        <th
                          className={cn(
                            "w-0 whitespace-nowrap px-4 py-3.5 text-center",
                            koreTableCellDividerClass,
                          )}
                        >
                          Contacto
                        </th>
                        <th
                          className={cn(
                            "px-4 py-3.5 text-center",
                            koreTableCellDividerClass,
                          )}
                        >
                          Ubicación
                        </th>
                        <th
                          className={cn(
                            sigetTablaCeldaBotonHeaderClass,
                            "px-3 text-center",
                            koreTableCellDividerClass,
                          )}
                        >
                          Proy.
                        </th>
                        <th className={cn(sigetTablaCeldaBotonHeaderClass, "px-3 text-center")}>Acc.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedClients.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-4 py-14 text-center text-sm font-semibold text-muted-foreground"
                          >
                            {searchTerm.trim() ? (
                              "Sin coincidencias con la búsqueda."
                            ) : (
                              <span className="inline-flex items-center gap-2">
                                <Users className="size-4" />
                                Sin clientes. Usa Añadir para registrar uno.
                              </span>
                            )}
                          </td>
                        </tr>
                      ) : (
                        <>
                          {paginatedClients.map((client, idx) => {
                            const parsedPhone = parsePhoneNumber(
                              client.telefono || "",
                            );
                            const matchedCountry = COUNTRIES.find(
                              (c) => c.code === parsedPhone.countryCode,
                            );

                            return (
                              <tr key={client.id} className={koreTableBodyRowClass}>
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
                                    "px-4 py-3.5 font-semibold text-foreground",
                                    koreTableCellDividerClass,
                                  )}
                                >
                                  {client.nombre}
                                </td>
                                <td
                                  className={cn(
                                    "w-0 whitespace-nowrap px-3 py-3.5 text-center font-mono tabular-nums text-foreground",
                                    koreTableCellDividerClass,
                                  )}
                                >
                                  {client.nit || "—"}
                                </td>
                                <td
                                  className={cn(
                                    "w-0 whitespace-nowrap px-4 py-3.5",
                                    koreTableCellDividerClass,
                                  )}
                                >
                                  <div className="flex flex-col gap-0.5 text-xs">
                                    {client.telefono ? (
                                      <a
                                        href={getWhatsAppLink(client.telefono)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 font-medium text-foreground transition-colors hover:text-emerald-500"
                                        title="Abrir chat de WhatsApp"
                                      >
                                        <span>{matchedCountry?.flag || "🇬🇹"}</span>
                                        <span className="tabular-nums">
                                          {parsedPhone.localNumber}
                                        </span>
                                      </a>
                                    ) : null}
                                    {client.correo ? (
                                      <span className="truncate text-muted-foreground">
                                        {client.correo}
                                      </span>
                                    ) : !client.telefono ? (
                                      <span className="text-muted-foreground">—</span>
                                    ) : null}
                                  </div>
                                </td>
                                <td
                                  className={cn(
                                    "px-4 py-3.5 text-muted-foreground",
                                    koreTableCellDividerClass,
                                  )}
                                >
                                  {client.municipio && client.departamento
                                    ? `${client.municipio}, ${client.departamento}`
                                    : client.departamento || client.municipio || "—"}
                                </td>
                                <td
                                  className={cn(
                                    sigetTablaCeldaBotonCompactClass,
                                    koreTableCellDividerClass,
                                  )}
                                >
                                  <div className={sigetTablaCeldaBotonCentrarClass}>
                                    <button
                                      type="button"
                                      onClick={() => openClientDetails(client)}
                                      className={cn(
                                        sigetTablaAccionesMenuBotonClass,
                                        "h-9 min-w-9 w-auto px-1.5 text-sm font-bold tabular-nums",
                                      )}
                                      aria-label={`Ver proyectos de ${client.nombre}`}
                                    >
                                      {client.proyectosCount}
                                    </button>
                                  </div>
                                </td>
                                <td className={sigetTablaCeldaAccionesClass}>
                                  <div className={sigetTablaCeldaBotonCentrarClass}>
                                    <ClienteFilaMenu
                                      client={client}
                                      onEdit={() => startEdit(client)}
                                      onDelete={() => handleDelete(client)}
                                    />
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                          <KoreTableFillerRows
                            pageSize={pageSize}
                            renderedCount={paginatedClients.length}
                            colCount={7}
                            rowClassName="h-[64px]"
                          />
                        </>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex w-full flex-col lg:hidden">
                  {paginatedClients.length === 0 ? (
                    <p className="px-4 py-14 text-center text-base font-semibold text-muted-foreground">
                      {searchTerm.trim()
                        ? "Sin coincidencias con la búsqueda."
                        : "Sin clientes. Usa Añadir para registrar uno."}
                    </p>
                  ) : (
                    <SigetMobileRecordList>
                      {paginatedClients.map((client, idx) => {
                        const parsedPhone = parsePhoneNumber(
                          client.telefono || "",
                        );
                        const matchedCountry = COUNTRIES.find(
                          (c) => c.code === parsedPhone.countryCode,
                        );

                        return (
                          <SigetMobileRecordRow key={client.id}>
                            <SigetMobileRecordHeader
                              title={
                                <p className="break-words text-base font-bold leading-snug tracking-tight text-foreground">
                                  {client.nombre}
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
                                icon={
                                  <IdCard className={sigetMobileRecordMetaIconClass} />
                                }
                              >
                                <span className="font-mono tabular-nums">
                                  {client.nit || "—"}
                                </span>
                              </SigetMobileRecordMetaRow>

                              {client.telefono ? (
                                <SigetMobileRecordMetaRow
                                  icon={
                                    <Phone className={sigetMobileRecordMetaIconClass} />
                                  }
                                >
                                  <a
                                    href={getWhatsAppLink(client.telefono)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-500"
                                  >
                                    <span>{matchedCountry?.flag || "🇬🇹"}</span>
                                    <span>{parsedPhone.localNumber}</span>
                                  </a>
                                </SigetMobileRecordMetaRow>
                              ) : null}

                              {client.correo ? (
                                <SigetMobileRecordMetaRow
                                  icon={
                                    <Mail className={sigetMobileRecordMetaIconClass} />
                                  }
                                >
                                  <span className="break-all">{client.correo}</span>
                                </SigetMobileRecordMetaRow>
                              ) : null}

                              {client.municipio || client.departamento ? (
                                <SigetMobileRecordMetaRow
                                  icon={
                                    <MapPin className={sigetMobileRecordMetaIconClass} />
                                  }
                                >
                                  <span>
                                    {client.municipio && client.departamento
                                      ? `${client.municipio}, ${client.departamento}`
                                      : client.departamento || client.municipio}
                                  </span>
                                </SigetMobileRecordMetaRow>
                              ) : null}

                              <SigetMobileRecordMetaRow
                                icon={
                                  <FolderKanban
                                    className={sigetMobileRecordMetaIconClass}
                                  />
                                }
                              >
                                <button
                                  type="button"
                                  onClick={() => openClientDetails(client)}
                                  className="cursor-pointer text-base font-bold tabular-nums text-primary underline-offset-2 hover:underline"
                                >
                                  {client.proyectosCount} proyecto
                                  {client.proyectosCount === 1 ? "" : "s"}
                                </button>
                              </SigetMobileRecordMetaRow>
                            </SigetMobileRecordMeta>

                            <SigetMobileRecordFooter
                              right={
                                <ClienteFilaMenu
                                  client={client}
                                  onEdit={() => startEdit(client)}
                                  onDelete={() => handleDelete(client)}
                                />
                              }
                            />
                          </SigetMobileRecordRow>
                        );
                      })}
                    </SigetMobileRecordList>
                  )}
                </div>
              </>
            )}

            {!loading && filteredClients.length > 0 ? (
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
      </div>
    </>
  );
}
