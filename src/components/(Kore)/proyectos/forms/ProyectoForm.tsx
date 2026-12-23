"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  FieldErrors,
  Resolver,
  UseFormRegister,
  UseFormSetValue,
  useFieldArray,
  useForm,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  Save as SaveIcon,
  Check as CheckIcon,
} from "lucide";
import Swal from "sweetalert2";
import { CrearClienteModal } from "@/components/(Kore)/clientes/forms/CrearClienteModal";
import {
  ESTADO_PROYECTO_CHART_COLOR,
  getProyectoEditarPath,
  getProyectoPathSegment,
  matchProyectoFromPathSegment,
} from "@/components/(Kore)/proyectos/lib/helpers";
import {
  useCreateProyecto,
  useProyectos,
  useUpdateProyecto,
} from "@/components/(Kore)/proyectos/lib/hooks";
import {
  Cliente,
  DeduccionItem,
  ESTADOS_PROYECTO,
  Profile,
  Proyecto,
  ProyectoFormValues,
  TIPOS_DEDUCCION,
  TipoDeduccion,
  normalizeEstadoProyecto,
  proyectoSchema,
} from "@/components/(Kore)/proyectos/lib/zod";
import { ProyectoActionButton } from "@/components/(Kore)/proyectos/ui/ProyectoActionButton";
import {
  ProyectoFechaInput,
  ProyectoMesAnioInput,
} from "@/components/(Kore)/proyectos/ui/ProyectoFechaInput";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { createClient } from "@/utils/supabase/client";

interface ProyectoFormProps {
  proyecto?: Proyecto | null;
}

const PROYECTO_FORM_SHELL_CLASS =
  "relative flex w-full flex-col overflow-visible rounded-2xl border border-border bg-white shadow-none dark:border-zinc-700 dark:bg-zinc-900";

const WIZARD_MIN_CLIENT_SEARCH = 3;

const TIPO_STYLE: Record<string, string> = {
  Vendedor: "bg-blue-500/10 text-blue-600 border-blue-500/25 dark:text-blue-400",
  Documentación:
    "bg-purple-500/10 text-purple-600 border-purple-500/25 dark:text-purple-400",
  IVA: "bg-amber-500/10 text-amber-600 border-amber-500/25 dark:text-amber-400",
  Desarrollador:
    "bg-sky-500/10 text-sky-600 border-sky-500/25 dark:text-sky-400",
  Kore: "bg-primary/10 text-primary border-primary/25",
};

const DEFAULT_PCT: Record<string, number> = {
  Kore: 10,
  Vendedor: 10,
  Documentación: 10,
  IVA: 12,
  Desarrollador: 0,
};

const DEDUCCION_ORDER = (tipo: string) => {
  const t = tipo.toLowerCase();
  if (t === "kore") return 1;
  if (t === "iva") return 2;
  if (t === "documentación" || t === "documentacion") return 3;
  if (t === "desarrollador" || t === "desarrolladores" || t === "desarrollo") return 4;
  if (t === "vendedor" || t === "vendedores" || t === "comisión" || t === "comision") return 5;
  return 6;
};

function formatMoneyGt(val: number): string {
  return `Q ${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateReadable(iso: string | null | undefined): string {
  if (!iso) return "—";
  const part = iso.split("T")[0];
  const d = new Date(`${part}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return "";
  const clean = phone.trim();
  if (!clean) return "";
  const compact = clean.replace(/\s+/g, "");
  const gt = compact.match(/^(?:\+?502)?(\d{4})(\d{4})$/);
  return gt ? `${gt[1]}-${gt[2]}` : clean;
}

function SectionHeading({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
      <div>
        <h3 className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">
          {title}
        </h3>
        {subtitle ? (
          <p className="text-[11px] text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

function FieldLabel({
  className,
  required,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement> & { required?: boolean }) {
  return (
    <label
      {...props}
      className={cn(
        "text-xs font-bold leading-none text-foreground/85",
        className,
      )}
    >
      {props.children}
      {required ? (
        <span className="ml-0.5 text-primary" aria-hidden>
          *
        </span>
      ) : null}
    </label>
  );
}

function FieldInput({
  className,
  invalid,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      {...props}
      aria-invalid={invalid || undefined}
      className={cn(
        "flex h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-900",
        invalid
          ? "border-destructive ring-2 ring-destructive/20 focus-visible:border-destructive focus-visible:ring-destructive/30"
          : "border-zinc-200 dark:border-zinc-700 focus-visible:border-primary focus-visible:ring-primary/25",
        className,
      )}
    />
  );
}

function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-[11px] font-medium text-destructive">
      {message}
    </p>
  );
}

function DeduccionRow({
  field,
  idx,
  precio,
  users,
  setValue,
  register,
  onRemove,
  forceOpen,
}: {
  field: DeduccionItem & { id?: string };
  idx: number;
  precio: number;
  users: Profile[] | undefined;
  setValue: UseFormSetValue<ProyectoFormValues>;
  register: UseFormRegister<ProyectoFormValues>;
  onRemove: () => void;
  forceOpen: boolean;
}) {
  const [open, setOpen] = useState(false);
  const currentUserId = field.usuario_id || "";
  const matchedUser = users?.find((u) => u.id === currentUserId);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchDraft, setSearchDraft] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const displayUserQuery = searchFocused
    ? searchDraft
    : matchedUser?.nombre || searchDraft;

  const canExpand = field.tipo !== "IVA";
  const isOpen = forceOpen || (canExpand && open);
  const pct = Number(field.porcentaje) || 0;
  const monto = (precio * pct) / 100;
  const pillClass =
    TIPO_STYLE[field.tipo] ||
    "bg-zinc-500/10 text-zinc-500 border-zinc-500/25";

  const filteredSuggestions = useMemo(() => {
    const q = searchDraft.trim().toLowerCase();
    if (q.length < 2) return [];
    return (users || []).filter((u) => u.nombre?.toLowerCase().includes(q));
  }, [users, searchDraft]);

  return (
    <motion.div
      key={field.id}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      layout
      className="border-b border-border/60 last:border-b-0 dark:border-zinc-800"
    >
      <div
        className={cn(
          "flex flex-wrap items-center gap-2.5 py-3",
          canExpand && "cursor-pointer",
        )}
        onClick={() => canExpand && setOpen((o) => !o)}
      >
        <span
          className={cn(
            "shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider",
            pillClass,
          )}
        >
          {field.tipo}
        </span>

        {canExpand && matchedUser?.nombre ? (
          <span className="min-w-0 truncate text-xs font-medium text-muted-foreground">
            {matchedUser.nombre}
          </span>
        ) : null}

        <div className="flex-1" />

        <div
          className="flex items-center gap-3"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="hidden text-xs font-semibold tabular-nums text-muted-foreground sm:inline">
            {formatMoneyGt(monto)}
          </span>
          <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 dark:border-zinc-700 dark:bg-zinc-900">
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              aria-label={`Porcentaje de ${field.tipo}`}
              {...register(`deducciones.${idx}.porcentaje`, {
                valueAsNumber: true,
              })}
              className="w-12 bg-transparent text-right text-sm font-bold tabular-nums text-foreground outline-none"
            />
            <span className="text-[11px] font-bold text-muted-foreground">%</span>
          </div>
        </div>

        {canExpand ? (
          <ChevronDown
            size={14}
            className={cn(
              "shrink-0 text-muted-foreground transition-transform duration-200",
              isOpen && "rotate-180",
            )}
          />
        ) : (
          <span className="w-3.5 shrink-0" />
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
          title="Quitar deducción"
          aria-label={`Quitar ${field.tipo}`}
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {isOpen && canExpand ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden"
          >
            <div
              className="grid grid-cols-1 gap-3 pb-3.5 pt-1 sm:grid-cols-2"
              onClick={(e) => e.stopPropagation()}
            >
              {["Vendedor", "Desarrollador", "Documentación"].includes(
                field.tipo,
              ) ? (
                <div className="relative space-y-1.5">
                  <FieldLabel className="text-[11px] text-muted-foreground">
                    Asignado a
                  </FieldLabel>
                  <div className="relative">
                    <FieldInput
                      type="text"
                      placeholder="Escribe 2+ letras para buscar..."
                      value={displayUserQuery}
                      onFocus={() => {
                        setSearchDraft(matchedUser?.nombre || searchDraft);
                        setSearchFocused(true);
                        if ((matchedUser?.nombre || searchDraft).trim().length >= 2) {
                          setShowSuggestions(true);
                        }
                      }}
                      onBlur={() => {
                        setSearchFocused(false);
                        setTimeout(() => setShowSuggestions(false), 180);
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSearchDraft(val);
                        setShowSuggestions(val.trim().length >= 2);
                        if (val.trim() === "") {
                          setValue(`deducciones.${idx}.usuario_id`, "");
                        }
                      }}
                      className="h-9 pr-8 text-xs"
                    />
                    {currentUserId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setValue(`deducciones.${idx}.usuario_id`, "");
                          setSearchDraft("");
                        }}
                        aria-label="Quitar usuario asignado"
                        className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="hidden"
                    {...register(`deducciones.${idx}.usuario_id`)}
                  />
                  {showSuggestions && filteredSuggestions.length > 0 ? (
                    <ul className="absolute left-0 right-0 top-full z-50 mt-1 max-h-40 overflow-y-auto rounded-xl border border-border bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                      {filteredSuggestions.map((u) => (
                        <li
                          key={u.id}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setValue(`deducciones.${idx}.usuario_id`, u.id);
                            setSearchDraft(u.nombre || "");
                            setShowSuggestions(false);
                          }}
                          className="cursor-pointer border-b border-border/40 px-3 py-2 text-xs font-semibold text-foreground last:border-0 hover:bg-primary/10 hover:text-primary"
                        >
                          {u.nombre || "Sin nombre"}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <FieldLabel className="text-[11px] text-muted-foreground">
                  Nota / detalle
                </FieldLabel>
                <FieldInput
                  type="text"
                  {...register(`deducciones.${idx}.descripcion`)}
                  placeholder="Detalle opcional..."
                  className="h-9 text-xs"
                />
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}

export default function ProyectoForm({
  proyecto: proyectoProp,
}: ProyectoFormProps) {
  const pathname = usePathname();
  const params = useParams();
  const pathSegment =
    typeof params?.proyecto === "string" ? params.proyecto : null;
  const isEditRoute = pathname?.includes("/editar");
  const router = useRouter();

  const [proyecto, setProyecto] = useState<Proyecto | null>(
    proyectoProp ?? null,
  );
  const [notFound, setNotFound] = useState(false);

  const isEditing = Boolean(proyecto || pathSegment || isEditRoute);
  const { effectiveRole } = useUserContext();
  const isDeveloper = effectiveRole === "proyectos";

  useEffect(() => {
    if (!["super", "admin", "proyectos"].includes(effectiveRole)) {
      router.replace("/kore");
    }
  }, [effectiveRole, router]);

  const { data: proyectos, isLoading: loadingProyectos } = useProyectos();

  useEffect(() => {
    if (proyectoProp) {
      setProyecto(proyectoProp);
      return;
    }
    if (!isEditRoute) return;
    if (!pathSegment) {
      router.replace("/kore/proyectos");
      return;
    }
    if (!proyectos) return;

    const preferredId = sessionStorage.getItem("selectedProyectoId");
    const found = matchProyectoFromPathSegment(proyectos, pathSegment, preferredId);
    if (found) {
      setProyecto(found);
      setNotFound(false);
      sessionStorage.setItem("selectedProyectoId", found.id);
      const canonicalSegment = getProyectoPathSegment(found);
      if (pathSegment !== canonicalSegment) {
        router.replace(getProyectoEditarPath(found));
      }
    } else {
      setNotFound(true);
    }
  }, [pathSegment, proyectoProp, proyectos, router, isEditRoute]);

  const loadingProyecto =
    isEditRoute &&
    !proyectoProp &&
    Boolean(pathSegment) &&
    (loadingProyectos || (!proyecto && !notFound));

  const { mutate: createMutation } = useCreateProyecto();
  const { mutate: updateMutation } = useUpdateProyecto();
  const supabase = createClient();

  const [isCreatingClient, setIsCreatingClient] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [showAddForm, setShowAddForm] = useState(false);
  const [allDedExpanded, setAllDedExpanded] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    trigger,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProyectoFormValues>({
    resolver: zodResolver(
      proyectoSchema,
    ) as unknown as Resolver<ProyectoFormValues>,
    defaultValues: {
      nombre: "",
      descripcion: "",
      cliente_nombre: "",
      cliente_nit: "",
      cliente_telefono: "",
      cliente_correo: "",
      fecha_inicio: "",
      fecha_entrega: "",
      precio: 0,
      monto_mensual_fijo: 0,
      mantenimiento_fecha_cobro: "",
      estado: "En curso",
      vendedor_id: "",
      deducciones: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "deducciones",
  });

  const [newDed, setNewDed] = useState<{
    tipo: TipoDeduccion;
    porcentaje: number | string;
    descripcion: string;
    usuario_id: string;
  }>({
    tipo: "Vendedor",
    porcentaje: 10,
    descripcion: "",
    usuario_id: "",
  });

  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [showUserSuggestions, setShowUserSuggestions] = useState(false);
  const userAutocompleteRef = useRef<HTMLDivElement>(null);

  const [clientSearchInput, setClientSearchInput] = useState("");
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const clientAutocompleteRef = useRef<HTMLDivElement>(null);

  const { data: users } = useQuery({
    queryKey: ["profiles-list"],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, nombre")
        .eq("activo", true)
        .order("nombre", { ascending: true });
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: clientes } = useQuery({
    queryKey: ["pro-clientes-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pro_clientes")
        .select("id, nombre, nit, telefono, correo")
        .order("nombre", { ascending: true });
      if (error) return [];
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    if (q.length < 1) return [];
    return ((users as Profile[]) || []).filter((u) =>
      u.nombre?.toLowerCase().includes(q),
    );
  }, [users, userSearchQuery]);

  const trimmedClientQuery = clientSearchInput.trim().toLowerCase();
  const clientCharsMissing =
    trimmedClientQuery.length > 0 &&
    trimmedClientQuery.length < WIZARD_MIN_CLIENT_SEARCH
      ? WIZARD_MIN_CLIENT_SEARCH - trimmedClientQuery.length
      : 0;

  const filteredClientes = useMemo(() => {
    if (trimmedClientQuery.length < WIZARD_MIN_CLIENT_SEARCH) return [];
    return ((clientes as Cliente[]) || []).filter(
      (c) =>
        c.nombre?.toLowerCase().includes(trimmedClientQuery) ||
        c.nit?.toLowerCase().includes(trimmedClientQuery),
    );
  }, [clientes, trimmedClientQuery]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        userAutocompleteRef.current &&
        !userAutocompleteRef.current.contains(e.target as Node)
      ) {
        setShowUserSuggestions(false);
      }
      if (
        clientAutocompleteRef.current &&
        !clientAutocompleteRef.current.contains(e.target as Node)
      ) {
        setShowClientSuggestions(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const currentDeducciones = watch("deducciones") || [];
  const vendedorId = watch("vendedor_id");
  const firstComision =
    currentDeducciones.find(
      (d: DeduccionItem) =>
        (d.tipo === "Vendedor" || d.tipo === "Comisión" || d.tipo === "vendedor") &&
        d.usuario_id,
    ) ||
    currentDeducciones.find(
      (d: DeduccionItem) =>
        d.tipo === "Vendedor" || d.tipo === "Comisión" || d.tipo === "vendedor",
    );
  const firstComisionUsuarioId = firstComision?.usuario_id || "";

  useEffect(() => {
    if (firstComisionUsuarioId !== vendedorId) {
      setValue("vendedor_id", firstComisionUsuarioId);
    }
  }, [firstComisionUsuarioId, vendedorId, setValue]);

  useEffect(() => {
    if (proyecto) {
      setClientSearchInput(proyecto.cliente_nombre || "");
      reset({
        nombre: proyecto.nombre || "",
        descripcion: proyecto.descripcion || "",
        cliente_nombre: proyecto.cliente_nombre || "",
        cliente_nit: proyecto.cliente_nit || "",
        cliente_telefono: proyecto.cliente_telefono || "",
        cliente_correo: proyecto.cliente_correo || "",
        fecha_inicio: proyecto.fecha_inicio
          ? proyecto.fecha_inicio.split("T")[0]
          : "",
        fecha_entrega: proyecto.fecha_entrega
          ? proyecto.fecha_entrega.split("T")[0]
          : "",
        precio: Number(proyecto.precio) || 0,
        monto_mensual_fijo: Number(proyecto.monto_mensual_fijo) || 0,
        mantenimiento_fecha_cobro: proyecto.mantenimiento_fecha_cobro
          ? proyecto.mantenimiento_fecha_cobro.split("T")[0]
          : "",
        estado: normalizeEstadoProyecto(proyecto.estado),
        vendedor_id: proyecto.vendedor_id || "",
        deducciones: (proyecto.deducciones || []).map((d) => ({
          tipo: d.tipo,
          porcentaje: Number(d.porcentaje) || 0,
          descripcion: d.descripcion || "",
          usuario_id: d.usuario_id || "",
        })),
      });
    } else if (!isEditRoute) {
      setClientSearchInput("");
      reset({
        nombre: "",
        descripcion: "",
        cliente_nombre: "",
        cliente_nit: "",
        cliente_telefono: "",
        cliente_correo: "",
        fecha_inicio: "",
        fecha_entrega: "",
        precio: 0,
        monto_mensual_fijo: 0,
        mantenimiento_fecha_cobro: "",
        estado: "En curso",
        vendedor_id: "",
        deducciones: [
          {
            tipo: "Vendedor",
            porcentaje: 10,
            descripcion: "Comisión Vendedor",
            usuario_id: "",
          },
          {
            tipo: "Desarrollador",
            porcentaje: 25,
            descripcion: "Desarrollo",
            usuario_id: "",
          },
          {
            tipo: "IVA",
            porcentaje: 12,
            descripcion: "Impuesto al Valor Agregado",
            usuario_id: "",
          },
          {
            tipo: "Documentación",
            porcentaje: 3,
            descripcion: "Documentación",
            usuario_id: "",
          },
          {
            tipo: "Kore",
            porcentaje: 50,
            descripcion: "Retención Kore",
            usuario_id: "",
          },
        ],
      });
    }
  }, [proyecto, isEditRoute, reset]);

  // Derived watches (declared before early returns)
  const selectedClienteNombre = watch("cliente_nombre") || "";
  const selectedClienteNit = watch("cliente_nit") || "";
  const selectedClienteTel = watch("cliente_telefono") || "";
  const selectedClienteCorreo = watch("cliente_correo") || "";
  const watchDescripcion = watch("descripcion") || "";
  const watchEstado = normalizeEstadoProyecto(watch("estado"));
  const watchFechaInicio = watch("fecha_inicio") || "";
  const watchFechaEntrega = watch("fecha_entrega") || "";
  const watchFechaCobro = watch("mantenimiento_fecha_cobro") || "";
  const precioWatch = Number(watch("precio")) || 0;
  const mantWatch = Number(watch("monto_mensual_fijo")) || 0;

  const totalDeduccionesPct = currentDeducciones.reduce(
    (acc, curr) => acc + (Number(curr.porcentaje) || 0),
    0,
  );
  const totalDeduccionesMonto = (precioWatch * totalDeduccionesPct) / 100;
  const saldoEstimado = precioWatch - totalDeduccionesMonto;

  if (loadingProyecto) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <RefreshCw size={28} className="animate-spin text-primary" />
          <p className="text-xs font-bold uppercase tracking-widest">
            Cargando proyecto…
          </p>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="space-y-2 text-center">
          <p className="text-lg font-black text-foreground">
            Proyecto no encontrado
          </p>
          <p className="text-sm text-muted-foreground">
            El proyecto que buscas no existe o fue eliminado.
          </p>
        </div>
      </div>
    );
  }

  const handleRemoveClient = async () => {
    const isDark =
      typeof window !== "undefined" &&
      document.documentElement.classList.contains("dark");
    const result = await Swal.fire({
      title: "¿Quitar cliente?",
      text: "Se desvinculará del proyecto sin eliminarlo del catálogo.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: isDark ? "#27272a" : "#71717a",
      confirmButtonText: "Sí, quitar",
      cancelButtonText: "Cancelar",
      background: isDark ? "#18181b" : "#ffffff",
      color: isDark ? "#ffffff" : "#000000",
    });

    if (result.isConfirmed) {
      setClientSearchInput("");
      setValue("cliente_nombre", "", { shouldValidate: true });
      setValue("cliente_nit", "");
      setValue("cliente_telefono", "");
      setValue("cliente_correo", "");
    }
  };

  const handleAddDed = () => {
    append({
      tipo: newDed.tipo,
      porcentaje: Number(newDed.porcentaje) || 0,
      descripcion: newDed.descripcion || "",
      usuario_id: newDed.usuario_id || "",
    });
    setNewDed({
      tipo: "Vendedor",
      porcentaje: DEFAULT_PCT.Vendedor,
      descripcion: "",
      usuario_id: "",
    });
    setUserSearchQuery("");
    setShowAddForm(false);
  };

  const onSubmit = (data: ProyectoFormValues) => {
    if (isEditing && proyecto?.id) {
      updateMutation(
        { id: proyecto.id, data },
        {
          onSuccess: (res) => {
            if (!res.error) router.push("/kore/proyectos");
          },
        },
      );
    } else {
      createMutation(data, {
        onSuccess: (res) => {
          if (!res.error) router.push("/kore/proyectos");
        },
      });
    }
  };

  const onInvalid = (errs: FieldErrors<ProyectoFormValues>) => {
    if (
      errs.nombre ||
      errs.descripcion ||
      errs.estado ||
      errs.cliente_nombre ||
      errs.precio ||
      errs.fecha_inicio ||
      errs.fecha_entrega ||
      errs.monto_mensual_fijo ||
      errs.mantenimiento_fecha_cobro
    ) {
      setStep(1);
    } else if (errs.deducciones) {
      setStep(2);
    }
  };

  const goToStep = async (targetStep: 1 | 2) => {
    if (targetStep === step) return;
    if (targetStep > step && step === 1) {
      const valid = await trigger([
        "nombre",
        "descripcion",
        "estado",
        "precio",
        "fecha_inicio",
        "fecha_entrega",
        "monto_mensual_fijo",
      ]);
      if (!valid) return;
    }
    setStep(targetStep);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6"
    >
      <title>
        {isEditing
          ? `Editar Proyecto: ${proyecto?.nombre || ""} | KOREapp`
          : "Nuevo Proyecto | KOREapp"}
      </title>

      {/* Header fuera del recuadro */}
      <header className="space-y-1 px-2 md:px-1">
        <button
          type="button"
          onClick={() => router.push("/kore/proyectos")}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          Volver
        </button>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-black uppercase leading-none tracking-tight text-foreground sm:text-3xl">
            {isEditing ? (
              <>
                Editar{" "}
                <span className="text-primary">
                  {proyecto?.nombre || "Proyecto"}
                </span>
              </>
            ) : (
              <>
                Nuevo <span className="text-primary">Proyecto</span>
              </>
            )}
          </h1>
          <p className="text-xs text-muted-foreground">
            Los campos marcados con{" "}
            <span className="font-bold text-primary">*</span> son obligatorios
          </p>
        </div>
      </header>

      {/* Card única plana */}
      <div className={PROYECTO_FORM_SHELL_CLASS}>
        <div
          className="h-1 w-full shrink-0 rounded-t-[15px] bg-primary"
          aria-hidden
        />

        <form
          id="proyecto-form"
          onSubmit={handleSubmit(onSubmit, onInvalid)}
          noValidate
          className={cn("p-4 sm:p-6", !isDeveloper && "lg:min-h-[34rem]")}
        >
          {/* ======================= PASO 1 ======================= */}
          {step === 1 ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
              {/* Columna izquierda: Cliente + Identificación */}
              <div className="space-y-6">
                {/* Cliente — estilo BuscarClienteField */}
                <section className="space-y-4">
                  <SectionHeading
                    title="Cliente"
                    subtitle="Busca un cliente existente o registra uno nuevo"
                  />

                  <div className="space-y-3">
                    <div
                      className="relative space-y-1.5"
                      ref={clientAutocompleteRef}
                    >
                      <FieldLabel htmlFor="cliente_nombre">
                        Buscar cliente
                      </FieldLabel>

                      <div className="flex items-center gap-2">
                        {selectedClienteNombre ? (
                          <div className="flex h-10 flex-1 items-center justify-between gap-2 rounded-lg border border-primary/35 bg-primary/5 px-3 text-sm">
                            <span className="min-w-0 truncate font-bold text-foreground">
                              {selectedClienteNombre}
                            </span>
                            <button
                              type="button"
                              onClick={handleRemoveClient}
                              aria-label="Quitar cliente seleccionado"
                              title="Cambiar o quitar cliente"
                              className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-primary/15 hover:text-primary"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="relative flex-1">
                            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <FieldInput
                              id="cliente_nombre"
                              type="search"
                              autoComplete="off"
                              placeholder="Nombre o NIT (mín. 3 letras)..."
                              value={clientSearchInput}
                              invalid={Boolean(errors.cliente_nombre)}
                              onFocus={() => {
                                if (
                                  clientSearchInput.trim().length >=
                                  WIZARD_MIN_CLIENT_SEARCH
                                ) {
                                  setShowClientSuggestions(true);
                                }
                              }}
                              onBlur={() => {
                                setTimeout(
                                  () => setShowClientSuggestions(false),
                                  180,
                                );
                              }}
                              onChange={(e) => {
                                const val = e.target.value;
                                setClientSearchInput(val);
                                setShowClientSuggestions(
                                  val.trim().length >= WIZARD_MIN_CLIENT_SEARCH,
                                );
                              }}
                              className="pl-9"
                            />
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setIsCreatingClient(true)}
                          title="Crear nuevo cliente"
                          aria-label="Crear nuevo cliente"
                          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary bg-transparent text-primary transition-colors hover:bg-primary/10"
                        >
                          <Plus className="size-4" />
                        </button>
                      </div>

                      {!selectedClienteNombre && clientCharsMissing > 0 ? (
                        <p className="text-[11px] text-muted-foreground">
                          Escribe {clientCharsMissing} letra
                          {clientCharsMissing === 1 ? "" : "s"} más para buscar.
                        </p>
                      ) : null}

                      <AnimatePresence>
                        {!selectedClienteNombre &&
                        showClientSuggestions &&
                        trimmedClientQuery.length >= WIZARD_MIN_CLIENT_SEARCH ? (
                          <motion.ul
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.14 }}
                            className="absolute left-0 right-0 top-full z-[200] mt-1 max-h-48 overflow-y-auto rounded-xl border border-border bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
                          >
                            {filteredClientes.length > 0 ? (
                              filteredClientes.map((c) => (
                                <li
                                  key={c.id}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setClientSearchInput(c.nombre || "");
                                    setValue("cliente_nombre", c.nombre || "", {
                                      shouldValidate: true,
                                    });
                                    setValue("cliente_nit", c.nit || "");
                                    setValue(
                                      "cliente_telefono",
                                      c.telefono || "",
                                    );
                                    setValue("cliente_correo", c.correo || "");
                                    setShowClientSuggestions(false);
                                  }}
                                  className="cursor-pointer border-b border-border/40 px-3.5 py-2.5 text-left transition-colors last:border-0 hover:bg-primary/5"
                                >
                                  <p className="text-sm font-bold text-foreground">
                                    {c.nombre}
                                  </p>
                                  {c.nit ? (
                                    <p className="text-[11px] font-mono text-muted-foreground">
                                      NIT: {c.nit}
                                    </p>
                                  ) : null}
                                </li>
                              ))
                            ) : (
                              <li className="px-4 py-4 text-center text-xs text-muted-foreground">
                                <p>No se encontraron clientes.</p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowClientSuggestions(false);
                                    setIsCreatingClient(true);
                                  }}
                                  className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 font-bold text-primary hover:bg-primary/10"
                                >
                                  <Plus className="size-3.5" />
                                  Crear cliente
                                </button>
                              </li>
                            )}
                          </motion.ul>
                        ) : null}
                      </AnimatePresence>

                      <FieldError message={errors.cliente_nombre?.message} />
                    </div>

                    {selectedClienteNombre ? (
                      <dl className="grid grid-cols-1 gap-x-4 gap-y-2.5 border-t border-border/60 pt-3 text-xs sm:grid-cols-3 dark:border-zinc-800">
                        <div>
                          <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                            NIT
                          </dt>
                          <dd className="mt-0.5 font-mono font-semibold uppercase text-foreground">
                            {selectedClienteNit || "C/F"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                            Teléfono
                          </dt>
                          <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                            {formatPhoneDisplay(selectedClienteTel) || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                            Correo
                          </dt>
                          <dd className="mt-0.5 truncate font-semibold text-foreground">
                            {selectedClienteCorreo || "—"}
                          </dd>
                        </div>
                      </dl>
                    ) : null}
                  </div>
                </section>

                <section className="space-y-4 pt-2">
                  <SectionHeading
                    title="Identificación"
                    subtitle="Nombre y estado operativo"
                  />

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <FieldLabel htmlFor="nombre" required>
                        Nombre del proyecto
                      </FieldLabel>
                      <FieldInput
                        id="nombre"
                        {...register("nombre")}
                        invalid={Boolean(errors.nombre)}
                        aria-describedby={
                          errors.nombre ? "nombre-error" : undefined
                        }
                        placeholder="Ej. Sistema de inventario municipal"
                      />
                      <FieldError
                        id="nombre-error"
                        message={errors.nombre?.message}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <FieldLabel htmlFor="estado" required>
                        Estado
                      </FieldLabel>
                      <Select
                        value={watchEstado}
                        onValueChange={(val) =>
                          setValue("estado", val, { shouldValidate: true })
                        }
                      >
                        <SelectTrigger
                          id="estado"
                          className="h-10 w-full rounded-lg border-zinc-200 bg-white outline-none focus:ring-2 focus:ring-primary/25 dark:border-zinc-700 dark:bg-zinc-900"
                        >
                          <SelectValue placeholder="Seleccione un estado" />
                        </SelectTrigger>
                        <SelectContent
                          position="popper"
                          sideOffset={4}
                          className="z-[200] bg-white dark:bg-zinc-900"
                        >
                          {ESTADOS_PROYECTO.map((estado) => (
                            <SelectItem key={estado} value={estado}>
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="size-2 shrink-0 rounded-full"
                                  style={{
                                    backgroundColor:
                                      ESTADO_PROYECTO_CHART_COLOR[estado],
                                  }}
                                />
                                <span>{estado}</span>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </section>
              </div>

              {/* Columna derecha: Cronograma y Presupuesto + Mantenimiento */}
              {!isDeveloper ? (
                <div className="space-y-6">
                  <section className="space-y-4">
                    <SectionHeading
                      title="Presupuesto y Cronograma"
                      subtitle="Valor total del proyecto y fechas clave"
                    />

                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <FieldLabel htmlFor="precio" required>
                          Precio total
                        </FieldLabel>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-primary">
                            Q
                          </span>
                          <FieldInput
                            id="precio"
                            type="number"
                            min={0}
                            step="0.01"
                            inputMode="decimal"
                            placeholder="0.00"
                            invalid={Boolean(errors.precio)}
                            aria-describedby={
                              errors.precio ? "precio-error" : undefined
                            }
                            {...register("precio", { valueAsNumber: true })}
                            className="pl-8 font-semibold tabular-nums"
                          />
                        </div>
                        <FieldError
                          id="precio-error"
                          message={errors.precio?.message}
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <FieldLabel htmlFor="fecha_inicio">
                            Fecha de inicio
                          </FieldLabel>
                          <ProyectoFechaInput
                            id="fecha_inicio"
                            value={watchFechaInicio}
                            invalid={Boolean(errors.fecha_inicio)}
                            onChange={(iso) =>
                              setValue("fecha_inicio", iso, {
                                shouldValidate: true,
                              })
                            }
                          />
                          <FieldError message={errors.fecha_inicio?.message} />
                        </div>

                        <div className="space-y-1.5">
                          <FieldLabel htmlFor="fecha_entrega">
                            Fecha de entrega
                          </FieldLabel>
                          <ProyectoFechaInput
                            id="fecha_entrega"
                            value={watchFechaEntrega}
                            invalid={Boolean(errors.fecha_entrega)}
                            ariaDescribedBy={
                              errors.fecha_entrega
                                ? "fecha-entrega-error"
                                : undefined
                            }
                            onChange={(iso) =>
                              setValue("fecha_entrega", iso, {
                                shouldValidate: true,
                              })
                            }
                          />
                          <FieldError
                            id="fecha-entrega-error"
                            message={errors.fecha_entrega?.message}
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  <section className="space-y-4 pt-2">
                    <SectionHeading
                      title="Mantenimiento Mensual"
                      subtitle="Cuota recurrente opcional y mes de inicio"
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <FieldLabel htmlFor="monto_mensual_fijo">
                          Cuota mensual
                        </FieldLabel>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-primary">
                            Q
                          </span>
                          <FieldInput
                            id="monto_mensual_fijo"
                            type="number"
                            min={0}
                            step="0.01"
                            inputMode="decimal"
                            placeholder="0.00"
                            invalid={Boolean(errors.monto_mensual_fijo)}
                            {...register("monto_mensual_fijo", {
                              valueAsNumber: true,
                            })}
                            className="pl-8 pr-12 font-semibold tabular-nums"
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground">
                            /mes
                          </span>
                        </div>
                        <FieldError
                          message={
                            errors.monto_mensual_fijo?.message as
                              | string
                              | undefined
                          }
                        />
                      </div>

                      <div className="space-y-1.5">
                        <FieldLabel htmlFor="mantenimiento_fecha_cobro">
                          Inicio de cobro
                        </FieldLabel>
                        <ProyectoMesAnioInput
                          id="mantenimiento_fecha_cobro"
                          value={watchFechaCobro}
                          onChange={(iso) =>
                            setValue("mantenimiento_fecha_cobro", iso, {
                              shouldValidate: true,
                            })
                          }
                        />
                      </div>
                    </div>
                  </section>
                </div>
              ) : null}
              </div>

              {/* Descripción / alcance a todo lo ancho */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor="descripcion">
                    Descripción / alcance
                  </FieldLabel>
                  <span
                    className={cn(
                      "text-[11px] tabular-nums",
                      watchDescripcion.length > 480
                        ? "font-semibold text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {watchDescripcion.length} / 500
                  </span>
                </div>
                <textarea
                  id="descripcion"
                  rows={3}
                  maxLength={500}
                  {...register("descripcion")}
                  aria-invalid={Boolean(errors.descripcion) || undefined}
                  placeholder="Resumen breve de objetivos, módulos o entregables principales..."
                  className={cn(
                    "flex min-h-[84px] w-full resize-y rounded-lg border bg-white px-3 py-2 text-sm text-foreground transition-colors outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 dark:bg-zinc-900",
                    errors.descripcion
                      ? "border-destructive ring-2 ring-destructive/20"
                      : "border-zinc-200 dark:border-zinc-700 focus-visible:border-primary focus-visible:ring-primary/25",
                  )}
                />
                <FieldError message={errors.descripcion?.message} />
              </div>
            </div>
          ) : null}

          {/* ======================= PASO 2 ======================= */}
          {step === 2 && !isDeveloper ? (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
              {/* Deducciones */}
              <section className="space-y-4">
                <SectionHeading
                  title="Gastos y Deducciones"
                  subtitle="Distribución de porcentajes sobre el precio total"
                  right={
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md border px-2 py-1 text-xs font-black tabular-nums",
                          totalDeduccionesPct > 100
                            ? "border-destructive/40 bg-destructive/10 text-destructive"
                            : "border-primary/25 bg-primary/10 text-primary",
                        )}
                      >
                        {totalDeduccionesPct.toFixed(2).replace(/\.00$/, "")}%
                      </span>
                      {fields.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setAllDedExpanded((v) => !v)}
                          title="Expandir o colapsar todas"
                          className="cursor-pointer rounded-lg border border-border p-1.5 text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:border-zinc-700 dark:hover:bg-zinc-800"
                        >
                          <ChevronDown
                            size={14}
                            className={cn(
                              "transition-transform duration-200",
                              allDedExpanded && "rotate-180",
                            )}
                          />
                        </button>
                      ) : null}
                    </div>
                  }
                />

                {totalDeduccionesPct > 100 ? (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive"
                  >
                    <AlertTriangle className="size-4 shrink-0" />
                    <span>
                      La suma de deducciones supera el 100% ({totalDeduccionesPct}%). Revisa los porcentajes antes de guardar.
                    </span>
                  </div>
                ) : null}

                <div>
                  <AnimatePresence mode="popLayout">
                    {fields.length > 0 ? (
                      fields
                        .map((field, index) => ({
                          ...field,
                          originalIndex: index,
                        }))
                        .sort(
                          (a, b) =>
                            DEDUCCION_ORDER(a.tipo) - DEDUCCION_ORDER(b.tipo),
                        )
                        .map((field) => (
                          <DeduccionRow
                            key={field.id}
                            field={field}
                            idx={field.originalIndex}
                            precio={precioWatch}
                            users={users as Profile[] | undefined}
                            setValue={setValue}
                            register={register}
                            onRemove={() => remove(field.originalIndex)}
                            forceOpen={allDedExpanded}
                          />
                        ))
                    ) : (
                      <p className="py-6 text-center text-xs text-muted-foreground">
                        Sin deducciones configuradas.
                      </p>
                    )}
                  </AnimatePresence>
                </div>

                {!showAddForm ? (
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-primary/50 px-4 py-2.5 text-xs font-bold text-primary transition-colors hover:border-primary hover:bg-primary/5"
                  >
                    <Plus className="size-3.5" />
                    Agregar deducción
                  </button>
                ) : (
                  <div className="space-y-3 border-t border-border/70 pt-4 dark:border-zinc-800">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-widest text-primary">
                        Nueva deducción
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddForm(false)}
                        className="cursor-pointer text-xs font-semibold text-muted-foreground hover:text-foreground"
                      >
                        Cancelar
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_110px]">
                      <div className="space-y-1.5">
                        <FieldLabel>Tipo</FieldLabel>
                        <Select
                          value={newDed.tipo}
                          onValueChange={(val) =>
                            setNewDed((p) => ({
                              ...p,
                              tipo: val as TipoDeduccion,
                              porcentaje: DEFAULT_PCT[val] ?? 0,
                            }))
                          }
                        >
                          <SelectTrigger className="h-10 w-full rounded-lg border-zinc-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
                            <SelectValue placeholder="Seleccione tipo" />
                          </SelectTrigger>
                          <SelectContent
                            position="popper"
                            sideOffset={4}
                            className="z-[200] bg-white dark:bg-zinc-900"
                          >
                            {TIPOS_DEDUCCION.map((t) => (
                              <SelectItem key={t} value={t}>
                                {t}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <FieldLabel>Porcentaje</FieldLabel>
                        <div className="relative">
                          <FieldInput
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            value={newDed.porcentaje}
                            onChange={(e) =>
                              setNewDed((p) => ({
                                ...p,
                                porcentaje:
                                  e.target.value === ""
                                    ? ""
                                    : Number(e.target.value),
                              }))
                            }
                            className="pr-7 text-right tabular-nums"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                            %
                          </span>
                        </div>
                      </div>
                    </div>

                    {newDed.tipo !== "IVA" ? (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div
                          className="relative space-y-1.5"
                          ref={userAutocompleteRef}
                        >
                          <FieldLabel>Asignar a</FieldLabel>
                          <FieldInput
                            type="text"
                            autoComplete="off"
                            placeholder="Buscar usuario..."
                            value={userSearchQuery}
                            onFocus={() => {
                              if (userSearchQuery.trim().length >= 1) {
                                setShowUserSuggestions(true);
                              }
                            }}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUserSearchQuery(val);
                              setShowUserSuggestions(val.trim().length >= 1);
                              if (val.trim() === "") {
                                setNewDed((p) => ({ ...p, usuario_id: "" }));
                              }
                            }}
                          />
                          {showUserSuggestions && filteredUsers.length > 0 ? (
                            <ul className="absolute left-0 right-0 top-full z-[200] mt-1 max-h-40 overflow-y-auto rounded-xl border border-border bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                              {filteredUsers.map((u) => (
                                <li
                                  key={u.id}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    setNewDed((p) => ({
                                      ...p,
                                      usuario_id: u.id,
                                    }));
                                    setUserSearchQuery(u.nombre || "");
                                    setShowUserSuggestions(false);
                                  }}
                                  className="cursor-pointer border-b border-border/40 px-3 py-2 text-xs font-semibold text-foreground last:border-0 hover:bg-primary/10 hover:text-primary"
                                >
                                  {u.nombre || "Sin nombre"}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>

                        <div className="space-y-1.5">
                          <FieldLabel>Nota opcional</FieldLabel>
                          <FieldInput
                            type="text"
                            placeholder="Detalle breve..."
                            value={newDed.descripcion}
                            onChange={(e) =>
                              setNewDed((p) => ({
                                ...p,
                                descripcion: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>
                    ) : null}

                    <ProyectoActionButton
                      label="Agregar a la lista"
                      accent="primary"
                      icon={<Plus className="size-3.5" />}
                      iconPosition="left"
                      onClick={handleAddDed}
                    />
                  </div>
                )}
              </section>

              {/* Resumen estilo VerDetalleCliente */}
              <section className="space-y-4">
                <SectionHeading
                  title="Resumen"
                  subtitle="Vista previa antes de guardar"
                />

                <dl className="divide-y divide-border/60 text-sm dark:divide-zinc-800">
                  <div className="pb-3">
                    <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                      Proyecto
                    </dt>
                    <dd className="mt-0.5 text-base font-bold text-foreground">
                      {watch("nombre") || "Sin nombre"}
                    </dd>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-3">
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                        Estado
                      </dt>
                      <dd className="mt-0.5 text-xs font-bold text-foreground">
                        {watchEstado}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                        Cliente
                      </dt>
                      <dd className="mt-0.5 truncate text-xs font-semibold text-foreground">
                        {selectedClienteNombre || "Sin asignar"}
                      </dd>
                    </div>
                  </div>

                  {watchFechaInicio || watchFechaEntrega ? (
                    <div className="grid grid-cols-2 gap-4 py-3">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                          Inicio
                        </dt>
                        <dd className="mt-0.5 text-xs font-semibold tabular-nums text-foreground">
                          {formatDateReadable(watchFechaInicio)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                          Entrega
                        </dt>
                        <dd className="mt-0.5 text-xs font-semibold tabular-nums text-foreground">
                          {formatDateReadable(watchFechaEntrega)}
                        </dd>
                      </div>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-4 py-3">
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                        Precio total
                      </dt>
                      <dd className="mt-0.5 text-base font-black tabular-nums text-foreground">
                        {formatMoneyGt(precioWatch)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                        Deducciones ({totalDeduccionesPct.toFixed(1).replace(/\.0$/, "")}%)
                      </dt>
                      <dd className="mt-0.5 text-base font-bold tabular-nums text-muted-foreground">
                        −{formatMoneyGt(totalDeduccionesMonto)}
                      </dd>
                    </div>
                  </div>

                  <div className="py-3">
                    <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                      Saldo final estimado
                    </dt>
                    <dd
                      className={cn(
                        "mt-0.5 text-xl font-black tabular-nums",
                        saldoEstimado < 0 ? "text-destructive" : "text-primary",
                      )}
                    >
                      {formatMoneyGt(saldoEstimado)}
                    </dd>
                  </div>

                  {mantWatch > 0 ? (
                    <div className="pt-3">
                      <dt className="text-[10px] font-bold uppercase tracking-widest text-primary">
                        Mantenimiento mensual
                      </dt>
                      <dd className="mt-0.5 text-sm font-bold tabular-nums text-teal-600 dark:text-teal-400">
                        {formatMoneyGt(mantWatch)}
                        <span className="text-xs font-semibold text-muted-foreground">
                          /mes
                        </span>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </section>
            </div>
          ) : null}
        </form>

        {/* Footer del Wizard con botones táctiles estilo thecarsplacelotinc */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-border bg-zinc-50/60 px-4 py-3.5 sm:justify-between sm:px-6 dark:border-zinc-700 dark:bg-zinc-900/80",
            isEditing || isDeveloper || step === 2
              ? "justify-between"
              : "justify-center",
          )}
        >
          {!isDeveloper ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2) : s))}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-3.5" />
                Ant.
              </button>

              <div className="flex items-center gap-1.5">
                {([1, 2] as const).map((formStep, idx) => (
                  <div key={formStep} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void goToStep(formStep)}
                      aria-label={`Paso ${formStep}`}
                      aria-current={step === formStep ? "step" : undefined}
                      className={cn(
                        "flex size-7 cursor-pointer items-center justify-center rounded-full border text-xs font-bold transition-colors",
                        step === formStep
                          ? "border-primary bg-primary text-white"
                          : step > formStep
                            ? "border-primary/40 bg-primary/10 text-primary"
                            : "border-zinc-300 bg-transparent text-muted-foreground hover:border-primary hover:text-primary dark:border-zinc-600",
                      )}
                    >
                      {formStep}
                    </button>
                    {idx < 1 ? (
                      <span
                        className={cn(
                          "h-px w-5 transition-colors",
                          step > formStep
                            ? "bg-primary"
                            : "bg-zinc-300 dark:bg-zinc-700",
                        )}
                      />
                    ) : null}
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={step === 2}
                onClick={() => void goToStep(2)}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-primary transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sig.
              </button>
            </div>
          ) : (
            <div />
          )}

          {isEditing || isDeveloper || step === 2 ? (
            <div className="flex flex-wrap items-center gap-2">
              <ProyectoActionButton
                form="proyecto-form"
                type="submit"
                label={isEditing ? "Guardar cambios" : "Crear proyecto"}
                accent="success"
                morphFrom={SaveIcon}
                morphTo={CheckIcon}
                loading={isSubmitting}
                disabled={isSubmitting}
              />
            </div>
          ) : null}
        </div>
      </div>

      {isCreatingClient ? (
        <CrearClienteModal
          isOpen={isCreatingClient}
          onClose={() => setIsCreatingClient(false)}
          initialName={clientSearchInput.trim() || selectedClienteNombre || ""}
          onSuccess={(newCliente) => {
            setClientSearchInput(newCliente.nombre || "");
            setValue("cliente_nombre", newCliente.nombre || "", {
              shouldValidate: true,
            });
            setValue("cliente_nit", newCliente.nit || "");
            setValue("cliente_telefono", newCliente.telefono || "");
            setValue("cliente_correo", newCliente.correo || "");
          }}
        />
      ) : null}
    </motion.div>
  );
}
