"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireTenantContext } from "@/lib/bms/tenant";
import type { TenantProfile } from "@/lib/bms/types";

const createUserSchema = z.object({
  full_name: z.string().min(2, "El nombre debe tener al menos 2 caracteres"),
  email: z.string().email("Correo inválido"),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres"),
  rol: z.enum(["admin", "member", "proyectos", "finanzas"]),
});

const updateUserSchema = z.object({
  rol: z.enum(["admin", "member", "proyectos", "finanzas"]).optional(),
  activo: z.boolean().optional(),
  nombre: z.string().min(2).optional(),
});

export async function getOrgUsers(): Promise<{
  data: TenantProfile[];
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext({ requireAdmin: true });
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("profiles")
      .select("id, nombre, email, rol, activo, is_super_admin, organization_id, telefono, created_at")
      .eq("organization_id", ctx.organizationId)
      .order("created_at", { ascending: false });

    if (error) return { data: [], error: error.message };
    return { data: (data || []) as TenantProfile[] };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "Error al cargar usuarios.",
    };
  }
}

export async function createOrgUser(
  rawInput: z.infer<typeof createUserSchema>,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext({ requireAdmin: true });
    const parsed = createUserSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const admin = createAdminClient();
    const { data: created, error: authError } = await admin.auth.admin.createUser({
      email: parsed.data.email.trim().toLowerCase(),
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        nombre: parsed.data.full_name.trim(),
        rol: parsed.data.rol,
        organization_id: ctx.organizationId,
      },
    });

    if (authError || !created.user) {
      return { error: authError?.message || "No se pudo crear el usuario." };
    }

    const { error: profileError } = await admin.from("profiles").upsert({
      id: created.user.id,
      nombre: parsed.data.full_name.trim(),
      email: parsed.data.email.trim().toLowerCase(),
      rol: parsed.data.rol,
      activo: true,
      is_super_admin: false,
      organization_id: ctx.organizationId,
    });

    if (profileError) {
      return { error: profileError.message };
    }

    revalidatePath("/kore/settings/users");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al crear usuario.",
    };
  }
}

export async function updateOrgUser(
  targetUserId: string,
  rawPatch: z.infer<typeof updateUserSchema>,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext({ requireAdmin: true });
    const parsed = updateUserSchema.safeParse(rawPatch);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const admin = createAdminClient();
    const { data: target, error: fetchError } = await admin
      .from("profiles")
      .select("id, organization_id, is_super_admin, nombre, rol")
      .eq("id", targetUserId)
      .maybeSingle();

    if (fetchError || !target) {
      return { error: "Usuario no encontrado." };
    }

    if (target.organization_id !== ctx.organizationId && !ctx.isSuperAdmin) {
      return { error: "No autorizado para gestionar usuarios de otra empresa." };
    }

    if (target.is_super_admin && !ctx.isSuperAdmin) {
      return { error: "No puedes modificar una cuenta Super Admin." };
    }

    const updateData: Record<string, unknown> = {};
    if (parsed.data.rol !== undefined) updateData.rol = parsed.data.rol;
    if (parsed.data.activo !== undefined) updateData.activo = parsed.data.activo;
    if (parsed.data.nombre !== undefined) updateData.nombre = parsed.data.nombre;

    const { error: updateError } = await admin
      .from("profiles")
      .update(updateData)
      .eq("id", targetUserId)
      .eq("organization_id", target.organization_id);

    if (updateError) return { error: updateError.message };

    if (parsed.data.rol !== undefined || parsed.data.nombre !== undefined) {
      await admin.auth.admin.updateUserById(targetUserId, {
        user_metadata: {
          rol: parsed.data.rol ?? target.rol,
          nombre: parsed.data.nombre ?? target.nombre,
          organization_id: target.organization_id,
        },
      });
    }

    revalidatePath("/kore/settings/users");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al actualizar usuario.",
    };
  }
}
