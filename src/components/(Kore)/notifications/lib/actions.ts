"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import type {
  BmsNotification,
  NotificationModule,
  NotificationPreferences,
} from "@/lib/bms/types";

export async function getMyNotifications(options?: {
  module?: NotificationModule | "all";
  status?: "all" | "unread" | "read";
  limit?: number;
}): Promise<BmsNotification[]> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();

  let query = supabase
    .from("notifications")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.userId)
    .order("created_at", { ascending: false })
    .limit(options?.limit ?? 100);

  if (options?.module && options.module !== "all") {
    query = query.eq("module", options.module);
  }
  if (options?.status === "unread") {
    query = query.eq("is_read", false);
  } else if (options?.status === "read") {
    query = query.eq("is_read", true);
  }

  const { data, error } = await query;
  if (error) {
    console.error("Error obteniendo notificaciones:", error);
    return [];
  }
  return (data || []) as BmsNotification[];
}

export async function getMyUnreadNotificationsCount(
  moduleFilter?: NotificationModule,
): Promise<number> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    let query = supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", ctx.userId)
      .eq("is_read", false);

    if (moduleFilter) {
      query = query.eq("module", moduleFilter);
    }

    const { count, error } = await query;
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function markNotificationRead(
  notificationId: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", ctx.userId);

    if (error) return { error: error.message };
    revalidatePath("/kore/inbox");
    return { success: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Error al actualizar." };
  }
}

export async function markAllNotificationsRead(
  moduleFilter?: NotificationModule | "all",
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    let query = supabase
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", ctx.userId)
      .eq("is_read", false);

    if (moduleFilter && moduleFilter !== "all") {
      query = query.eq("module", moduleFilter);
    }

    const { error } = await query;
    if (error) return { error: error.message };
    revalidatePath("/kore/inbox");
    return { success: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Error al actualizar." };
  }
}

export async function getMyNotificationPreferences(): Promise<NotificationPreferences> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .eq("user_id", ctx.userId)
    .maybeSingle();

  if (data) return data as NotificationPreferences;

  const defaults: NotificationPreferences = {
    organization_id: ctx.organizationId,
    user_id: ctx.userId,
    master_enabled: true,
    clients_enabled: true,
    quotes_enabled: true,
    projects_enabled: true,
    finance_enabled: true,
    expenses_enabled: true,
    system_enabled: true,
  };

  await supabase
    .from("notification_preferences")
    .upsert(defaults, { onConflict: "organization_id,user_id" });

  return defaults;
}

export async function updateMyNotificationPreferences(
  patch: Partial<
    Pick<
      NotificationPreferences,
      | "master_enabled"
      | "clients_enabled"
      | "quotes_enabled"
      | "projects_enabled"
      | "finance_enabled"
      | "expenses_enabled"
      | "system_enabled"
    >
  >,
): Promise<{ data?: NotificationPreferences; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const current = await getMyNotificationPreferences();
    const next: NotificationPreferences = {
      ...current,
      ...patch,
      organization_id: ctx.organizationId,
      user_id: ctx.userId,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("notification_preferences")
      .upsert(
        {
          organization_id: next.organization_id,
          user_id: next.user_id,
          master_enabled: next.master_enabled,
          clients_enabled: next.clients_enabled,
          quotes_enabled: next.quotes_enabled,
          projects_enabled: next.projects_enabled,
          finance_enabled: next.finance_enabled,
          expenses_enabled: next.expenses_enabled,
          system_enabled: next.system_enabled,
          updated_at: next.updated_at,
        },
        { onConflict: "organization_id,user_id" },
      )
      .select("*")
      .single();

    if (error) return { error: error.message };
    revalidatePath("/kore/settings/notifications");
    return { data: data as NotificationPreferences };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al guardar preferencias.",
    };
  }
}

export async function getPendingAckNotifications(): Promise<BmsNotification[]> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const nowIso = new Date().toISOString();

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", ctx.userId)
      .eq("requires_ack", true)
      .is("acknowledged_at", null)
      .or(`snoozed_until.is.null,snoozed_until.lte.${nowIso}`)
      .order("created_at", { ascending: true })
      .limit(20);

    if (error) {
      // Fallback if snoozed_until column hasn't been added yet
      if (error.message?.includes("snoozed_until")) {
        const retry = await supabase
          .from("notifications")
          .select("*")
          .eq("organization_id", ctx.organizationId)
          .eq("user_id", ctx.userId)
          .eq("requires_ack", true)
          .is("acknowledged_at", null)
          .order("created_at", { ascending: true })
          .limit(20);
        return (retry.data || []) as BmsNotification[];
      }
      // Gracefully return empty if migration hasn't been executed yet
      if (
        error.code === "42703" ||
        error.message?.includes("requires_ack") ||
        error.message?.includes("acknowledged_at")
      ) {
        return [];
      }
      console.error("Error obteniendo notificaciones bloqueantes:", error);
      return [];
    }

    return (data || []) as BmsNotification[];
  } catch {
    return [];
  }
}

export async function snoozeNotification(
  notificationId: string,
  snoozedUntilIso: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const parsed = new Date(snoozedUntilIso);
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
      return { error: "Fecha de recordatorio inválida." };
    }

    const { error } = await supabase
      .from("notifications")
      .update({ snoozed_until: parsed.toISOString() })
      .eq("id", notificationId)
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", ctx.userId)
      .is("acknowledged_at", null);

    if (error) return { error: error.message };
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al posponer.",
    };
  }
}

export async function acknowledgeNotification(
  notificationId: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const nowIso = new Date().toISOString();

    const { error } = await supabase
      .from("notifications")
      .update({
        is_read: true,
        read_at: nowIso,
        acknowledged_at: nowIso,
        snoozed_until: null,
      })
      .eq("id", notificationId)
      .eq("organization_id", ctx.organizationId)
      .eq("user_id", ctx.userId);

    if (error) return { error: error.message };
    revalidatePath("/kore/inbox");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al confirmar lectura.",
    };
  }
}
