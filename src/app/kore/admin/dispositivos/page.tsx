import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Dispositivos } from "@/components/(base)/(auth)/devices/index";

export default function DispositivosPage() {
  return (
    <Suspense>
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6">
        <header className="space-y-1 px-2 md:px-1">
          <Link
            href="/kore/admin"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </Link>
          <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
            Dispositivos de <span className="text-primary">Acceso</span>
          </h1>
        </header>
        <Dispositivos />
      </div>
    </Suspense>
  );
}
