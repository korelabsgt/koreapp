"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, Inbox, Settings } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { createClient } from "@/utils/supabase/client";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { MODULE_LABELS } from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  getMyNotifications,
  getMyUnreadNotificationsCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "./lib/actions";

export function HeaderNotificationsBell({
  onNavigate,
}: {
  onNavigate?: () => void;
}) {
  const { user, organizationId } = useUserContext();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["bms-notifications-unread", user?.id],
    queryFn: () => getMyUnreadNotificationsCount(),
    enabled: Boolean(user?.id && organizationId),
    refetchInterval: 30_000,
  });

  const { data: recent = [], isFetching } = useQuery({
    queryKey: ["bms-notifications-recent", user?.id],
    queryFn: () => getMyNotifications({ limit: 6 }),
    enabled: Boolean(user?.id && organizationId && open),
  });

  useEffect(() => {
    if (!user?.id || !organizationId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`bms-notifications-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: ["bms-notifications-unread"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["bms-notifications-recent"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["bms-notifications-list"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["bms-notifications-module"],
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user?.id, organizationId, queryClient]);

  if (!user) return null;

  const handleMarkRead = async (id: string, actionUrl: string | null) => {
    await markNotificationRead(id);
    await queryClient.invalidateQueries({ queryKey: ["bms-notifications-unread"] });
    await queryClient.invalidateQueries({ queryKey: ["bms-notifications-recent"] });
    await queryClient.invalidateQueries({ queryKey: ["bms-notifications-list"] });
    if (actionUrl) {
      setOpen(false);
      onNavigate?.();
      router.push(actionUrl);
    }
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead("all");
    await queryClient.invalidateQueries({ queryKey: ["bms-notifications-unread"] });
    await queryClient.invalidateQueries({ queryKey: ["bms-notifications-recent"] });
    await queryClient.invalidateQueries({ queryKey: ["bms-notifications-list"] });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Notificaciones"
          className="relative flex size-9 cursor-pointer items-center justify-center rounded-xl border border-border/60 bg-white/80 text-foreground transition-colors hover:border-primary/50 hover:text-primary dark:border-zinc-700/80 dark:bg-zinc-900/80"
        >
          <Bell className="size-4" />
          {unreadCount > 0 ? (
            <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-black text-primary-foreground shadow-sm">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="z-[200] w-[340px] overflow-hidden rounded-2xl border border-border bg-white p-0 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
      >
        <div className="h-1 w-full bg-primary" aria-hidden />
        <div className="flex items-center justify-between border-b border-border px-4 py-3 dark:border-zinc-800">
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-foreground">
              Notificaciones
            </p>
            <p className="text-[11px] text-muted-foreground">
              {unreadCount} sin leer
            </p>
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => void handleMarkAll()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-primary transition-colors hover:bg-primary/10"
            >
              <CheckCheck className="size-3.5" />
              Leer todas
            </button>
          ) : null}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/60 dark:divide-zinc-800">
          {isFetching && recent.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              Cargando alertas…
            </div>
          ) : recent.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-4 py-8 text-center">
              <Inbox className="size-6 text-muted-foreground/60" />
              <p className="text-xs font-medium text-muted-foreground">
                Sin notificaciones registradas.
              </p>
            </div>
          ) : (
            recent.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleMarkRead(item.id, item.action_url)}
                className={cn(
                  "flex w-full cursor-pointer flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/60",
                  !item.is_read && "bg-primary/5",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-primary">
                    {!item.is_read ? (
                      <span className="size-1.5 rounded-full bg-primary" />
                    ) : null}
                    {MODULE_LABELS[item.module]}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatDistanceToNow(new Date(item.created_at), {
                      addSuffix: true,
                      locale: es,
                    })}
                  </span>
                </div>
                <p className="text-xs font-bold text-foreground">
                  {item.title}
                </p>
                <p className="line-clamp-2 text-[11px] text-muted-foreground">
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

        <div className="flex items-center justify-between gap-2 border-t border-border bg-zinc-50/70 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <Link
            href="/kore/inbox"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
          >
            <Inbox className="size-3.5" />
            Ver bandeja
          </Link>
          <Link
            href="/kore/settings/notifications"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <Settings className="size-3.5" />
            Preferencias
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
