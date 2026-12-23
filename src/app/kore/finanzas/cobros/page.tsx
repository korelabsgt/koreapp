import { Suspense } from "react";
import { FinanzasDashboard } from "@/components/(Kore)/finanzas/FinanzasDashboard";

export const metadata = {
  title: "Cobros y Flujo - Finanzas - Kore",
};

export default function FinanzasCobrosPage() {
  return (
    <Suspense>
      <FinanzasDashboard />
    </Suspense>
  );
}
