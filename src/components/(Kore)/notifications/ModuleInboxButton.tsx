"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, Inbox } from "lucide-react";
import { EllipsisVertical, X } from "lucide";
import { MorphIcon } from "morphicons/react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MODULE_LABELS, type NotificationModule } from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  getMyNotifications,
  getMyUnreadNotificationsCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "./lib/actions";

export function ModuleInboxButton({
  module,
  className,
}: {
  module: NotificationModule;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [showCloseMorph, setShowCloseMorph] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    if (!open) {
      return;
    }
    const frame = requestAnimationFrame(() => setShowCloseMorph(true));
    return () => {
      cancelAnimationFrame(frame);
      setShowCloseMorph(false);
    };
  }, [open]);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["bms-notifications-unread", module],
    queryFn: () => getMyUnreadNotificationsCount(module),
    refetchInterval: 45_000,
  });

  const { data: items = [], isFetching } = useQuery({
    queryKey: ["bms-notifications-module", module],
    queryFn: () => getMyNotifications({ module, limit: 50 }),
    enabled: open,
  });

  const handleMarkOne = async (id: string, actionUrl: string | null) => {
    await markNotificationRead(id);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-module", module] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-unread"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-recent"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-list"] }),
    ]);
    if (actionUrl) {
      setOpen(false);
      router.push(actionUrl);
    }
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead(module);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-module", module] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-unread"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-recent"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-list"] }),
    ]);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={`Bandeja de ${MODULE_LABELS[module]}`}
          title={`Bandeja de ${MODULE_LABELS[module]}`}
          className={cn(
            "relative inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-primary bg-white text-primary transition-colors hover:bg-primary/10 dark:bg-black",
            className,
          )}
        >
          <Inbox className="size-4" />
          {unreadCount > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-black text-primary-foreground">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </button>
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="flex w-full flex-col gap-0 border-l border-border bg-white p-0 dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-md"
      >
        <div className="h-1 w-full bg-primary" aria-hidden />
        <SheetHeader className="border-b border-border px-5 py-4 text-left dark:border-zinc-800">
          <div className="flex items-start justify-between gap-3">
            <div>
              <SheetTitle className="text-sm font-black uppercase tracking-wider text-foreground">
                Bandeja · {MODULE_LABELS[module]}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                Historial persistente de alertas de este módulo.
              </SheetDescription>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Cerrar bandeja"
              title="Cerrar bandeja"
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground"
            >
              <MorphIcon
                icon={showCloseMorph ? X : EllipsisVertical}
                size={22}
                strokeWidth={2.25}
                spring="snappy"
              />
            </button>
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void handleMarkAll()}
              className="mt-2 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary transition-colors hover:bg-primary/20"
            >
              <CheckCheck className="size-3.5" />
              Marcar todas como leídas ({unreadCount})
            </button>
          ) : null}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto divide-y divide-border/60 dark:divide-zinc-800">
          {isFetching && items.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-muted-foreground">
              Cargando historial…
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
              <Inbox className="size-7 text-muted-foreground/60" />
              <p className="text-xs text-muted-foreground">
                Sin notificaciones en {MODULE_LABELS[module]}.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleMarkOne(item.id, item.action_url)}
                className={cn(
                  "flex w-full cursor-pointer flex-col gap-1 px-5 py-3.5 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60",
                  !item.is_read && "bg-primary/5",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-primary">
                    {!item.is_read ? (
                      <span className="size-1.5 rounded-full bg-primary" />
                    ) : null}
                    {item.is_read ? "Leída" : "Nueva"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatDistanceToNow(new Date(item.created_at), {
                      addSuffix: true,
                      locale: es,
                    })}
                  </span>
                </div>
                <p className="text-xs font-bold text-foreground">{item.title}</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {item.message}
                </p>
                {!item.is_read ? (
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
                    <Check className="size-3" /> Marcar como leída
                  </span>
                ) : null}
              </button>
            ))
          )}
        </div>

        <div className="border-t border-border bg-zinc-50/70 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
          <Link
            href={`/kore/inbox?module=${module}`}
            onClick={() => setOpen(false)}
            className="text-xs font-bold text-primary hover:underline"
          >
            Abrir en bandeja general →
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
