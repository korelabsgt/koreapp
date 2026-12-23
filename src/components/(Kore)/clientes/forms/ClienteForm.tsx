"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronDown, ChevronLeft, Loader2 } from "lucide-react";
import { Check, Save } from "lucide";
import {
  useClientes,
  useCreateCliente,
  useUpdateCliente,
} from "@/components/(Kore)/clientes/lib/hooks";
import { ProyectoActionButton } from "@/components/(Kore)/proyectos/ui/ProyectoActionButton";
import { cn } from "@/lib/utils";
import { DEPARTAMENTOS_GUATEMALA } from "@/utils/guatemala";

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

const CLIENTE_FORM_SHELL_CLASS =
  "overflow-visible rounded-2xl border border-zinc-300 bg-white shadow-none dark:border-zinc-700 dark:bg-zinc-900";

const FIELD_INPUT_CLASS =
  "flex h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-950/60";

const FIELD_LABEL_CLASS =
  "block text-xs font-semibold text-foreground/90";

function parsePhoneNumber(phone: string) {
  if (!phone) return { countryCode: "+502", localNumber: "" };
  const sorted = [...COUNTRIES].sort((a, b) => b.code.length - a.code.length);
  const matched = sorted.find((c) => phone.startsWith(c.code));
  if (matched) {
    return {
      countryCode: matched.code,
      localNumber: phone.slice(matched.code.length),
    };
  }
  return { countryCode: "+502", localNumber: phone };
}

function ClienteFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const paramId = searchParams.get("id");
  const isEditRoute = pathname?.includes("/editar");

  const [editingId, setEditingId] = useState<string | null>(() => {
    if (!isEditRoute) return null;
    if (paramId) return paramId;
    return typeof window !== "undefined"
      ? sessionStorage.getItem("selectedClienteId")
      : null;
  });

  const { data: allClientes, isLoading: loadingClientes } = useClientes();
  const createMutation = useCreateCliente();
  const updateMutation = useUpdateCliente();

  const [step, setStep] = useState<1 | 2>(1);

  const [formData, setFormData] = useState({
    nombre: "",
    legal_name: "",
    nit: "",
    address: "",
    contact_name: "",
    telefono: "",
    correo: "",
    departamento: "",
    municipio: "",
    notes: "",
  });
  const [formErrors, setFormErrors] = useState<{
    nombre?: string;
    correo?: string;
  }>({});

  const [selectedCountry, setSelectedCountry] = useState("+502");
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [showDeptoDropdown, setShowDeptoDropdown] = useState(false);
  const [showMuniDropdown, setShowMuniDropdown] = useState(false);
  const [deptoSearchTerm, setDeptoSearchTerm] = useState("");
  const [muniSearchTerm, setMuniSearchTerm] = useState("");

  useEffect(() => {
    if (!isEditRoute) return;
    if (editingId) {
      if (paramId) {
        sessionStorage.setItem("selectedClienteId", paramId);
        router.replace("/kore/clientes/editar");
      }
      return;
    }
    router.replace("/kore/clientes");
  }, [editingId, paramId, isEditRoute, router]);

  useEffect(() => {
    if (!editingId || !allClientes) return;
    const found = allClientes.find((c) => c.id === editingId);
    if (found) {
      const { countryCode, localNumber } = parsePhoneNumber(found.telefono || "");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedCountry(countryCode);
      setFormData({
        nombre: found.nombre,
        legal_name: (found as { legal_name?: string }).legal_name || "",
        nit: found.nit || "",
        address: (found as { address?: string }).address || "",
        contact_name: (found as { contact_name?: string }).contact_name || "",
        telefono: localNumber,
        correo: found.correo || "",
        departamento: found.departamento || "",
        municipio: found.municipio || "",
        notes: (found as { notes?: string }).notes || "",
      });
    } else {
      setEditingId(null);
      router.replace("/kore/clientes");
    }
  }, [editingId, allClientes, router]);

  const municipiosDisponibles = useMemo(() => {
    if (!formData.departamento) return [];
    const depto = DEPARTAMENTOS_GUATEMALA.find(
      (d) => d.nombre === formData.departamento,
    );
    return depto ? depto.municipios : [];
  }, [formData.departamento]);

  const filteredDeptos = useMemo(() => {
    const term = deptoSearchTerm.toLowerCase().trim();
    if (!term) return DEPARTAMENTOS_GUATEMALA;
    return DEPARTAMENTOS_GUATEMALA.filter((d) =>
      d.nombre.toLowerCase().includes(term),
    );
  }, [deptoSearchTerm]);

  const filteredMunis = useMemo(() => {
    const term = muniSearchTerm.toLowerCase().trim();
    if (!term) return municipiosDisponibles;
    return municipiosDisponibles.filter((m) =>
      m.toLowerCase().includes(term),
    );
  }, [muniSearchTerm, municipiosDisponibles]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name as keyof typeof formErrors]) {
      setFormErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSelectDepartamento = (deptoNombre: string) => {
    setFormData((prev) => ({
      ...prev,
      departamento: deptoNombre,
      municipio: "",
    }));
    setShowDeptoDropdown(false);
    setDeptoSearchTerm("");
  };

  const handleSelectMunicipio = (muniNombre: string) => {
    setFormData((prev) => ({
      ...prev,
      municipio: muniNombre,
    }));
    setShowMuniDropdown(false);
    setMuniSearchTerm("");
  };

  const validateStep1 = () => {
    const errors: typeof formErrors = {};
    if (!formData.nombre.trim()) {
      errors.nombre = "El nombre es requerido";
    }
    if (formData.correo.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.correo)) {
        errors.correo = "Formato de correo inválido";
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goToStep = (targetStep: 1 | 2) => {
    if (targetStep === step) return;
    if (targetStep === 2 && !validateStep1()) return;
    setStep(targetStep);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    const payload = {
      ...formData,
      telefono: formData.telefono.trim()
        ? selectedCountry + formData.telefono.trim()
        : "",
    };

    if (editingId) {
      updateMutation.mutate(
        { id: editingId, data: payload },
        {
          onSuccess: (res) => {
            if (!res.error) {
              sessionStorage.removeItem("selectedClienteId");
              router.push("/kore/clientes");
            }
          },
        },
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: (res) => {
          if (!res.error) {
            router.push("/kore/clientes");
          }
        },
      });
    }
  };

  const handleBack = () => {
    sessionStorage.removeItem("selectedClienteId");
    router.push("/kore/clientes");
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  if (editingId && loadingClientes) {
    return (
      <div className="mx-auto flex w-full max-w-6xl items-center justify-center gap-3 px-3 py-24 text-muted-foreground md:px-6">
        <Loader2 className="size-5 animate-spin text-primary" />
        <span className="text-sm font-medium">Cargando cliente...</span>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6"
    >
      <title>
        {editingId
          ? `Editar Cliente: ${formData.nombre || ""} | KOREapp`
          : "Nuevo Cliente | KOREapp"}
      </title>

      {/* Header fuera del formulario */}
      <header className="space-y-1 px-2 md:px-1">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          Volver
        </button>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-black uppercase leading-none tracking-tight text-foreground sm:text-3xl">
            {editingId ? (
              <>
                Editar{" "}
                <span className="text-primary">
                  {formData.nombre || "Cliente"}
                </span>
              </>
            ) : (
              <>
                Nuevo <span className="text-primary">Cliente</span>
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
      <div className={CLIENTE_FORM_SHELL_CLASS}>
        <div
          className="h-1 w-full shrink-0 rounded-t-[15px] bg-primary"
          aria-hidden
        />

        <form
          id="cliente-form"
          onSubmit={handleFormSubmit}
          noValidate
          className="p-4 sm:p-6 lg:min-h-[27rem]"
        >
          {/* ======================= PASO 1 ======================= */}
          {step === 1 ? (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
              {/* Columna izquierda: Identificación y contacto */}
              <section className="space-y-4">
                <div>
                  <h2 className="text-xs font-black uppercase tracking-widest text-primary">
                    Identificación y contacto
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Datos principales del cliente
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="nombre" className={FIELD_LABEL_CLASS}>
                      Nombre completo <span className="text-primary">*</span>
                    </label>
                    <input
                      id="nombre"
                      name="nombre"
                      type="text"
                      required
                      placeholder="Ej. Angel Mata"
                      value={formData.nombre}
                      onChange={handleInputChange}
                      className={cn(
                        FIELD_INPUT_CLASS,
                        formErrors.nombre &&
                          "border-destructive focus:border-destructive focus:ring-destructive/20",
                      )}
                    />
                    {formErrors.nombre ? (
                      <p className="text-xs font-medium text-destructive">
                        {formErrors.nombre}
                      </p>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="nit" className={FIELD_LABEL_CLASS}>
                        NIT
                      </label>
                      <input
                        id="nit"
                        name="nit"
                        type="text"
                        placeholder="Ej. CF o 1234567-8"
                        value={formData.nit}
                        onChange={handleInputChange}
                        className={FIELD_INPUT_CLASS}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="telefono" className={FIELD_LABEL_CLASS}>
                        Teléfono de contacto
                      </label>
                      <div
                        className="relative flex gap-2"
                        onMouseLeave={() => setShowCountryDropdown(false)}
                      >
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setShowCountryDropdown(!showCountryDropdown)
                            }
                            className="flex h-10 cursor-pointer items-center justify-between gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 text-sm text-foreground transition-colors focus:border-primary focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60"
                          >
                            <span className="text-base">
                              {COUNTRIES.find((c) => c.code === selectedCountry)
                                ?.flag || "🇬🇹"}
                            </span>
                            <ChevronDown
                              size={12}
                              className="text-muted-foreground"
                            />
                          </button>

                          {showCountryDropdown ? (
                            <div className="custom-scrollbar absolute left-0 z-50 mt-1.5 max-h-48 w-44 overflow-y-auto rounded-xl border border-zinc-300 bg-white p-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-950">
                              {COUNTRIES.map((c) => (
                                <button
                                  key={c.code}
                                  type="button"
                                  onClick={() => {
                                    setSelectedCountry(c.code);
                                    setShowCountryDropdown(false);
                                  }}
                                  className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:bg-primary/10"
                                >
                                  <span className="text-base">{c.flag}</span>
                                  <span className="font-semibold">
                                    {c.name}
                                  </span>
                                  <span className="ml-auto text-muted-foreground">
                                    {c.code}
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </div>

                        <input
                          id="telefono"
                          name="telefono"
                          type="text"
                          placeholder="40001234"
                          value={formData.telefono}
                          onChange={handleInputChange}
                          className={cn(FIELD_INPUT_CLASS, "flex-1")}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="correo" className={FIELD_LABEL_CLASS}>
                      Correo electrónico
                    </label>
                    <input
                      id="correo"
                      name="correo"
                      type="email"
                      placeholder="ejemplo@correo.com"
                      value={formData.correo}
                      onChange={handleInputChange}
                      className={cn(
                        FIELD_INPUT_CLASS,
                        formErrors.correo &&
                          "border-destructive focus:border-destructive focus:ring-destructive/20",
                      )}
                    />
                    {formErrors.correo ? (
                      <p className="text-xs font-medium text-destructive">
                        {formErrors.correo}
                      </p>
                    ) : null}
                  </div>
                </div>
              </section>

              {/* Columna derecha: Ubicación */}
              <section className="space-y-4">
                <div>
                  <h2 className="text-xs font-black uppercase tracking-widest text-primary">
                    Ubicación
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Departamento y municipio del cliente
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="relative space-y-1.5">
                    <label
                      htmlFor="departamento"
                      className={FIELD_LABEL_CLASS}
                    >
                      Departamento
                    </label>
                    <button
                      id="departamento"
                      type="button"
                      onClick={() => {
                        setShowDeptoDropdown(!showDeptoDropdown);
                        setDeptoSearchTerm("");
                      }}
                      className={cn(
                        FIELD_INPUT_CLASS,
                        "cursor-pointer items-center justify-between text-left",
                      )}
                    >
                      <span
                        className={cn(
                          "truncate",
                          !formData.departamento && "text-muted-foreground/70",
                        )}
                      >
                        {formData.departamento || "Seleccionar..."}
                      </span>
                      <ChevronDown
                        size={14}
                        className="shrink-0 text-muted-foreground"
                      />
                    </button>

                    {showDeptoDropdown ? (
                      <>
                        <div
                          className="fixed inset-0 z-[115] cursor-default bg-black/50 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none"
                          onClick={() => {
                            setShowDeptoDropdown(false);
                            setDeptoSearchTerm("");
                          }}
                        />
                        <div className="fixed inset-x-6 top-[12%] z-[120] flex max-h-[35vh] flex-col overflow-hidden rounded-xl border border-zinc-300 bg-white shadow-2xl md:absolute md:left-0 md:right-0 md:top-full md:mt-1.5 md:max-h-64 dark:border-zinc-700 dark:bg-zinc-950">
                          <div
                            className="shrink-0 border-b border-border p-1.5 dark:border-zinc-800"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              placeholder="Buscar..."
                              value={deptoSearchTerm}
                              onChange={(e) =>
                                setDeptoSearchTerm(e.target.value)
                              }
                              className="h-8 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-foreground outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900"
                              autoFocus
                            />
                          </div>
                          <div className="custom-scrollbar max-h-[25vh] flex-1 overflow-y-auto p-1.5 md:max-h-48">
                            <button
                              type="button"
                              onClick={() => handleSelectDepartamento("")}
                              className="flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              Seleccionar...
                            </button>
                            {filteredDeptos.length === 0 ? (
                              <p className="py-4 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                Sin resultados
                              </p>
                            ) : (
                              filteredDeptos.map((depto) => (
                                <button
                                  key={depto.nombre}
                                  type="button"
                                  onClick={() =>
                                    handleSelectDepartamento(depto.nombre)
                                  }
                                  className={cn(
                                    "flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-primary/10 hover:text-primary",
                                    formData.departamento === depto.nombre &&
                                      "bg-primary/10 font-bold text-primary",
                                  )}
                                >
                                  {depto.nombre}
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>

                  <div className="relative space-y-1.5">
                    <label htmlFor="municipio" className={FIELD_LABEL_CLASS}>
                      Municipio
                    </label>
                    <button
                      id="municipio"
                      type="button"
                      disabled={!formData.departamento}
                      onClick={() => {
                        setShowMuniDropdown(!showMuniDropdown);
                        setMuniSearchTerm("");
                      }}
                      className={cn(
                        FIELD_INPUT_CLASS,
                        "cursor-pointer items-center justify-between text-left disabled:cursor-not-allowed disabled:opacity-50",
                      )}
                    >
                      <span
                        className={cn(
                          "truncate",
                          !formData.municipio && "text-muted-foreground/70",
                        )}
                      >
                        {formData.municipio || "Seleccionar..."}
                      </span>
                      <ChevronDown
                        size={14}
                        className="shrink-0 text-muted-foreground"
                      />
                    </button>

                    {showMuniDropdown && formData.departamento ? (
                      <>
                        <div
                          className="fixed inset-0 z-[115] cursor-default bg-black/50 backdrop-blur-sm md:bg-transparent md:backdrop-blur-none"
                          onClick={() => {
                            setShowMuniDropdown(false);
                            setMuniSearchTerm("");
                          }}
                        />
                        <div className="fixed inset-x-6 top-[12%] z-[120] flex max-h-[35vh] flex-col overflow-hidden rounded-xl border border-zinc-300 bg-white shadow-2xl md:absolute md:left-0 md:right-0 md:top-full md:mt-1.5 md:max-h-64 dark:border-zinc-700 dark:bg-zinc-950">
                          <div
                            className="shrink-0 border-b border-border p-1.5 dark:border-zinc-800"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              placeholder="Buscar..."
                              value={muniSearchTerm}
                              onChange={(e) =>
                                setMuniSearchTerm(e.target.value)
                              }
                              className="h-8 w-full rounded-md border border-zinc-300 bg-white px-2.5 text-xs text-foreground outline-none focus:border-primary dark:border-zinc-700 dark:bg-zinc-900"
                              autoFocus
                            />
                          </div>
                          <div className="custom-scrollbar max-h-[25vh] flex-1 overflow-y-auto p-1.5 md:max-h-48">
                            <button
                              type="button"
                              onClick={() => handleSelectMunicipio("")}
                              className="flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              Seleccionar...
                            </button>
                            {filteredMunis.length === 0 ? (
                              <p className="py-4 text-center text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                Sin resultados
                              </p>
                            ) : (
                              filteredMunis.map((muni) => (
                                <button
                                  key={muni}
                                  type="button"
                                  onClick={() => handleSelectMunicipio(muni)}
                                  className={cn(
                                    "flex w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-primary/10 hover:text-primary",
                                    formData.municipio === muni &&
                                      "bg-primary/10 font-bold text-primary",
                                  )}
                                >
                                  {muni}
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </>
                    ) : null}
                  </div>
                </div>
              </section>
            </div>
          ) : null}

          {/* ======================= PASO 2 ======================= */}
          {step === 2 ? (
            <section className="space-y-4">
              <div>
                <h2 className="text-xs font-black uppercase tracking-widest text-primary">
                  Información comercial (CRM)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Datos opcionales de facturación, contacto y notas
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="legal_name" className={FIELD_LABEL_CLASS}>
                    Razón social
                  </label>
                  <input
                    id="legal_name"
                    type="text"
                    name="legal_name"
                    value={formData.legal_name}
                    onChange={handleInputChange}
                    placeholder="Nombre legal de la empresa"
                    className={FIELD_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact_name" className={FIELD_LABEL_CLASS}>
                    Persona de contacto
                  </label>
                  <input
                    id="contact_name"
                    type="text"
                    name="contact_name"
                    value={formData.contact_name}
                    onChange={handleInputChange}
                    placeholder="Ej. Ing. Carlos Méndez"
                    className={FIELD_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="address" className={FIELD_LABEL_CLASS}>
                    Dirección completa
                  </label>
                  <input
                    id="address"
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    placeholder="Zona, calle, edificio o ciudad"
                    className={FIELD_INPUT_CLASS}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="notes" className={FIELD_LABEL_CLASS}>
                    Notas internas
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={5}
                    value={formData.notes}
                    onChange={handleInputChange}
                    placeholder="Observaciones comerciales, acuerdos o referencias..."
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-950/60"
                  />
                </div>
              </div>
            </section>
          ) : null}
        </form>

        {/* Footer del Wizard */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-b-2xl border-t border-border bg-zinc-50/60 px-4 py-3.5 sm:justify-between sm:px-6 dark:border-zinc-700 dark:bg-zinc-900/80",
            editingId || step === 2 ? "justify-between" : "justify-center",
          )}
        >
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
                    onClick={() => goToStep(formStep)}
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
              onClick={() => goToStep(2)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-primary transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sig.
            </button>
          </div>

          {editingId || step === 2 ? (
            <div className="flex flex-wrap items-center gap-2">
              <ProyectoActionButton
                form="cliente-form"
                type="submit"
                label={editingId ? "Guardar cambios" : "Registrar cliente"}
                accent="success"
                morphFrom={Save}
                morphTo={Check}
                loading={isSubmitting}
                disabled={isSubmitting}
              />
            </div>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}

export default function ClienteForm() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-6xl items-center justify-center gap-3 px-3 py-24 text-muted-foreground md:px-6">
          <Loader2 className="size-5 animate-spin text-primary" />
          <span className="text-sm font-medium">Cargando formulario...</span>
        </div>
      }
    >
      <ClienteFormContent />
    </Suspense>
  );
}
