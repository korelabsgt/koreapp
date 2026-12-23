"use server";

import webpush from "web-push";
import { createAdminClient } from "@/utils/supabase/admin";
import type { NotificationModule, NotificationPreferences } from "./types";

const MODULE_PREF_KEY: Record<
  NotificationModule,
  keyof Pick<
    NotificationPreferences,
    | "clients_enabled"
    | "quotes_enabled"
    | "projects_enabled"
    | "finance_enabled"
    | "expenses_enabled"
    | "system_enabled"
  >
> = {
  clients: "clients_enabled",
  quotes: "quotes_enabled",
  projects: "projects_enabled",
  finance: "finance_enabled",
  expenses: "expenses_enabled",
  system: "system_enabled",
};

function configureWebPush(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.replace(/^["']|["']$/g, "");
  const priv = process.env.VAPID_PRIVATE_KEY?.replace(/^["']|["']$/g, "");
  if (!pub || !priv) return false;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:soporte@koreapp.gt",
    pub,
    priv,
  );
  return true;
}

export interface DispatchNotificationInput {
  organizationId: string;
  userIds: string[];
  module: NotificationModule;
  title: string;
  message: string;
  actionUrl?: string;
}

export async function dispatchNotifications(
  input: DispatchNotificationInput,
): Promise<{ sent: number }> {
  const uniqueUserIds = Array.from(new Set(input.userIds.filter(Boolean)));
  if (uniqueUserIds.length === 0) return { sent: 0 };

  const admin = createAdminClient();
  const prefKey = MODULE_PREF_KEY[input.module];

  const { data: prefsRows } = await admin
    .from("notification_preferences")
    .select("*")
    .eq("organization_id", input.organizationId)
    .in("user_id", uniqueUserIds);

  const prefsMap = new Map<string, NotificationPreferences>();
  for (const row of (prefsRows || []) as NotificationPreferences[]) {
    prefsMap.set(row.user_id, row);
  }

  const allowedUserIds = uniqueUserIds.filter((uid) => {
    const pref = prefsMap.get(uid);
    if (!pref) return true;
    return Boolean(pref.master_enabled && pref[prefKey]);
  });

  if (allowedUserIds.length === 0) return { sent: 0 };

  const rows = allowedUserIds.map((userId) => ({
    organization_id: input.organizationId,
    user_id: userId,
    module: input.module,
    title: input.title,
    message: input.message,
    action_url: input.actionUrl || null,
    is_read: false,
  }));

  const { error: insertError } = await admin.from("notifications").insert(rows);
  if (insertError) {
    console.error("Error insertando notificaciones persistentes:", insertError);
    return { sent: 0 };
  }

  if (configureWebPush()) {
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, user_id")
      .eq("organization_id", input.organizationId)
      .in("user_id", allowedUserIds);

    if (subs && subs.length > 0) {
      const payload = JSON.stringify({
        title: input.title,
        body: input.message,
        url: input.actionUrl || "/kore/inbox",
        icon: "/pwa-192x192.png",
      });

      await Promise.all(
        subs.map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload,
            );
          } catch (err: unknown) {
            const status = (err as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) {
              await admin.from("push_subscriptions").delete().eq("id", sub.id);
            } else {
              console.error("Error enviando Web Push:", sub.id, err);
            }
          }
        }),
      );
    }
  }

  return { sent: allowedUserIds.length };
}

export async function notifyOrgUsers(params: {
  organizationId: string;
  module: NotificationModule;
  title: string;
  message: string;
  actionUrl?: string;
  excludeUserId?: string;
  adminsOnly?: boolean;
}): Promise<{ sent: number }> {
  const admin = createAdminClient();
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, rol, is_super_admin, activo")
    .eq("organization_id", params.organizationId)
    .neq("activo", false);
  if (!profiles || profiles.length === 0) return { sent: 0 };

  const targetIds = profiles
    .filter((p) => {
      if (params.excludeUserId && p.id === params.excludeUserId) return false;
      if (params.adminsOnly) {
        const rol = String(p.rol || "").toLowerCase();
        return p.is_super_admin || rol === "admin" || rol === "super";
      }
      return true;
    })
    .map((p) => p.id);

  return dispatchNotifications({
    organizationId: params.organizationId,
    userIds: targetIds,
    module: params.module,
    title: params.title,
    message: params.message,
    actionUrl: params.actionUrl,
  });
}
