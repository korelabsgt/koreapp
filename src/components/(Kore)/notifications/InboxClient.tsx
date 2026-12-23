"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Inbox,
  Loader2,
  Settings,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { koreTableAccentBarClass } from "@/components/ui/kore-table";
import { MODULE_LABELS, type NotificationModule } from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./lib/actions";

const VALID_MODULES: Array<NotificationModule | "all"> = [
  "all",
  "clients",
  "quotes",
  "projects",
  "finance",
  "expenses",
  "system",
];

export function InboxClient() {
  const searchParams = useSearchParams();
  const initialModuleRaw = searchParams.get("module") || "all";
  const initialModule = VALID_MODULES.includes(initialModuleRaw as NotificationModule | "all")
    ? (initialModuleRaw as NotificationModule | "all")
    : "all";

  const [moduleFilter, setModuleFilter] = useState<NotificationModule | "all">(
    initialModule,
  );
  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">("all");
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["bms-notifications-list", moduleFilter, statusFilter],
    queryFn: () =>
      getMyNotifications({
        module: moduleFilter,
        status: statusFilter,
        limit: 150,
      }),
  });

  const unreadVisible = items.filter((i) => !i.is_read).length;

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-list"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-unread"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-recent"] }),
      queryClient.invalidateQueries({ queryKey: ["bms-notifications-module"] }),
    ]);
  };

  const handleMarkOne = async (id: string, actionUrl: string | null) => {
    const res = await markNotificationRead(id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    await invalidateAll();
    if (actionUrl) {
      router.push(actionUrl);
    }
  };

  const handleMarkAll = async () => {
    const res = await markAllNotificationsRead(moduleFilter);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Notificaciones marcadas como leídas.");
    await invalidateAll();
  };

  return (
    <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6">
      <div className="flex flex-col gap-3 px-2 sm:flex-row sm:items-end sm:justify-between md:px-1">
        <div className="space-y-1">
          <Link
            href="/kore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver al panel
          </Link>
          <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
            Bandeja de <span className="text-primary">Entrada</span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Historial permanente de alertas y notificaciones de todos los módulos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/kore/settings/notifications"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary dark:border-zinc-700 dark:bg-zinc-900"
          >
            <Settings className="size-3.5" />
            Preferencias
          </Link>
          <Button
            type="button"
            disabled={unreadVisible === 0}
            onClick={() => void handleMarkAll()}
            className="cursor-pointer disabled:opacity-50"
          >
            <CheckCheck className="size-4" />
            Marcar todas como leídas
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
            <Inbox className="size-4 text-primary" />
            Historial ({items.length})
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={moduleFilter}
              onValueChange={(val) =>
                setModuleFilter(val as NotificationModule | "all")
              }
            >
              <SelectTrigger className="h-9 w-48 rounded-lg bg-white text-xs dark:bg-zinc-900">
                <SelectValue placeholder="Módulo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los módulos</SelectItem>
                {(Object.keys(MODULE_LABELS) as NotificationModule[]).map((mod) => (
                  <SelectItem key={mod} value={mod}>
                    {MODULE_LABELS[mod]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(val) =>
                setStatusFilter(val as "all" | "unread" | "read")
              }
            >
              <SelectTrigger className="h-9 w-36 rounded-lg bg-white text-xs dark:bg-zinc-900">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="unread">No leídas</SelectItem>
                <SelectItem value="read">Leídas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Cargando notificaciones…
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <Inbox className="size-8 text-muted-foreground/50" />
            <p className="text-sm font-medium text-muted-foreground">
              No hay notificaciones para los filtros seleccionados.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60 dark:divide-zinc-800">
            {items.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "flex flex-col gap-2 px-5 py-4 transition-colors sm:flex-row sm:items-start sm:justify-between",
                  !item.is_read && "bg-primary/5",
                )}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-primary">
                      {!item.is_read ? (
                        <span className="size-1.5 rounded-full bg-primary" />
                      ) : null}
                      {MODULE_LABELS[item.module]}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatDistanceToNow(new Date(item.created_at), {
                        addSuffix: true,
                        locale: es,
                      })}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-foreground">{item.title}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {item.message}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {item.action_url ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleMarkOne(item.id, item.action_url)}
                      className="cursor-pointer rounded-lg text-xs"
                    >
                      Abrir
                    </Button>
                  ) : null}
                  {!item.is_read ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleMarkOne(item.id, null)}
                      className="cursor-pointer"
                    >
                      <Check className="size-3.5" />
                      Leída
                    </Button>
                  ) : (
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Leída
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
