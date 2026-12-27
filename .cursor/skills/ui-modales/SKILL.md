---
name: ui-modales
description: Estándar visual y estructural para todos los modales y formularios flotantes en Kore — Dialog de dialog.tsx (y ModalShell alineado), borde superior curvo primary de 5px, MorphHoverIcon en todo el modal, pantalla completa bajo el header en teléfono y footer 50/50 fijo abajo.
---

# Modales (Estándar Kore)

Implementaciones alineadas:
- **Principal:** `@/components/ui/dialog.tsx` (`Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`).
- **Alternativa legacy:** `@/components/ui/general-modal.tsx` (`ModalShell`, ya alineado al mismo diseño).

## Estilo visual obligatorio

- **Contenedor:** `gap-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl shadow-black/50 dark:border-zinc-800 dark:bg-zinc-900`.
- **Borde superior curvo (heredado de `DialogContent`):** línea `border-t-[5px] border-t-primary` en `rounded-t-2xl` con máscara degradada que va de gruesa al centro a sutil en las esquinas:
  ```tsx
  <div
    aria-hidden
    className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 rounded-t-2xl border-t-[5px] border-t-primary [mask-image:linear-gradient(to_right,rgba(0,0,0,0.35),black_18%,black_82%,rgba(0,0,0,0.35))]"
  />
  ```
- **Encabezado compacto:** `border-b border-zinc-200 px-5 py-3.5 text-left dark:border-zinc-800`.
  - Ícono superior izquierdo dentro de `size-9 rounded-xl border border-primary/25 bg-primary/10 text-primary` usando `MorphHoverIcon` (`@/components/ui/morph-hover-icon`, librería `morphicons/react`) activado al pasar el cursor por **todo el modal** (`onMouseEnter`/`onMouseLeave` en `DialogContent`).
  - Título `text-base font-black uppercase tracking-tight text-foreground` + subtítulo breve `text-[11px] text-muted-foreground`.
- **Botón cerrar (`X`):** igual al botón `+` — **sin fondo en reposo**:
  ```tsx
  className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary/50 bg-transparent text-primary transition-colors hover:bg-primary/10"
  ```
  (Si se coloca dentro de `DialogHeader` en flex, pasar `showCloseButton={false}` en `DialogContent` para no duplicar la `X`.)

## Comportamiento responsive obligatorio

- **Teléfono (`< sm`):** pantalla completa **sin cubrir el encabezado** usando `--app-header-height`:
  - `fixed inset-x-0 top-[var(--app-header-height,0px)] bottom-0 rounded-t-2xl rounded-b-none` (heredado de `DialogOverlay` y `DialogContent`).
  - El `<form>` debe ser `flex min-h-0 flex-1 flex-col` y el cuerpo `flex-1 overflow-y-auto` para que solo scrollee el contenido.
- **Escritorio (`sm:`):** centrado en pantalla, `max-h-[90vh]`, `rounded-2xl`, ancho típico `sm:max-w-xl`.
- **Footer fijo abajo con botones 50/50 en móvil:**
  - En móvil: **Cancelar** y **Guardar** siempre en una sola línea `50/50` (`grid grid-cols-2 gap-2.5`), pegados al fondo con `mt-auto shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]`.
  - En escritorio: alineados a la derecha (`sm:mt-0 sm:flex sm:items-center sm:justify-end sm:gap-2 sm:py-3`).
  - Jerarquía: **Cancelar** neutro (`variant="outline"` en zinc) y **Guardar** sólido (`bg-primary text-primary-foreground`).

## Campos y selectores

- Etiquetas: `text-[10px] font-black uppercase tracking-wider text-muted-foreground`.
- Inputs / selectores: `h-10 rounded-xl border-zinc-300 bg-white text-sm dark:border-zinc-700/80 dark:bg-zinc-950/60`.
- Evitar truncar nombres largos: campos de persona/cliente/responsable deben ocupar una fila completa cuando sea necesario.
- Selectores de estado o responsable: usar `Popover` personalizado de fondo sólido opaco (`bg-white dark:bg-zinc-900`), combobox con búsqueda cuando la lista sea de usuarios/clientes, y `MorphHoverIcon` cuando corresponda.
- Nunca anidar `<form>` dentro de `<form>`: modales secundarios (p. ej. `CrearClienteModal`) deben usar su propio `<Dialog>` de Radix (para apilar focus trap correctamente) y `e.stopPropagation()` en su `onSubmit`.

## Plantilla base

```tsx
"use client";

import { useState } from "react";
import { Loader2, X as XIcon } from "lucide-react";
import { GitBranch, TrendingUp } from "lucide";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MorphHoverIcon } from "@/components/ui/morph-hover-icon";

export function EjemploModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [saving, setSaving] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setHovered(false);
      }}
    >
      <DialogContent
        showCloseButton={false}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="gap-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl shadow-black/50 dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-xl"
      >
        <DialogHeader className="border-b border-zinc-200 px-5 py-3.5 text-left dark:border-zinc-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                <MorphHoverIcon
                  from={GitBranch}
                  to={TrendingUp}
                  hovered={hovered}
                  size={18}
                  color="var(--primary)"
                  spring="snappy"
                />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-black uppercase tracking-tight text-foreground">
                  Título del modal
                </DialogTitle>
                <DialogDescription className="text-[11px] text-muted-foreground">
                  Descripción breve.
                </DialogDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Cerrar"
              title="Cerrar"
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary/50 bg-transparent text-primary transition-colors hover:bg-primary/10"
            >
              <XIcon className="size-4" />
            </button>
          </div>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setSaving(false);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
            {/* Campos */}
          </div>

          <DialogFooter className="mt-auto grid shrink-0 grid-cols-2 gap-2.5 border-t border-zinc-200 bg-zinc-50/70 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-950/40 sm:mt-0 sm:flex sm:items-center sm:justify-end sm:gap-2 sm:py-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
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
  );
}
```
