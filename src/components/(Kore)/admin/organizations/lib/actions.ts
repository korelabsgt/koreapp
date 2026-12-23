"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireTenantContext } from "@/lib/bms/tenant";
import type { Organization, TenantProfile } from "@/lib/bms/types";

const orgSchema = z.object({
  name: z.string().min(2, "El nombre comercial es requerido"),
  legal_name: z.string().optional().or(z.literal("")),
  tax_id: z.string().optional().or(z.literal("")),
  logo_url: z.string().optional().or(z.literal("")),
  primary_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color hex inválido (ej. #B7494E)")
    .optional()
    .or(z.literal("")),
  currency: z.enum(["GTQ", "USD"]),
  status: z.enum(["active", "suspended"]),
});

const adminUserSchema = z.object({
  organization_id: z.string().uuid(),
  full_name: z.string().min(2, "El nombre es requerido"),
  email: z.string().email("Correo inválido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
  rol: z.enum(["admin", "member", "proyectos", "finanzas"]),
});

export async function getAllOrganizations(): Promise<{
  data: Organization[];
  error?: string;
}> {
  try {
    await requireTenantContext({ requireSuperAdmin: true });
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("organizations")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) return { data: [], error: error.message };
    return { data: (data || []) as Organization[] };
  } catch (err) {
    return {
      data: [],
      error: err instanceof Error ? err.message : "Error al cargar empresas.",
    };
  }
}

export async function createOrganization(
  raw: z.infer<typeof orgSchema>,
): Promise<{ data?: Organization; error?: string }> {
  try {
    await requireTenantContext({ requireSuperAdmin: true });
    const parsed = orgSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("organizations")
      .insert({
        name: parsed.data.name.trim(),
        legal_name: parsed.data.legal_name?.trim() || null,
        tax_id: parsed.data.tax_id?.trim() || null,
        logo_url: parsed.data.logo_url?.trim() || null,
        primary_color: parsed.data.primary_color?.trim() || null,
        currency: parsed.data.currency,
        status: parsed.data.status,
      })
      .select("*")
      .single();

    if (error) return { error: error.message };
    revalidatePath("/kore/admin/organizations");
    return { data: data as Organization };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al crear empresa.",
    };
  }
}

export async function updateOrganization(
  orgId: string,
  raw: Partial<z.infer<typeof orgSchema>>,
): Promise<{ data?: Organization; error?: string }> {
  try {
    await requireTenantContext({ requireSuperAdmin: true });
    const admin = createAdminClient();

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (raw.name !== undefined) patch.name = raw.name.trim();
    if (raw.legal_name !== undefined) patch.legal_name = raw.legal_name.trim() || null;
    if (raw.tax_id !== undefined) patch.tax_id = raw.tax_id.trim() || null;
    if (raw.logo_url !== undefined) patch.logo_url = raw.logo_url.trim() || null;
    if (raw.primary_color !== undefined) {
      const clean = raw.primary_color.trim();
      if (clean && !/^#[0-9a-fA-F]{6}$/.test(clean)) {
        return { error: "El color primario debe ser hex válido (#RRGGBB)." };
      }
      patch.primary_color = clean || null;
    }
    if (raw.currency !== undefined) patch.currency = raw.currency;
    if (raw.status !== undefined) patch.status = raw.status;

    const { data, error } = await admin
      .from("organizations")
      .update(patch)
      .eq("id", orgId)
      .select("*")
      .single();

    if (error) return { error: error.message };
    revalidatePath("/kore/admin/organizations");
    revalidatePath("/kore");
    return { data: data as Organization };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al actualizar empresa.",
    };
  }
}

export async function getUsersByOrganization(orgId: string): Promise<TenantProfile[]> {
  await requireTenantContext({ requireSuperAdmin: true });
  const admin = createAdminClient();
  const { data } = await admin
    .from("profiles")
    .select("id, nombre, email, rol, activo, is_super_admin, organization_id, created_at")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });
  return (data || []) as TenantProfile[];
}

export async function createUserInOrganization(
  raw: z.infer<typeof adminUserSchema>,
): Promise<{ success?: boolean; error?: string }> {
  try {
    await requireTenantContext({ requireSuperAdmin: true });
    const parsed = adminUserSchema.safeParse(raw);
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
        organization_id: parsed.data.organization_id,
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
      organization_id: parsed.data.organization_id,
    });

    if (profileError) return { error: profileError.message };
    revalidatePath("/kore/admin/organizations");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al crear usuario.",
    };
  }
}
