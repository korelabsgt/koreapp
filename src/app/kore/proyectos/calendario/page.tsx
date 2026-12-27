import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";
import { koreTableAccentBarClass, koreTableCardShellClass } from "@/components/ui/kore-table";

export const metadata = {
  title: "Calendario - Proyectos - Kore",
};

export default function ProyectosCalendarioPage() {
  return (
    <div className="relative mx-auto flex w-full max-w-[1680px] flex-col gap-3 px-0 pt-3 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6">
      <header className="space-y-1 px-3 md:px-0">
        <Link
          href="/kore/proyectos"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          Volver
        </Link>
        <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
          Agenda y <span className="text-primary">Calendario</span>
        </h1>
      </header>
      <div className={koreTableCardShellClass}>
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="flex flex-col items-center justify-center gap-3 px-6 py-20 text-center">
          <div className="rounded-2xl border border-primary/20 bg-primary/10 p-4 text-primary">
            <CalendarDays className="size-8" />
          </div>
          <p className="text-sm font-black uppercase tracking-wider text-foreground">
            Agenda y Calendario
          </p>
          <p className="max-w-sm text-xs text-muted-foreground">
            Módulo en construcción. Aquí podrás consultar hitos, fechas clave y entregas del equipo.
          </p>
        </div>
      </div>
    </div>
  );
}
