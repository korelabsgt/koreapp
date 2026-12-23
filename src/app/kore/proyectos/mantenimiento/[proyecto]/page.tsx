import { Suspense } from "react";
import PagoMantenimientoView from "@/components/(Kore)/proyectos/MantenimientoProyectos/PagoMantenimientoView";

export const metadata = {
  title: "Pago de Mantenimiento | KOREapp",
  description:
    "Registra y consulta los pagos mensuales de mantenimiento del proyecto.",
};

export default function ProyectoMantenimientoPagoPage() {
  return (
    <Suspense>
      <PagoMantenimientoView />
    </Suspense>
  );
}
