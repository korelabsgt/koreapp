"use client";

import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Search, X } from "lucide-react";
import { CrearClienteModal } from "@/components/(Kore)/clientes/forms/CrearClienteModal";
import { Input } from "@/components/ui/input";

export interface ClienteSearchOption {
  id: string;
  nombre: string;
  nit?: string | null;
}

const MIN_CLIENT_QUERY = 3;

export function ClienteSearchInput({
  value,
  onChange,
  clientes,
  placeholder = "Nombre o NIT (mín. 3 letras)...",
}: {
  value: string;
  onChange: (clienteId: string) => void;
  clientes: ClienteSearchOption[];
  placeholder?: string;
}) {
  const queryClient = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [creatingClient, setCreatingClient] = useState(false);
  const [recentCreated, setRecentCreated] = useState<ClienteSearchOption | null>(
    null,
  );

  const selectedClient = useMemo(() => {
    if (!value) return null;
    return (
      clientes.find((c) => c.id === value) ??
      (recentCreated?.id === value ? recentCreated : null)
    );
  }, [value, clientes, recentCreated]);

  const trimmedQuery = query.trim();
  const charsMissing =
    trimmedQuery.length > 0 && trimmedQuery.length < MIN_CLIENT_QUERY
      ? MIN_CLIENT_QUERY - trimmedQuery.length
      : 0;

  const filtered = useMemo(() => {
    if (trimmedQuery.length < MIN_CLIENT_QUERY) return [];
    const q = trimmedQuery.toLowerCase();
    return clientes
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          (c.nit ?? "").toLowerCase().includes(q),
      )
      .slice(0, 12);
  }, [clientes, trimmedQuery]);

  const handleClear = () => {
    onChange("");
    setQuery("");
    setShowSuggestions(false);
  };

  return (
    <>
      <div className="relative space-y-1" ref={containerRef}>
        <div className="flex items-center gap-2">
          {selectedClient ? (
            <div className="flex h-9 flex-1 items-center justify-between gap-2 rounded-lg border border-primary/35 bg-primary/5 px-3 text-sm">
              <span className="min-w-0 truncate font-semibold text-foreground">
                {selectedClient.nombre}
              </span>
              <button
                type="button"
                onClick={handleClear}
                aria-label="Quitar cliente seleccionado"
                title="Cambiar o quitar cliente"
                className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-primary/15 hover:text-primary"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : (
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                autoComplete="off"
                placeholder={placeholder}
                value={query}
                onFocus={() => {
                  if (query.trim().length >= MIN_CLIENT_QUERY) {
                    setShowSuggestions(true);
                  }
                }}
                onBlur={() => {
                  setTimeout(() => setShowSuggestions(false), 180);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  setShowSuggestions(val.trim().length >= MIN_CLIENT_QUERY);
                }}
                className="h-9 pl-8 text-xs"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setCreatingClient(true)}
            title="Crear nuevo cliente"
            aria-label="Crear nuevo cliente"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary bg-transparent text-primary transition-colors hover:bg-primary/10"
          >
            <Plus className="size-4" />
          </button>
        </div>

        {!selectedClient && charsMissing > 0 ? (
          <p className="text-[11px] text-muted-foreground">
            Escribe {charsMissing} letra{charsMissing === 1 ? "" : "s"} más para
            buscar.
          </p>
        ) : null}

        {!selectedClient &&
        showSuggestions &&
        trimmedQuery.length >= MIN_CLIENT_QUERY ? (
          <ul className="absolute left-0 right-0 top-full z-[200] mt-1 max-h-48 overflow-y-auto rounded-xl border border-border bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
            {filtered.length > 0 ? (
              filtered.map((c) => (
                <li
                  key={c.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange(c.id);
                    setQuery(c.nombre);
                    setShowSuggestions(false);
                  }}
                  className="cursor-pointer border-b border-border/40 px-3 py-2 text-left transition-colors last:border-0 hover:bg-primary/5"
                >
                  <p className="text-xs font-bold text-foreground">{c.nombre}</p>
                  {c.nit ? (
                    <p className="font-mono text-[10px] text-muted-foreground">
                      NIT: {c.nit}
                    </p>
                  ) : null}
                </li>
              ))
            ) : (
              <li className="px-4 py-3 text-center text-xs text-muted-foreground">
                <p>No se encontraron clientes.</p>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setShowSuggestions(false);
                    setCreatingClient(true);
                  }}
                  className="mt-1.5 inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 font-bold text-primary hover:bg-primary/10"
                >
                  <Plus className="size-3.5" />
                  Crear cliente
                </button>
              </li>
            )}
          </ul>
        ) : null}
      </div>

      {creatingClient ? (
        <CrearClienteModal
          isOpen={creatingClient}
          onClose={() => setCreatingClient(false)}
          initialName={trimmedQuery}
          onSuccess={(newCliente) => {
            if (!newCliente.id) return;
            const createdName = newCliente.nombre || "";
            setRecentCreated({
              id: newCliente.id,
              nombre: createdName,
              nit: newCliente.nit,
            });
            onChange(newCliente.id);
            setQuery(createdName);
            void queryClient.invalidateQueries({
              queryKey: ["bms-pipeline-catalogs"],
            });
          }}
        />
      ) : null}
    </>
  );
}
