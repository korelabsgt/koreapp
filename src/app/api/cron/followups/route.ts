import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { createAdminClient } from "@/utils/supabase/admin";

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

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = req.headers.get("authorization") || "";
  return header === `Bearer ${secret}`;
}

interface PendingNotificationRow {
  id: string;
  organization_id: string;
  user_id: string;
  title: string;
  message: string;
  action_url: string | null;
}

async function runFollowupCron(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();

  // 1. Idempotently enqueue any due reminders for the current slot (08 or 14 GT)
  let enqueued = 0;
  const { data: enqueueCount, error: enqueueError } = await admin.rpc(
    "enqueue_followup_reminders",
  );
  if (enqueueError) {
    console.error("Error ejecutando enqueue_followup_reminders:", enqueueError);
  } else {
    enqueued = Number(enqueueCount ?? 0);
  }

  // 2. Fetch reminder notifications whose Web Push hasn't been sent yet
  const { data: pendingRows, error: fetchError } = await admin
    .from("notifications")
    .select("id, organization_id, user_id, title, message, action_url")
    .not("reminder_key", "is", null)
    .is("push_sent_at", null)
    .order("created_at", { ascending: true })
    .limit(200);

  if (fetchError) {
    console.error("Error obteniendo notificaciones pendientes de push:", fetchError);
    return NextResponse.json(
      { enqueued, processed: 0, pushesSent: 0, error: fetchError.message },
      { status: 500 },
    );
  }

  const pending = (pendingRows || []) as PendingNotificationRow[];
  if (pending.length === 0) {
    return NextResponse.json({ enqueued, processed: 0, pushesSent: 0 });
  }

  const webPushReady = configureWebPush();
  let pushesSent = 0;
  const sentNotificationIds: string[] = [];

  if (webPushReady) {
    const userIds = Array.from(new Set(pending.map((row) => row.user_id)));
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, user_id, organization_id")
      .in("user_id", userIds);

    const subsByKey = new Map<
      string,
      Array<{ id: string; endpoint: string; p256dh: string; auth: string }>
    >();

    for (const sub of subs || []) {
      const key = `${sub.organization_id}:${sub.user_id}`;
      const list = subsByKey.get(key) ?? [];
      list.push(sub);
      subsByKey.set(key, list);
    }

    const nowIso = new Date().toISOString();

    for (const notif of pending) {
      const key = `${notif.organization_id}:${notif.user_id}`;
      const userSubs = subsByKey.get(key) ?? [];

      const payload = JSON.stringify({
        title: notif.title,
        body: notif.message,
        url: notif.action_url || "/kore/comercial?tab=ventas",
        icon: "/pwa-192x192.png",
      });

      await Promise.all(
        userSubs.map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload,
            );
            pushesSent += 1;
          } catch (err: unknown) {
            const status = (err as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) {
              await admin.from("push_subscriptions").delete().eq("id", sub.id);
            } else {
              console.error("Error enviando Web Push de seguimiento:", sub.id, err);
            }
          }
        }),
      );

      sentNotificationIds.push(notif.id);
    }

    if (sentNotificationIds.length > 0) {
      const { error: updateError } = await admin
        .from("notifications")
        .update({ push_sent_at: nowIso })
        .in("id", sentNotificationIds);

      if (updateError) {
        console.error("Error marcando push_sent_at:", updateError);
      }
    }
  }

  return NextResponse.json({
    enqueued,
    processed: sentNotificationIds.length,
    pushesSent,
    webPushReady,
  });
}

export async function POST(req: NextRequest) {
  return runFollowupCron(req);
}

export async function GET(req: NextRequest) {
  return runFollowupCron(req);
}
