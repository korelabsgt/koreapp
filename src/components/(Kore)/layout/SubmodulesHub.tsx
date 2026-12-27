"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { IconNode } from "lucide";
import { MorphHoverIcon } from "@/components/ui/morph-hover-icon";
import { cn } from "@/lib/utils";

export interface SubmoduleItem {
  id: string;
  title: string;
  desc: string;
  href: string;
  cta?: string;
  badge?: string;
  icon: IconNode;
  iconActive: IconNode;
  iconColor?: string;
  iconBoxClass?: string;
  cardBorderClass?: string;
}

interface SubmodulesHubProps {
  title: string;
  icon: IconNode;
  iconActive?: IconNode;
  backHref?: string;
  backLabel?: string;
  items: ReadonlyArray<SubmoduleItem>;
}

export function SubmodulesHub({
  title,
  icon,
  iconActive,
  backHref = "/kore",
  backLabel = "Volver",
  items,
}: SubmodulesHubProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <div className="relative mx-auto flex w-full max-w-[1680px] flex-1 flex-col gap-4 px-3 pt-4 pb-8 md:px-6 md:pt-6">
      <div className="flex w-full flex-col gap-4 sm:gap-6">
        <Link
          href={backHref}
          className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          {backLabel}
        </Link>

        {/* Banner del módulo */}
        <div className="flex w-full items-center gap-4 rounded-full border border-primary/30 bg-primary/10 px-4 py-3 sm:px-5 sm:py-3.5 md:mx-auto md:w-fit md:pr-8">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/15 sm:size-14">
            <MorphHoverIcon
              from={icon}
              to={iconActive ?? icon}
              size={26}
              color="var(--primary)"
              spring="snappy"
            />
          </div>
          <h1 className="min-w-0 text-base font-black uppercase tracking-wider text-primary sm:text-xl md:whitespace-nowrap">
            {title}
          </h1>
        </div>

        {/* Lista / Grid de submódulos */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={cn(
            "grid grid-cols-1 gap-3 sm:gap-4",
            items.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3",
          )}
        >
          {items.map((item) => {
            const hovered = hoveredId === item.id;
            return (
              <Link
                key={item.id}
                href={item.href}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(item.id)}
                onBlur={() => setHoveredId(null)}
                className={cn(
                  "group flex items-center gap-4 rounded-2xl border bg-white p-4 shadow-md transition-all duration-200 active:scale-[0.99] dark:bg-zinc-900",
                  "md:h-full md:flex-col md:items-start md:justify-between md:rounded-3xl md:p-6 md:hover:-translate-y-1 md:hover:shadow-xl",
                  item.cardBorderClass ||
                    "border-primary/25 hover:border-primary/50 dark:border-primary/25",
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-4 md:w-full md:flex-col md:items-start md:gap-4">
                  <div
                    className={cn(
                      "flex size-12 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 md:size-14 md:rounded-2xl",
                      item.iconBoxClass ||
                        "border-primary/20 bg-primary/10",
                    )}
                  >
                    <MorphHoverIcon
                      from={item.icon}
                      to={item.iconActive}
                      hovered={hovered}
                      size={26}
                      color={item.iconColor || "var(--primary)"}
                      spring="snappy"
                    />
                  </div>

                  <div className="min-w-0 flex-1 md:w-full">
                    {item.badge ? (
                      <p className="mb-1 hidden text-[10px] font-black uppercase tracking-widest text-muted-foreground md:block">
                        {item.badge}
                      </p>
                    ) : null}
                    <h2 className="text-base font-black leading-tight text-foreground md:text-lg">
                      {item.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted-foreground md:line-clamp-none">
                      {item.desc}
                    </p>
                  </div>
                </div>

                {/* Mobile chevron */}
                <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border/80 bg-secondary/40 text-muted-foreground transition-colors group-hover:border-primary/40 group-hover:text-primary md:hidden">
                  <ChevronRight className="size-4" />
                </div>

                {/* Desktop footer */}
                <div className="mt-5 hidden w-full items-center justify-between border-t border-border/60 pt-3.5 text-xs font-bold text-primary dark:border-zinc-800 md:flex">
                  <span>{item.cta || `Entrar a ${item.title}`}</span>
                  <ChevronRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}
