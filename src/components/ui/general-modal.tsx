"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "6xl" | "7xl";
  fullScreen?: boolean;
}

const MAX_WIDTHS = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-lg",
  xl: "sm:max-w-xl",
  "2xl": "sm:max-w-2xl",
  "3xl": "sm:max-w-3xl",
  "4xl": "sm:max-w-4xl",
  "5xl": "sm:max-w-5xl",
  "6xl": "sm:max-w-6xl",
  "7xl": "sm:max-w-7xl",
};

// ─────────────────────────────────────────────────────────────────────────────
// MODAL SHELL (Core)
// ─────────────────────────────────────────────────────────────────────────────

export function ModalShell({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = "md",
  fullScreen = false,
}: ModalShellProps) {
  const [mounted] = useState(() => typeof window !== "undefined");

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-x-0 top-[var(--app-header-visible-height,0px)] bottom-0 z-[200] flex flex-col sm:inset-0 sm:items-center sm:justify-center">
          {/* Overlay (Desktop: blur, Mobile: solid) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-zinc-100 transition-colors sm:bg-zinc-700/20 sm:backdrop-blur-sm dark:bg-zinc-900"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              "relative flex h-full w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl shadow-black/50 dark:bg-zinc-900",
              !fullScreen &&
                "sm:h-auto sm:max-h-[90vh] sm:rounded-2xl sm:border sm:border-zinc-200 dark:sm:border-zinc-800",
              fullScreen && "sm:h-screen sm:w-screen sm:max-w-none sm:max-h-screen sm:rounded-none",
              !fullScreen && MAX_WIDTHS[maxWidth],
            )}
          >
            {!fullScreen ? (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 rounded-t-2xl border-t-[5px] border-t-primary [mask-image:linear-gradient(to_right,rgba(0,0,0,0.35),black_18%,black_82%,rgba(0,0,0,0.35))]"
              />
            ) : null}

            {/* Content Area */}
            <div className="relative flex flex-1 flex-col overflow-hidden bg-white dark:bg-zinc-900">
              
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 pt-safe dark:border-zinc-800">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-black text-foreground sm:text-lg">{title}</h2>
                  {subtitle && (
                    <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary/50 bg-transparent text-primary transition-colors hover:bg-primary/10"
                  aria-label="Cerrar modal"
                >
                  <X size={16} strokeWidth={2.25} />
                </button>
              </div>

              {/* Body */}
              <div className="custom-scrollbar flex-1 overflow-y-auto bg-white px-5 py-3 dark:bg-zinc-900">
                {children}
              </div>

              {/* Footer */}
              {footer}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// FORM ELEMENTS
// ─────────────────────────────────────────────────────────────────────────────

export const ModalLabel = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label
    ref={ref}
    className={cn(
      "block text-[11px] font-black uppercase tracking-widest text-foreground mb-1.5",
      className
    )}
    {...props}
  />
));
ModalLabel.displayName = "ModalLabel";

export const ModalInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    placeholder="" // Rule: No placeholders
    className={cn(
      "flex h-11 w-full rounded-xl border-2 border-celeste-kore bg-transparent px-4 py-2 text-sm text-foreground shadow-sm transition-all outline-none",
      "focus-visible:ring-4 focus-visible:ring-celeste-kore/20",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
ModalInput.displayName = "ModalInput";

export const ModalTextarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    placeholder="" // Rule: No placeholders
    className={cn(
      "flex min-h-[80px] w-full rounded-xl border-2 border-celeste-kore bg-transparent px-4 py-3 text-sm text-foreground shadow-sm transition-all outline-none resize-y",
      "focus-visible:ring-4 focus-visible:ring-celeste-kore/20",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
ModalTextarea.displayName = "ModalTextarea";

export const ModalSelect = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-11 w-full rounded-xl border-2 border-celeste-kore bg-transparent px-4 py-2 text-sm text-foreground shadow-sm transition-all outline-none appearance-none cursor-pointer",
      "focus-visible:ring-4 focus-visible:ring-celeste-kore/20",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
ModalSelect.displayName = "ModalSelect";

// ─────────────────────────────────────────────────────────────────────────────
// FOOTER & ACTIONS
// ─────────────────────────────────────────────────────────────────────────────

export function ModalFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-center px-5 py-3 pb-safe", className)}>
      {children}
    </div>
  );
}

export const ModalSubmit = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { isLoading?: boolean; text?: string }
>(({ className, isLoading, text = "Guardar", disabled, ...props }, ref) => (
  <button
    ref={ref}
    type="submit"
    disabled={disabled || isLoading}
    className={cn(
      "inline-flex h-11 items-center justify-center rounded-xl border border-primary bg-transparent px-8 py-2 text-xs font-bold uppercase tracking-wider text-primary shadow-none transition-colors outline-none cursor-pointer",
      "hover:bg-primary/10 active:scale-[0.98]",
      "focus-visible:ring-2 focus-visible:ring-primary/30",
      "disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
      className
    )}
    {...props}
  >
    {isLoading ? (
      <svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
    ) : null}
    {text}
  </button>
));
ModalSubmit.displayName = "ModalSubmit";

// ─────────────────────────────────────────────────────────────────────────────
// DESTRUCTIVE CONFIRMATION
// ─────────────────────────────────────────────────────────────────────────────

interface ModalConfirmDeleteProps {
  onConfirm: () => void;
  onCancel: () => void;
  title?: string;
  description?: string;
  isDeleting?: boolean;
  confirmText?: string;
  loadingText?: string;
}

export function ModalConfirmDelete({
  onConfirm,
  onCancel,
  title = "¿Estás seguro?",
  description = "Esta acción no se puede deshacer.",
  isDeleting = false,
  confirmText = "Sí, eliminar",
  loadingText = "Eliminando...",
}: ModalConfirmDeleteProps) {
  return (
    <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 my-4 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-full bg-destructive/10 p-2 text-destructive">
          <Trash2 size={20} />
        </div>
        <div>
          <h4 className="text-sm font-black text-foreground">{title}</h4>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            {description}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={isDeleting}
          className="cursor-pointer rounded-xl border border-primary/60 bg-transparent px-4 py-2 text-xs font-bold text-primary transition-colors hover:border-primary hover:bg-primary/10 disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isDeleting}
          className="flex cursor-pointer items-center gap-2 rounded-xl border border-destructive bg-transparent px-4 py-2 text-xs font-bold uppercase tracking-wider text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
        >
          {isDeleting ? loadingText : confirmText}
        </button>
      </div>
    </div>
  );
}
