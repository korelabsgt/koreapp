import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CalendarioPage() {
  return (
    <Suspense>
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6">
        <header className="space-y-1 px-2 md:px-1">
          <Link
            href="/kore"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </Link>
          <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
            Calendario
          </h1>
        </header>
        <div className="rounded-2xl border border-zinc-300 bg-white px-6 py-16 text-center text-sm text-muted-foreground dark:border-zinc-700 dark:bg-zinc-900">
          Módulo en construcción.
        </div>
      </div>
    </Suspense>
  );
}
