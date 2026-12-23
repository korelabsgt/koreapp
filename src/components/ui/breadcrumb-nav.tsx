"use client";

import { formatProyectoSegmentLabel } from "@/components/(Kore)/proyectos/lib/helpers";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ChevronLeft } from "lucide";
import { ChevronRight } from "lucide-react";
import { MorphIcon } from "morphicons/react";

const SEGMENT_LABELS: Record<string, string> = {
  kore: "Kore",
  proyectos: "Proyectos",
  proyecto: "Proyectos",
  resumen: "Dashboard",
  nuevo: "Nuevo",
  editar: "Editar",
  ver: "Ver",
  qr: "QR",
  clientes: "Clientes",
  pipeline: "Pipeline",
  cotizaciones: "Cotizaciones",
  gastos: "Gastos",
  inbox: "Bandeja de Entrada",
  settings: "Configuración",
  users: "Usuarios",
  notifications: "Notificaciones",
  organizations: "Organizaciones",
  mantenimiento: "Mantenimiento",
  admin: "Administración",
  configuraciones: "Configuraciones",
  dispositivos: "Dispositivos de Acceso",
  usuarios: "Gestión de Usuarios",
  finanzas: "Cobros y Finanzas",
};

function useBreadcrumbBackHref(pathname: string): string {
  const cleanPathname = pathname.replace(/\/$/, "");
  const isClientes = cleanPathname === "/kore/clientes";
  const rawSegments = pathname.split("/").filter((item) => item !== "");

  if (rawSegments.includes("qr")) {
    const detalleIdx = rawSegments.indexOf("ver");
    const id =
      detalleIdx >= 0 && detalleIdx + 1 < rawSegments.length
        ? rawSegments[detalleIdx + 1]
        : "";
    return id ? `/kore/proyectos/ver/${id}` : "/kore/proyectos";
  }
  if (rawSegments.includes("editar")) {
    const detalleIdx = rawSegments.indexOf("ver");
    const id =
      detalleIdx >= 0 && detalleIdx + 1 < rawSegments.length
        ? rawSegments[detalleIdx + 1]
        : "";
    return id ? `/kore/proyectos/ver/${id}` : "/kore/proyectos";
  }
  if (rawSegments.includes("ver")) {
    if (rawSegments.includes("clientes")) {
      return "/kore/clientes";
    }
    return "/kore/proyectos";
  }
  if (isClientes) {
    return "/kore";
  }
  if (rawSegments.length > 1) {
    return `/${rawSegments.slice(0, -1).join("/")}`;
  }
  return "/kore";
}

function getSegmentLabel(segment: string, index: number, rawSegments: string[]): string | null {
  if (segment === "kore" && index === 0) return "Kore";
  if (segment === "ver") {
    const next = rawSegments[index + 1];
    if (next && next !== "editar" && next !== "qr" && !SEGMENT_LABELS[next]) {
      return null;
    }
  }
  if (SEGMENT_LABELS[segment]) return SEGMENT_LABELS[segment];
  if (
    (rawSegments[index - 1] === "ver" || rawSegments[index - 1] === "mantenimiento") &&
    segment !== "editar" &&
    segment !== "qr"
  ) {
    return formatProyectoSegmentLabel(segment);
  }
  return null;
}

function getVisibleSegments(pathname: string) {
  const cleanPathname = pathname.replace(/\/$/, "");
  const isClientes = cleanPathname === "/kore/clientes";
  const rawSegments = pathname.split("/").filter((item) => item !== "");

  const segments = isClientes
    ? [
        { segment: "kore", label: "Kore", href: "/kore" },
        { segment: "clientes", label: "Clientes", href: "/kore/clientes" },
      ]
    : rawSegments
        .map((segment, index) => {
          const label = getSegmentLabel(segment, index, rawSegments);
          if (!label) return null;

          const parts = rawSegments.slice(0, index + 1);
          let nextIdx = index + 1;
          while (
            nextIdx < rawSegments.length &&
            !SEGMENT_LABELS[rawSegments[nextIdx]] &&
            getSegmentLabel(rawSegments[nextIdx], nextIdx, rawSegments) === null
          ) {
            parts.push(rawSegments[nextIdx]);
            nextIdx++;
          }
          const href = "/" + parts.join("/");

          return { segment, label, href };
        })
        .filter(
          (item): item is { segment: string; label: string; href: string } =>
            item !== null,
        );

  return segments;
}

export function BreadcrumbBackButton({ engaged = false }: { engaged?: boolean }) {
  const pathname = usePathname();
  const backHref = useBreadcrumbBackHref(pathname);

  return (
    <Link
      href={backHref}
      className="group flex shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
      title="Atrás"
    >
      <MorphIcon
        icon={engaged ? ChevronLeft : ArrowLeft}
        size={24}
        strokeWidth={2}
        spring="snappy"
        className={`transition-transform ${engaged ? "-translate-x-1" : "group-hover:-translate-x-1"}`}
      />
    </Link>
  );
}

export function BreadcrumbNav({ className }: { className?: string }) {
  const pathname = usePathname();

  if (pathname === "/kore") return null;

  const visibleSegments = getVisibleSegments(pathname);

  if (visibleSegments.length === 0) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-2 text-[9px] md:text-sm font-medium text-muted-foreground overflow-hidden pt-1 ${className ?? ""}`}
    >
      <div className="flex items-center gap-1 overflow-hidden mask-gradient">
        {visibleSegments.map((item, index) => {
          const isLast = index === visibleSegments.length - 1;

          return (
            <div
              key={item.href}
              className="flex items-center gap-1 shrink-0 whitespace-nowrap"
            >
              {index > 0 ? (
                <ChevronRight className="size-4 md:size-5 text-muted-foreground/40 shrink-0" />
              ) : null}
              <Link
                href={item.href}
                className={`capitalize hover:text-foreground transition-colors truncate ${
                  isLast
                    ? "text-foreground underline underline-offset-4 pointer-events-none text-[10px] md:text-base"
                    : ""
                }`}
              >
                {item.label}
              </Link>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
