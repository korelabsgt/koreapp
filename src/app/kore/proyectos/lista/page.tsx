import { Suspense } from "react";
import DashboardProyectos from "@/components/(Kore)/proyectos/DashboardProyectos/DashboardProyectos";

export const metadata = {
  title: "Proyectos - Kore",
};

export default function ProyectosListaPage() {
  return (
    <Suspense>
      <DashboardProyectos />
    </Suspense>
  );
}
