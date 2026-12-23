"use server";

import { createClient } from "@/utils/supabase/server";
import type { Organization, TenantProfile } from "./types";

export interface TenantContext {
  userId: string;
  email: string;
  profile: TenantProfile;
  organization: Organization;
  organizationId: string;
  role: string;
  isSuperAdmin: boolean;
  isOrgAdmin: boolean;
}

export interface RequireTenantOptions {
  requireAdmin?: boolean;
  requireSuperAdmin?: boolean;
}

export async function getTenantContext(): Promise<TenantContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select(
      "id, nombre, email, rol, activo, is_super_admin, organization_id, avatar_url, telefono, created_at, organizations(*)",
    )
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profileRow) return null;

  const rawOrg = (profileRow as unknown as { organizations?: Organization | Organization[] | null })
    .organizations;
  const organization = Array.isArray(rawOrg) ? rawOrg[0] : rawOrg;

  if (!organization || !profileRow.organization_id) return null;

  const role = (profileRow.rol || "member").trim().toLowerCase();
  const isSuperAdmin = Boolean(profileRow.is_super_admin || role === "super");
  const isOrgAdmin = Boolean(isSuperAdmin || role === "admin");

  const profile: TenantProfile = {
    id: profileRow.id,
    nombre: profileRow.nombre,
    email: profileRow.email ?? user.email ?? null,
    rol: profileRow.rol,
    activo: profileRow.activo,
    is_super_admin: isSuperAdmin,
    organization_id: profileRow.organization_id,
    avatar_url: profileRow.avatar_url,
    telefono: profileRow.telefono,
    created_at: profileRow.created_at,
  };

  return {
    userId: user.id,
    email: user.email ?? profileRow.email ?? "",
    profile,
    organization,
    organizationId: organization.id,
    role,
    isSuperAdmin,
    isOrgAdmin,
  };
}

export async function requireTenantContext(
  options: RequireTenantOptions = {},
): Promise<TenantContext> {
  const ctx = await getTenantContext();

  if (!ctx) {
    throw new Error("No autenticado o sin organización asignada.");
  }

  if (ctx.profile.activo === false && !ctx.isSuperAdmin) {
    throw new Error("Tu cuenta ha sido desactivada. Contacta al administrador.");
  }

  if (ctx.organization.status !== "active" && !ctx.isSuperAdmin) {
    throw new Error("La organización se encuentra suspendida.");
  }

  if (options.requireSuperAdmin && !ctx.isSuperAdmin) {
    throw new Error("Se requieren permisos de Super Admin.");
  }

  if (options.requireAdmin && !ctx.isOrgAdmin) {
    throw new Error("Se requieren permisos de administrador.");
  }

  return ctx;
}
