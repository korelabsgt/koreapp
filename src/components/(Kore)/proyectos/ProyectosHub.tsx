"use client";

import {
  Calendar,
  CalendarDays,
  ClipboardList,
  FolderKanban,
  Settings,
  Wrench,
} from "lucide";
import {
  SubmodulesHub,
  type SubmoduleItem,
} from "@/components/(Kore)/layout/SubmodulesHub";

const PROYECTOS_SUBMODULES: ReadonlyArray<SubmoduleItem> = [
  {
    id: "lista",
    title: "Proyectos",
    badge: "Operación y entregables",
    desc: "Fichas, hitos con avance automático, adjuntos y seguimiento de entrega.",
    href: "/kore/proyectos/lista",
    cta: "Entrar a Proyectos",
    icon: FolderKanban,
    iconActive: ClipboardList,
  },
  {
    id: "mantenimiento",
    title: "Mantenimiento",
    badge: "Cobros mensuales",
    desc: "Gestión de proyectos activos con cobro recurrente de mantenimiento.",
    href: "/kore/proyectos/mantenimiento",
    cta: "Entrar a Mantenimiento",
    icon: Wrench,
    iconActive: Settings,
  },
  {
    id: "calendario",
    title: "Calendario",
    badge: "Agenda y fechas",
    desc: "Agenda, fechas clave y seguimiento de actividades del equipo.",
    href: "/kore/proyectos/calendario",
    cta: "Entrar a Calendario",
    icon: Calendar,
    iconActive: CalendarDays,
  },
];

export function ProyectosHub() {
  return (
    <SubmodulesHub
      title="Módulo de Gestión de Proyectos"
      icon={FolderKanban}
      iconActive={ClipboardList}
      items={PROYECTOS_SUBMODULES}
    />
  );
}
