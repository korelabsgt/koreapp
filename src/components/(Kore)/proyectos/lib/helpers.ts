import {
  ESTADOS_PROYECTO,
  normalizeEstadoProyecto,
  type EstadoProyecto,
  type Proyecto,
} from "@/components/(Kore)/proyectos/lib/zod";
import { cn } from "@/lib/utils";

export { ESTADOS_PROYECTO, normalizeEstadoProyecto };
export type { EstadoProyecto };

export const ESTADO_PROYECTO_CHART_COLOR: Record<EstadoProyecto, string> = {
  "En curso": "#f59e0b",
  "En revisión": "#0ea5e9",
  "En pausa": "#B7494E",
  Finalizado: "#22c55e",
};

export function getEstadoProyectoBadgeClass(estado: string): string {
  const normalized = normalizeEstadoProyecto(estado);
  if (normalized === "En curso") {
    return "bg-amber-500/10 text-amber-600 border-amber-500/25 dark:text-amber-400";
  }
  if (normalized === "En revisión") {
    return "bg-sky-500/10 text-sky-600 border-sky-500/25 dark:text-sky-400";
  }
  if (normalized === "Finalizado") {
    return "bg-emerald-500/10 text-emerald-600 border-emerald-500/25 dark:text-emerald-400";
  }
  return "bg-primary/10 text-primary border-primary/25";
}

const ESTADO_MENU_ITEM_BASE =
  "!cursor-pointer gap-2 rounded-lg px-2 py-2 text-xs font-bold text-foreground [&_svg]:!text-current data-[disabled]:!cursor-not-allowed data-[disabled]:!opacity-50";

export function getEstadoProyectoMenuItemClass(
  estado: string,
  options?: { isCurrent?: boolean },
): string {
  const normalized = normalizeEstadoProyecto(estado);
  const isCurrent = options?.isCurrent ?? false;

  if (normalized === "En curso") {
    return cn(
      ESTADO_MENU_ITEM_BASE,
      "hover:!bg-amber-500/10 hover:!text-amber-600 focus:!bg-amber-500/10 focus:!text-amber-600 data-[highlighted]:!bg-amber-500/10 data-[highlighted]:!text-amber-600 dark:hover:!text-amber-400 dark:focus:!text-amber-400 dark:data-[highlighted]:!text-amber-400",
      isCurrent && "text-amber-600 dark:text-amber-400",
    );
  }

  if (normalized === "En revisión") {
    return cn(
      ESTADO_MENU_ITEM_BASE,
      "hover:!bg-sky-500/10 hover:!text-sky-600 focus:!bg-sky-500/10 focus:!text-sky-600 data-[highlighted]:!bg-sky-500/10 data-[highlighted]:!text-sky-600 dark:hover:!text-sky-400 dark:focus:!text-sky-400 dark:data-[highlighted]:!text-sky-400",
      isCurrent && "text-sky-600 dark:text-sky-400",
    );
  }

  if (normalized === "Finalizado") {
    return cn(
      ESTADO_MENU_ITEM_BASE,
      "hover:!bg-emerald-500/10 hover:!text-emerald-600 focus:!bg-emerald-500/10 focus:!text-emerald-600 data-[highlighted]:!bg-emerald-500/10 data-[highlighted]:!text-emerald-600 dark:hover:!text-emerald-400 dark:focus:!text-emerald-400 dark:data-[highlighted]:!text-emerald-400",
      isCurrent && "text-emerald-600 dark:text-emerald-400",
    );
  }

  return cn(
    ESTADO_MENU_ITEM_BASE,
    "hover:!bg-primary/10 hover:!text-primary focus:!bg-primary/10 focus:!text-primary data-[highlighted]:!bg-primary/10 data-[highlighted]:!text-primary",
    isCurrent && "text-primary",
  );
}

export function getProyectoCode(id: string): string {
  if (!id) return "";
  const clean = id.replace(/-/g, "").slice(0, 6).toUpperCase();
  return `${clean.slice(0, 3)}-${clean.slice(3, 6)}`;
}

export function slugifyProyectoNombre(nombre: string): string {
  return (
    nombre
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "proyecto"
  );
}

export function getProyectoPathSegment(proyecto: Pick<Proyecto, "id" | "nombre">): string {
  return slugifyProyectoNombre(proyecto.nombre);
}

export function getProyectoVerPath(proyecto: Pick<Proyecto, "id" | "nombre">): string {
  return `/kore/proyectos/ver/${getProyectoPathSegment(proyecto)}`;
}

export function getProyectoEditarPath(proyecto: Pick<Proyecto, "id" | "nombre">): string {
  return `${getProyectoVerPath(proyecto)}/editar`;
}

export function getProyectoQrPath(proyecto: Pick<Proyecto, "id" | "nombre">): string {
  return `${getProyectoVerPath(proyecto)}/qr`;
}

export function getProyectoMantenimientoPath(
  proyecto: Pick<Proyecto, "id" | "nombre">,
): string {
  return `/kore/proyectos/mantenimiento/${getProyectoPathSegment(proyecto)}`;
}

export function formatProyectoSegmentLabel(segment: string): string {
  const parts = segment.split("-");
  const last = parts[parts.length - 1];
  if (parts.length > 1 && last.length === 6 && /\d/.test(last) && /^[a-f0-9]+$/.test(last)) {
    parts.pop();
  }
  return parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

export function matchProyectoFromPathSegment(
  proyectos: Proyecto[],
  segment: string,
  preferredId?: string | null,
): Proyecto | undefined {
  const byId = proyectos.find((p) => p.id === segment);
  if (byId) return byId;

  const normalizedSegment = segment.toUpperCase();
  const byCode = proyectos.find((p) => getProyectoCode(p.id) === normalizedSegment);
  if (byCode) return byCode;

  const slugMatches = proyectos.filter((p) => getProyectoPathSegment(p) === segment);
  if (slugMatches.length === 1) return slugMatches[0];
  if (slugMatches.length > 1) {
    return (
      (preferredId ? slugMatches.find((p) => p.id === preferredId) : undefined) ??
      slugMatches[0]
    );
  }

  // Compatibilidad con URLs anteriores que incluían sufijo del UUID (nombre-c609c9)
  const byLegacySegment = proyectos.find((p) => {
    const codeSuffix = p.id.replace(/-/g, "").slice(0, 6).toLowerCase();
    return `${getProyectoPathSegment(p)}-${codeSuffix}` === segment;
  });
  if (byLegacySegment) return byLegacySegment;

  const codeSuffix = segment.split("-").pop()?.toLowerCase();
  if (codeSuffix && codeSuffix.length === 6 && /^[a-f0-9]+$/.test(codeSuffix)) {
    return proyectos.find(
      (p) => p.id.replace(/-/g, "").slice(0, 6).toLowerCase() === codeSuffix,
    );
  }

  return undefined;
}
