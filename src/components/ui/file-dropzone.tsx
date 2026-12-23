"use client";

import { useRef, useState } from "react";
import { FileText, Image as ImageIcon, UploadCloud, X } from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";
const DEFAULT_MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface FileDropzoneProps {
  value: File | null;
  onChange: (file: File | null) => void;
  accept?: string;
  maxBytes?: number;
  label?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
  onError?: (message: string) => void;
}

export function FileDropzone({
  value,
  onChange,
  accept = DEFAULT_ACCEPT,
  maxBytes = DEFAULT_MAX_BYTES,
  label = "Arrastra un archivo aquí o haz clic para seleccionarlo",
  hint = "PNG, JPG, WEBP o PDF (máx. 15 MB)",
  disabled = false,
  className,
  onError,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const validateAndSelect = (file: File | null) => {
    setLocalError(null);
    if (!file) {
      onChange(null);
      return;
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      const msg = "Formato no permitido. Usa PNG, JPG, WEBP o PDF.";
      setLocalError(msg);
      onError?.(msg);
      return;
    }
    if (file.size > maxBytes) {
      const msg = `El archivo supera el límite de ${formatFileSize(maxBytes)}.`;
      setLocalError(msg);
      onError?.(msg);
      return;
    }
    onChange(file);
  };

  return (
    <div className={cn("w-full space-y-2", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          validateAndSelect(picked);
          e.target.value = "";
        }}
      />

      {!value ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (disabled) return;
            const dropped = e.dataTransfer.files?.[0] ?? null;
            validateAndSelect(dropped);
          }}
          className={cn(
            "flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-6 text-center transition-colors",
            dragging
              ? "border-primary bg-primary/10"
              : "border-zinc-300 bg-zinc-50/60 hover:border-primary/60 hover:bg-primary/5 dark:border-zinc-700 dark:bg-zinc-950/50",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          <div className="flex size-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <UploadCloud className="size-5" />
          </div>
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-foreground">{label}</p>
            <p className="text-[11px] text-muted-foreground">{hint}</p>
          </div>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-zinc-50/80 px-3.5 py-2.5 dark:border-zinc-700 dark:bg-zinc-950/60">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
              {value.type === "application/pdf" ? (
                <FileText className="size-4" />
              ) : (
                <ImageIcon className="size-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground">
                {value.name}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {formatFileSize(value.size)}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => validateAndSelect(null)}
            className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label="Quitar archivo"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {localError ? (
        <p className="text-[11px] font-medium text-destructive">{localError}</p>
      ) : null}
    </div>
  );
}
