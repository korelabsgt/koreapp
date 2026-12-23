"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { MorphIcon } from "morphicons/react";
import { cn } from "@/lib/utils";

export const proyectoActionAccent = {
  primary: "#B7494E",
  success: "#B7494E",
  warning: "#B7494E",
  danger: "#EF4444",
  neutral: "#B7494E",
} as const;

export type ProyectoActionAccent = keyof typeof proyectoActionAccent;

type MorphIconData = ComponentProps<typeof MorphIcon>["icon"];

type ProyectoActionButtonProps = {
  label: string;
  accent?: ProyectoActionAccent;
  icon?: ReactNode;
  morphFrom?: MorphIconData;
  morphTo?: MorphIconData;
  morphOnHover?: boolean;
  iconPosition?: "left" | "right";
  type?: "button" | "submit" | "reset";
  form?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
  title?: string;
};

export function ProyectoActionButton({
  label,
  accent = "primary",
  icon,
  morphFrom,
  morphTo,
  morphOnHover = true,
  iconPosition = "right",
  type = "button",
  form,
  disabled = false,
  loading = false,
  onClick,
  className,
  ariaLabel,
  title,
}: ProyectoActionButtonProps) {
  const [hovered, setHovered] = useState(false);
  const activeIcon = morphOnHover && hovered && morphTo ? morphTo : morphFrom;

  const renderedIcon = loading ? (
    <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
  ) : activeIcon ? (
    <MorphIcon
      icon={activeIcon}
      size={14}
      strokeWidth={2.25}
      spring="snappy"
      className="shrink-0 text-current"
    />
  ) : (
    icon
  );

  return (
    <button
      type={type}
      form={form}
      disabled={disabled || loading}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={ariaLabel ?? label}
      title={title}
      className={cn(
        "inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold leading-none shadow-none transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50",
        accent === "danger"
          ? "border border-destructive bg-transparent text-destructive hover:bg-destructive/10 focus-visible:ring-destructive/30"
          : "border border-primary bg-transparent text-primary hover:bg-primary/10 focus-visible:ring-primary/30",
        className,
      )}
    >
      {iconPosition === "left" && renderedIcon}
      <span>{label}</span>
      {iconPosition === "right" && renderedIcon}
    </button>
  );
}
