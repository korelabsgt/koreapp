"use client";

import {
  Banknote,
  ChartBar,
  ClipboardList,
  Receipt,
} from "lucide";
import {
  SubmodulesHub,
  type SubmoduleItem,
} from "@/components/(Kore)/layout/SubmodulesHub";

const FINANZAS_SUBMODULES: ReadonlyArray<SubmoduleItem> = [
  {
    id: "cobros",
    title: "Cobros y Flujo",
    badge: "Cuentas por cobrar",
    desc: "Plan de pagos, vencimientos, comprobantes y flujo de caja en tiempo real.",
    href: "/kore/finanzas/cobros",
    cta: "Entrar a Cobros",
    icon: Banknote,
    iconActive: ChartBar,
  },
  {
    id: "gastos",
    title: "Gastos",
    badge: "Egresos y facturas",
    desc: "Facturas, categorías, control deducible y rentabilidad por proyecto.",
    href: "/kore/finanzas/gastos",
    cta: "Entrar a Gastos",
    icon: Receipt,
    iconActive: ClipboardList,
  },
];

export function FinanzasHub() {
  return (
    <SubmodulesHub
      title="Módulo de Cobros y Finanzas"
      icon={Banknote}
      iconActive={ChartBar}
      items={FINANZAS_SUBMODULES}
    />
  );
}
