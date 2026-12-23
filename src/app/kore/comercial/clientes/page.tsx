import { Suspense } from "react";
import ClientesDashboard from "@/components/(Kore)/clientes/ClientesDashboard";

export const metadata = {
  title: "Clientes - Gestión Comercial - Kore",
};

export default function ComercialClientesPage() {
  return (
    <Suspense>
      <ClientesDashboard />
    </Suspense>
  );
}
