"use client";

import {
  ClipboardList,
  FileSpreadsheet,
  GitBranch,
  TrendingUp,
  UserRoundCheck,
  Users,
} from "lucide";
import {
  SubmodulesHub,
  type SubmoduleItem,
} from "@/components/(Kore)/layout/SubmodulesHub";

const COMERCIAL_SUBMODULES: ReadonlyArray<SubmoduleItem> = [
  {
    id: "pipeline",
    title: "Pipeline",
    badge: "Ventas y cierre",
    desc: "Oportunidades desde prospecto hasta propuesta enviada, negociación y cierre.",
    href: "/kore/comercial/pipeline",
    cta: "Entrar a Pipeline",
    icon: GitBranch,
    iconActive: TrendingUp,
  },
  {
    id: "cotizaciones",
    title: "Cotizaciones",
    badge: "Propuestas y PDF",
    desc: "Propuestas con ítems dinámicos, PDF descargable y conversión a proyecto en un clic.",
    href: "/kore/comercial/cotizaciones",
    cta: "Entrar a Cotizaciones",
    icon: FileSpreadsheet,
    iconActive: ClipboardList,
  },
  {
    id: "clientes",
    title: "Clientes",
    badge: "CRM comercial",
    desc: "Directorio comercial con razón social, NIT, contactos y proyectos asociados.",
    href: "/kore/comercial/clientes",
    cta: "Entrar a Clientes",
    icon: Users,
    iconActive: UserRoundCheck,
  },
];

export function ComercialHub() {
  return (
    <SubmodulesHub
      title="Módulo de Gestión Comercial"
      icon={GitBranch}
      iconActive={TrendingUp}
      items={COMERCIAL_SUBMODULES}
    />
  );
}
