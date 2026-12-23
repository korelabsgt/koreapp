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
  lista: "Lista de Proyectos",
  resumen: "Dashboard",
  nuevo: "Nuevo",
  editar: "Editar",
  ver: "Ver",
  qr: "QR",
  clientes: "Clientes",
  comercial: "Comercial",
  calendario: "Calendario",
  pipeline: "Pipeline",
  cotizaciones: "Cotizaciones",
  cobros: "Cobros y Flujo",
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

interface BreadcrumbItem {
  segment: string;
  label: string;
  href: string;
}

function useBreadcrumbBackHref(pathname: string): string {
  const cleanPathname = pathname.replace(/\/$/, "");
  const rawSegments = cleanPathname.split("/").filter((item) => item !== "");

  if (rawSegments.includes("qr")) {
    const detalleIdx = rawSegments.indexOf("ver");
    const id =
      detalleIdx >= 0 && detalleIdx + 1 < rawSegments.length
        ? rawSegments[detalleIdx + 1]
        : "";
    return id ? `/kore/proyectos/ver/${id}` : "/kore/proyectos/lista";
  }
  if (rawSegments.includes("editar")) {
    if (rawSegments.includes("clientes")) {
      return "/kore/comercial/clientes";
    }
    const detalleIdx = rawSegments.indexOf("ver");
    const id =
      detalleIdx >= 0 && detalleIdx + 1 < rawSegments.length
        ? rawSegments[detalleIdx + 1]
        : "";
    return id ? `/kore/proyectos/ver/${id}` : "/kore/proyectos/lista";
  }
  if (rawSegments.includes("ver")) {
    if (rawSegments.includes("clientes")) {
      return "/kore/comercial/clientes";
    }
    return "/kore/proyectos/lista";
  }
  if (cleanPathname === "/kore/clientes/nuevo") {
    return "/kore/comercial/clientes";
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

function getVisibleSegments(pathname: string): BreadcrumbItem[] {
  const cleanPathname = pathname.replace(/\/$/, "");
  const rawSegments = cleanPathname.split("/").filter((item) => item !== "");

  // Normalize /kore/clientes/* detail routes under Comercial > Clientes
  if (rawSegments[0] === "kore" && rawSegments[1] === "clientes") {
    const items: BreadcrumbItem[] = [
      { segment: "kore", label: "Kore", href: "/kore" },
      { segment: "comercial", label: "Comercial", href: "/kore/comercial" },
      { segment: "clientes", label: "Clientes", href: "/kore/comercial/clientes" },
    ];
    for (let i = 2; i < rawSegments.length; i++) {
      const seg = rawSegments[i];
      const label = getSegmentLabel(seg, i, rawSegments);
      if (!label) continue;
      items.push({
        segment: seg,
        label,
        href: "/" + rawSegments.slice(0, i + 1).join("/"),
      });
    }
    return items;
  }

  return rawSegments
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
    .filter((item): item is BreadcrumbItem => item !== null);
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
        size={18}
        strokeWidth={2}
        spring="snappy"
        className={`transition-transform ${engaged ? "-translate-x-0.5" : "group-hover:-translate-x-0.5"}`}
      />
    </Link>
  );
}

export function BreadcrumbNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const cleanPathname = pathname.replace(/\/$/, "");
  const isRoot = cleanPathname === "/kore" || cleanPathname === "";
  const visibleSegments = getVisibleSegments(pathname);

  if (visibleSegments.length === 0) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground md:gap-2 md:text-sm ${className ?? ""}`}
    >
      {!isRoot ? <BreadcrumbBackButton /> : null}
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar">
        {visibleSegments.map((item, index) => {
          const isLast = index === visibleSegments.length - 1;

          return (
            <div
              key={`${item.href}-${index}`}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap"
            >
              {index > 0 ? (
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/45 md:size-4" />
              ) : null}
              <Link
                href={item.href}
                className={`transition-colors hover:text-foreground ${
                  isLast
                    ? "pointer-events-none font-bold text-primary underline underline-offset-4"
                    : "text-muted-foreground"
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
