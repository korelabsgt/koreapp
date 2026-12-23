import { Suspense } from "react";
import ClienteDetalleView from "@/components/(Kore)/clientes/ClienteDetalleView";

export const metadata = {
  title: "Detalles del Cliente | KOREapp",
  description: "Consulta la información y los proyectos asociados al cliente.",
};

export default function ClienteDetallePage() {
  return (
    <Suspense>
      <ClienteDetalleView />
    </Suspense>
  );
}
