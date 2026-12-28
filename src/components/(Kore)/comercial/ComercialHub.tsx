"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, FileSpreadsheet, TrendingUp, Users } from "lucide-react";

import ClientesDashboard from "@/components/(Kore)/clientes/ClientesDashboard";
import { CotizacionesClient } from "@/components/(Kore)/cotizaciones/CotizacionesClient";
import { ModuleInboxButton } from "@/components/(Kore)/notifications/ModuleInboxButton";
import { PipelineClient } from "@/components/(Kore)/pipeline/PipelineClient";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type ComercialTab = "ventas" | "cotizaciones" | "clientes";

const COMERCIAL_TAB_STORAGE_KEY = "kore.comercial.tab";
const comercialTabListeners = new Set<() => void>();

function parseComercialTab(value: string | null): ComercialTab | null {
  if (value === "ventas" || value === "cotizaciones" || value === "clientes") {
    return value;
  }
  return null;
}

function subscribeComercialTab(callback: () => void): () => void {
  comercialTabListeners.add(callback);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === COMERCIAL_TAB_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    comercialTabListeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function getComercialTabSnapshot(): ComercialTab {
  try {
    return parseComercialTab(window.localStorage.getItem(COMERCIAL_TAB_STORAGE_KEY)) ?? "ventas";
  } catch {
    return "ventas";
  }
}

function getComercialTabServerSnapshot(): ComercialTab {
  return "ventas";
}

function persistComercialTab(next: ComercialTab): void {
  try {
    window.localStorage.setItem(COMERCIAL_TAB_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors (e.g. private browsing quota)
  }
  comercialTabListeners.forEach((listener) => listener());
}

function TabLoadingFallback() {
  return (
    <div className="space-y-3 rounded-2xl border border-border bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <Skeleton className="h-9 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
    </div>
  );
}

function ComercialHubInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const storedTab = useSyncExternalStore(
    subscribeComercialTab,
    getComercialTabSnapshot,
    getComercialTabServerSnapshot,
  );
  const urlTab = parseComercialTab(searchParams.get("tab"));
  const tab: ComercialTab = urlTab ?? storedTab;

  useEffect(() => {
    if (urlTab && urlTab !== storedTab) {
      persistComercialTab(urlTab);
    }
  }, [urlTab, storedTab]);

  const handleSelectTab = (next: ComercialTab) => {
    persistComercialTab(next);
    router.replace(`/kore/comercial?tab=${next}`, { scroll: false });
  };

  return (
    <div className="relative mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-4 px-2.5 pt-0 pb-8 sm:gap-5 sm:px-4 md:px-6 md:pt-2">
      {/* Encabezado */}
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-6">
        <div className="min-w-0 flex-1 space-y-1">
          <Link
            href="/kore"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </Link>
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
              Gestión <span className="text-primary">Comercial</span>
            </h1>
            <ModuleInboxButton
              module={tab === "cotizaciones" ? "quotes" : "clients"}
              className="lg:hidden"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Seguimiento de ventas, cotizaciones en PDF y directorio de clientes en un solo lugar.
          </p>
        </div>

        {/* En PC: switch pegado a la bandeja de mensajes */}
        <div className="flex items-center gap-2.5 lg:shrink-0">
          <div
            role="tablist"
            aria-label="Secciones de gestión comercial"
            className="flex w-full items-center gap-1 rounded-2xl border border-border/80 bg-white/80 p-1 shadow-sm backdrop-blur-sm sm:inline-flex sm:w-fit sm:gap-1.5 sm:p-1.5 dark:border-zinc-800 dark:bg-zinc-900/90"
          >
            {(
              [
                { id: "ventas" as const, label: "Ventas", Icon: TrendingUp },
                { id: "cotizaciones" as const, label: "Cotizaciones", Icon: FileSpreadsheet },
                { id: "clientes" as const, label: "Clientes", Icon: Users },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectTab(id)}
                  className={cn(
                    "relative inline-flex flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-bold normal-case transition-colors sm:flex-none sm:gap-2 sm:px-5 sm:text-xs",
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="comercial-tab-indicator"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-primary shadow-sm"
                      aria-hidden
                    />
                  ) : null}
                  <Icon className="relative z-10 size-3.5 shrink-0 sm:size-4" />
                  <span className="relative z-10 whitespace-nowrap">{label}</span>
                </button>
              );
            })}
          </div>

          <ModuleInboxButton
            module={tab === "cotizaciones" ? "quotes" : "clients"}
            className="hidden lg:inline-flex"
          />
        </div>
      </header>

      {/* Contenido activo */}
      <div role="tabpanel" className="min-w-0 flex-1">
        {tab === "ventas" ? (
          <PipelineClient embedded />
        ) : tab === "cotizaciones" ? (
          <CotizacionesClient embedded />
        ) : (
          <Suspense fallback={<TabLoadingFallback />}>
            <ClientesDashboard embedded />
          </Suspense>
        )}
      </div>
    </div>
  );
}

export function ComercialHub() {
  return (
    <Suspense fallback={<TabLoadingFallback />}>
      <ComercialHubInner />
    </Suspense>
  );
}
