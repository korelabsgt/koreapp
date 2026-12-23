import { NextResponse } from "next/server";
import { getTenantContext } from "@/lib/bms/tenant";
import { dispatchNotifications, notifyOrgUsers } from "@/lib/bms/notifications";
import type { NotificationModule } from "@/lib/bms/types";

const VALID_MODULES = new Set<NotificationModule>([
  "clients",
  "quotes",
  "projects",
  "finance",
  "expenses",
  "system",
]);

export async function POST(req: Request) {
  try {
    const ctx = await getTenantContext();
    if (!ctx) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await req.json();
    const title = String(body?.title || "Nueva notificación").slice(0, 140);
    const message = String(body?.body || body?.message || "Tienes una actualización en el sistema.").slice(0, 500);
    const actionUrl = typeof body?.url === "string" ? body.url : "/kore/inbox";
    const moduleRaw = String(body?.module || "system") as NotificationModule;
    const notifModule: NotificationModule = VALID_MODULES.has(moduleRaw)
      ? moduleRaw
      : "system";

    if (body?.broadcast && ctx.isOrgAdmin) {
      const res = await notifyOrgUsers({
        organizationId: ctx.organizationId,
        module: notifModule,
        title,
        message,
        actionUrl,
      });
      return NextResponse.json({ success: true, sent: res.sent });
    }

    const targetUserId =
      typeof body?.userId === "string" && ctx.isOrgAdmin
        ? body.userId
        : ctx.userId;

    const res = await dispatchNotifications({
      organizationId: ctx.organizationId,
      userIds: [targetUserId],
      module: notifModule,
      title,
      message,
      actionUrl,
    });

    return NextResponse.json({ success: true, sent: res.sent });
  } catch (err: unknown) {
    console.error("Push Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error interno" },
      { status: 500 },
    );
  }
}
