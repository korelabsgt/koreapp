"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bell,
  BellOff,
  BellRing,
  Loader2,
  Send,
} from "lucide-react";
import { toast } from "react-toastify";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { koreTableAccentBarClass } from "@/components/ui/kore-table";
import { urlBase64ToUint8Array } from "@/utils/vapid";
import type { NotificationPreferences } from "@/lib/bms/types";
import {
  getMyNotificationPreferences,
  updateMyNotificationPreferences,
} from "./lib/actions";

const MODULE_SWITCHES: Array<{
  key: keyof Pick<
    NotificationPreferences,
    | "clients_enabled"
    | "quotes_enabled"
    | "projects_enabled"
    | "finance_enabled"
    | "expenses_enabled"
    | "system_enabled"
  >;
  title: string;
  desc: string;
}> = [
  {
    key: "clients_enabled",
    title: "Clientes y Pipeline",
    desc: "Nuevos clientes y cambios en oportunidades comerciales.",
  },
  {
    key: "quotes_enabled",
    title: "Cotizaciones",
    desc: "Aprobaciones, rechazos y conversiones a proyecto.",
  },
  {
    key: "projects_enabled",
    title: "Proyectos y Entregables",
    desc: "Asignación de hitos, entregas próximas y adjuntos.",
  },
  {
    key: "finance_enabled",
    title: "Cobros y Finanzas",
    desc: "Pagos registrados, vencimientos y mantenimientos.",
  },
  {
    key: "expenses_enabled",
    title: "Gastos",
    desc: "Nuevos gastos y comprobantes registrados en la empresa.",
  },
  {
    key: "system_enabled",
    title: "Sistema",
    desc: "Avisos generales de cuenta, roles y seguridad.",
  },
];

export function NotificationSettingsClient() {
  const queryClient = useQueryClient();
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const { data: prefs, isLoading } = useQuery({
    queryKey: ["bms-notification-prefs"],
    queryFn: () => getMyNotificationPreferences(),
  });

  useEffect(() => {
    let active = true;
    const checkPush = async () => {
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        return;
      }
      if (active) setPushSupported(true);
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) return;
        const sub = await reg.pushManager.getSubscription();
        if (active) setPushSubscribed(Boolean(sub));
      } catch {
        // Ignore inspection failure
      }
    };
    void checkPush();
    return () => {
      active = false;
    };
  }, []);

  const handleUpdate = async (
    key: keyof NotificationPreferences,
    patch: Partial<NotificationPreferences>,
  ) => {
    setSavingKey(String(key));
    const res = await updateMyNotificationPreferences(patch);
    setSavingKey(null);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["bms-notification-prefs"] });
    toast.success("Preferencias actualizadas.");
  };

  const handleToggleMaster = async (enabled: boolean) => {
    await handleUpdate("master_enabled", {
      master_enabled: enabled,
      clients_enabled: enabled,
      quotes_enabled: enabled,
      projects_enabled: enabled,
      finance_enabled: enabled,
      expenses_enabled: enabled,
      system_enabled: enabled,
    });
  };

  const handleTogglePush = async () => {
    if (!pushSupported) {
      toast.error("Tu navegador no soporta notificaciones Web Push.");
      return;
    }
    setPushLoading(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await reg.update();
      const ready = await navigator.serviceWorker.ready;

      if (pushSubscribed) {
        const sub = await ready.pushManager.getSubscription();
        if (sub) {
          const endpoint = sub.endpoint;
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint }),
          });
          await sub.unsubscribe();
        }
        setPushSubscribed(false);
        toast.info("Notificaciones Push desactivadas en este dispositivo.");
      } else {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          toast.error("Debes permitir notificaciones en el navegador.");
          return;
        }
        const rawKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.replace(/^["']|["']$/g, "");
        if (!rawKey) {
          toast.error("Falta configurar NEXT_PUBLIC_VAPID_PUBLIC_KEY en el entorno.");
          return;
        }
        const sub = await ready.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(rawKey),
        });
        const res = await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subscription: sub.toJSON() }),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => ({}));
          toast.error(json?.error || "No se pudo guardar la suscripción push.");
          return;
        }
        setPushSubscribed(true);
        toast.success("Notificaciones Push activadas en este dispositivo.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error con Web Push.");
    } finally {
      setPushLoading(false);
    }
  };

  const handleTestPush = async () => {
    const res = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        module: "system",
        title: "Prueba de notificación",
        message: "Las alertas persistentes y push están funcionando correctamente.",
        url: "/kore/inbox",
      }),
    });
    if (res.ok) {
      toast.success("Notificación de prueba enviada.");
      await queryClient.invalidateQueries({ queryKey: ["bms-notifications-unread"] });
    } else {
      toast.error("No se pudo enviar la prueba.");
    }
  };

  return (
    <div className="relative mx-auto flex w-full max-w-4xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6">
      <div className="space-y-1 px-2 md:px-1">
        <Link
          href="/kore/inbox"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:opacity-80"
        >
          <ArrowLeft className="size-3.5" />
          Volver a la bandeja
        </Link>
        <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
          Preferencias de <span className="text-primary">Notificación</span>
        </h1>
        <p className="text-xs text-muted-foreground">
          Controla qué módulos te envían alertas persistentes y notificaciones push.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <div className={koreTableAccentBarClass} aria-hidden />

        {isLoading || !prefs ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Cargando preferencias…
          </div>
        ) : (
          <div className="divide-y divide-border/60 dark:divide-zinc-800">
            {/* Interruptor Maestro */}
            <div className="flex flex-col gap-3 bg-primary/5 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  {prefs.master_enabled ? (
                    <BellRing className="size-5" />
                  ) : (
                    <BellOff className="size-5" />
                  )}
                </div>
                <div>
                  <h2 className="text-sm font-black uppercase text-foreground">
                    Interruptor maestro
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Activa o desactiva todas las notificaciones con un solo clic.
                  </p>
                </div>
              </div>
              <Switch
                checked={prefs.master_enabled}
                disabled={savingKey === "master_enabled"}
                onCheckedChange={(checked) => void handleToggleMaster(checked)}
              />
            </div>

            {/* Web Push */}
            <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Bell className="size-4 text-primary" />
                <div>
                  <p className="text-sm font-bold text-foreground">
                    Notificaciones Push (navegador / móvil)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {pushSupported
                      ? pushSubscribed
                        ? "Activas en este dispositivo."
                        : "Desactivadas en este dispositivo."
                      : "Tu navegador actual no soporta Web Push."}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleTestPush()}
                  className="cursor-pointer rounded-lg text-xs"
                >
                  <Send className="size-3.5" />
                  Probar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!pushSupported || pushLoading}
                  onClick={() => void handleTogglePush()}
                  className="cursor-pointer"
                >
                  {pushLoading ? <Loader2 className="size-3.5 animate-spin" /> : null}
                  {pushSubscribed ? "Desactivar Push" : "Activar Push"}
                </Button>
              </div>
            </div>

            {/* Switches granulares por módulo */}
            <div className="space-y-1 px-5 py-4">
              <p className="mb-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                Control por módulo
              </p>
              <div className="divide-y divide-border/50 dark:divide-zinc-800/80">
                {MODULE_SWITCHES.map((mod) => (
                  <div
                    key={mod.key}
                    className="flex items-center justify-between gap-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-foreground">{mod.title}</p>
                      <p className="text-xs text-muted-foreground">{mod.desc}</p>
                    </div>
                    <Switch
                      checked={Boolean(prefs.master_enabled && prefs[mod.key])}
                      disabled={!prefs.master_enabled || savingKey === mod.key}
                      onCheckedChange={(checked) =>
                        void handleUpdate(mod.key, { [mod.key]: checked })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
