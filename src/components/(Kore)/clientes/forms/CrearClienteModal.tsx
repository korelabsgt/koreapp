"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { clienteSchema, ClienteFormValues } from "@/components/(Kore)/clientes/lib/zod";
import { Cliente } from "@/components/(Kore)/proyectos/lib/zod";
import { useCreateCliente } from "@/components/(Kore)/clientes/lib/hooks";
import { Loader2, Save, Users, Mail } from "lucide-react";
import { KorePhoneInput } from "@/components/ui/KorePhoneInput";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

interface CrearClienteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newCliente: Cliente) => void;
  initialName?: string;
}

export function CrearClienteModal({ isOpen, onClose, onSuccess, initialName }: CrearClienteModalProps) {
  const { register, handleSubmit, formState: { errors }, watch, setValue, reset } = useForm<ClienteFormValues>({
    resolver: zodResolver(clienteSchema),
    defaultValues: {
      nombre: initialName || "",
      nit: "C/F",
      telefono: "",
      correo: "",
      departamento: "",
      municipio: "",
    },
  });

  const createMutation = useCreateCliente();
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    reset();
    onClose();
  };

  const onSubmit = async (data: ClienteFormValues) => {
    setLoading(true);
    createMutation.mutate(data, {
      onSuccess: (res) => {
        setLoading(false);
        if (!res.error) {
          onSuccess({
            id: res.cliente?.id,
            nombre: res.cliente?.nombre || data.nombre,
            nit: res.cliente?.nit || data.nit,
            telefono: res.cliente?.telefono || data.telefono,
            correo: res.cliente?.correo || data.correo,
          });
          reset();
          onClose();
        }
      },
      onError: () => {
        setLoading(false);
      }
    });
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
    >
      <DialogContent className="z-[200] w-full max-w-2xl overflow-hidden rounded-3xl border border-zinc-200 bg-white/95 p-0 shadow-2xl shadow-black/60 backdrop-blur-xl dark:border-zinc-800/80 dark:bg-zinc-900/95 sm:max-w-2xl">
        {/* Gradient accent top */}
        <div className="absolute top-0 right-0 left-0 h-px bg-gradient-to-r from-transparent via-celeste-kore/50 to-transparent" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 p-6 md:p-8 dark:border-zinc-800/80">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-celeste-kore/20 bg-celeste-kore/10">
              <Users className="size-6 text-celeste-kore" />
            </div>
            <div>
              <DialogDescription className="text-[9px] font-black uppercase tracking-widest text-primary/80 sm:text-xs">
                Formulario de Cliente
              </DialogDescription>
              <DialogTitle className="mt-0.5 text-xl leading-none font-black uppercase tracking-tight text-black sm:text-3xl dark:text-white">
                NUEVO <span className="text-celeste-kore">CLIENTE</span>
              </DialogTitle>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form
          onSubmit={(e) => {
            e.stopPropagation();
            void handleSubmit(onSubmit)(e);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="grid flex-1 grid-cols-1 content-start gap-x-6 gap-y-5 overflow-y-auto p-6 md:grid-cols-2 md:p-8">
            {/* Nombre Completo */}
            <div className="grid gap-2 md:col-span-2">
              <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                Nombre Completo *
              </label>
              <input
                {...register("nombre")}
                type="text"
                placeholder="Ej. Angel Mata"
                className={`flex h-11 w-full rounded-xl border bg-black/5 px-4 py-2 text-sm text-black outline-none transition-all focus:ring-2 focus:outline-none dark:bg-black/40 dark:text-white ${
                  errors.nombre
                    ? "border-destructive focus:ring-destructive/50"
                    : "border-input focus:ring-red-600/50 dark:border-white/10"
                }`}
              />
              {errors.nombre && (
                <p className="text-[10px] font-semibold text-destructive">{errors.nombre.message}</p>
              )}
            </div>

            {/* NIT */}
            <div className="grid gap-2">
              <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                NIT *
              </label>
              <input
                {...register("nit")}
                type="text"
                placeholder="Ej. C/F o 1234567-8"
                className={`flex h-11 w-full rounded-xl border bg-black/5 px-4 py-2 text-sm text-black outline-none transition-all focus:ring-2 focus:outline-none dark:bg-black/40 dark:text-white ${
                  errors.nit
                    ? "border-destructive focus:ring-destructive/50"
                    : "border-input focus:ring-red-600/50 dark:border-white/10"
                }`}
              />
              {errors.nit && (
                <p className="text-[10px] font-semibold text-destructive">{errors.nit.message}</p>
              )}
            </div>

            {/* Teléfono */}
            <div className="grid gap-2">
              <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                Teléfono de Contacto *
              </label>
              <KorePhoneInput
                value={watch("telefono") || ""}
                onChange={(val) => setValue("telefono", val, { shouldValidate: true })}
                placeholder="40001234"
              />
              {errors.telefono && (
                <p className="text-[10px] font-semibold text-destructive">{errors.telefono.message}</p>
              )}
            </div>

            {/* Correo */}
            <div className="grid gap-2 md:col-span-2">
              <label className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                Correo Electrónico (opcional)
              </label>
              <div className="relative">
                <Mail className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  {...register("correo")}
                  type="email"
                  placeholder="ejemplo@correo.com"
                  className={`flex h-11 w-full rounded-xl border bg-black/5 py-2 pr-4 pl-11 text-sm text-black outline-none transition-all focus:ring-2 focus:outline-none dark:bg-black/40 dark:text-white ${
                    errors.correo
                      ? "border-destructive focus:ring-destructive/50"
                      : "border-input focus:ring-red-600/50 dark:border-white/10"
                  }`}
                />
              </div>
              {errors.correo && (
                <p className="text-[10px] font-semibold text-destructive">{errors.correo.message}</p>
              )}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="mt-auto grid shrink-0 grid-cols-2 gap-2.5 border-t border-zinc-200 bg-zinc-50/50 px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:mt-0 sm:flex sm:items-center sm:justify-end sm:gap-3 sm:py-4 md:px-8 dark:border-zinc-800/80 dark:bg-zinc-950/30">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="w-full rounded-xl border border-border/40 px-4 py-3 text-xs font-black uppercase tracking-wider text-foreground transition-all hover:bg-muted/30 disabled:opacity-50 sm:w-auto sm:px-6 sm:text-sm"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary bg-transparent px-4 py-3 text-xs font-bold uppercase tracking-wider text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:px-7"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              REGISTRAR
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
