"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCheck, Clock, Loader2 } from "lucide-react";
import { CalendarCheck, CalendarClock } from "lucide";
import { addHours, addMinutes, formatDistanceToNow, set } from "date-fns";
import { es } from "date-fns/locale";
import { toast } from "react-toastify";
import { createClient } from "@/utils/supabase/client";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MorphHoverIcon } from "@/components/ui/morph-hover-icon";
import { MODULE_LABELS } from "@/lib/bms/types";
import {
  acknowledgeNotification,
  getPendingAckNotifications,
  snoozeNotification,
} from "./lib/actions";

const SNOOZE_OPTIONS = [
  { id: "15m", label: "15 min", getDate: () => addMinutes(new Date(), 15) },
  { id: "30m", label: "30 min", getDate: () => addMinutes(new Date(), 30) },
  { id: "1h", label: "1 hora", getDate: () => addHours(new Date(), 1) },
  { id: "2h", label: "2 horas", getDate: () => addHours(new Date(), 2) },
  {
    id: "tomorrow",
    label: "Mañana 8:00 AM",
    getDate: () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return set(tomorrow, { hours: 8, minutes: 0, seconds: 0, milliseconds: 0 });
    },
  },
] as const;

export function BlockingNotificationModal() {
  const { user, organizationId } = useUserContext();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [hovered, setHovered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [snoozeOpen, setSnoozeOpen] = useState(false);

  const { data: pending = [] } = useQuery({
    queryKey: ["bms-notifications-ack", user?.id],
    queryFn: () => getPendingAckNotifications(),
    enabled: Boolean(user?.id && organizationId),
    refetchOnWindowFocus: true,
    // Re-check every minute so snoozed reminders pop back up promptly
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (!user?.id || !organizationId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`bms-notifications-ack-${user.id}`)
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
            queryKey: ["bms-notifications-ack", user.id],
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user?.id, organizationId, queryClient]);

  const current = pending[0] ?? null;
  if (!user || !current) return null;

  const totalPending = pending.length;
  const moduleLabel = MODULE_LABELS[current.module] ?? "Sistema";

  const handleAcknowledge = async (navigate: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    setSnoozeOpen(false);
    try {
      await acknowledgeNotification(current.id);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["bms-notifications-ack", user.id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["bms-notifications-unread"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["bms-notifications-recent"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["bms-notifications-list"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["bms-notifications-module"],
        }),
      ]);
      if (navigate && current.action_url) {
        router.push(current.action_url);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSnooze = async (label: string, targetDate: Date) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await snoozeNotification(current.id, targetDate.toISOString());
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setSnoozeOpen(false);
      toast.info(`Recordatorio pospuesto (${label}).`);
      await queryClient.invalidateQueries({
        queryKey: ["bms-notifications-ack", user.id],
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className="gap-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-0 shadow-2xl shadow-black/60 dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-lg"
      >
        <DialogHeader className="border-b border-zinc-200 px-5 py-3.5 text-left dark:border-zinc-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                <MorphHoverIcon
                  from={CalendarClock}
                  to={CalendarCheck}
                  hovered={hovered}
                  size={18}
                  color="var(--primary)"
                  spring="snappy"
                />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-black uppercase tracking-tight text-foreground">
                  {current.title}
                </DialogTitle>
                <DialogDescription className="text-[11px] text-muted-foreground">
                  {moduleLabel} ·{" "}
                  {formatDistanceToNow(new Date(current.created_at), {
                    addSuffix: true,
                    locale: es,
                  })}
                </DialogDescription>
              </div>
            </div>

            {totalPending > 1 ? (
              <span className="shrink-0 rounded-full border border-primary/35 bg-primary/10 px-2.5 py-0.5 text-[10px] font-black tabular-nums text-primary">
                1 de {totalPending}
              </span>
            ) : null}
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <p className="text-sm leading-relaxed text-foreground">
            {current.message}
          </p>

          <div className="space-y-2 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setSnoozeOpen((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80 disabled:opacity-50"
            >
              <Clock className="size-3.5" />
              Recordarme después
            </button>

            {snoozeOpen ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {SNOOZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSnooze(opt.label, opt.getDate())}
                    className="cursor-pointer rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-[11px] font-bold text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950/60"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <DialogFooter className="mt-auto grid shrink-0 grid-cols-2 gap-2.5 border-t border-zinc-200 bg-zinc-50/70 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-zinc-950/40 sm:mt-0 sm:flex sm:items-center sm:justify-end sm:gap-2 sm:py-3">
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={() => void handleAcknowledge(false)}
            className="h-10 w-full cursor-pointer rounded-xl border-zinc-300 bg-transparent px-4 text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-zinc-200/60 hover:text-foreground dark:border-zinc-700 dark:hover:bg-zinc-800 sm:h-9 sm:w-auto"
          >
            {submitting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <CheckCheck className="size-3.5" />
            )}
            Confirmar
          </Button>
          {current.action_url ? (
            <Button
              type="button"
              disabled={submitting}
              onClick={() => void handleAcknowledge(true)}
              className="h-10 w-full cursor-pointer rounded-xl bg-primary px-5 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-sm hover:bg-primary/90 sm:h-9 sm:w-auto"
            >
              Ir al apartado
              <ArrowRight className="size-3.5" />
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
