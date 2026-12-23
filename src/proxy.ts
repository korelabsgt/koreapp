import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/proxy";

export async function proxy(request: NextRequest) {
  const { supabase, response } = createClient(request);

  // Nunca redirigir peticiones de Server Actions (evita "An unexpected response was received from the server")
  if (request.headers.has("next-action")) {
    return response;
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const pathname = request.nextUrl.pathname;

  const protectedPrefixes = [
    "/kore",
    "/clients",
    "/pipeline",
    "/quotes",
    "/projects",
    "/finance",
    "/expenses",
    "/inbox",
    "/settings",
    "/admin",
  ];
  const isProtected = protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user) {
    let settings: { require_device_authorization?: boolean | null } | null = null;
    let profile: {
      rol?: string | null;
      activo?: boolean | null;
      is_super_admin?: boolean | null;
      organization_id?: string | null;
      organizations?: { status?: string } | Array<{ status?: string }> | null;
    } | null = null;

    try {
      const [settingsRes, profileRes] = await Promise.all([
        supabase
          .from("app_settings")
          .select("require_device_authorization")
          .limit(1)
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("rol, activo, is_super_admin, organization_id, organizations(status)")
          .eq("id", user.id)
          .maybeSingle(),
      ]);
      settings = settingsRes.data;
      profile = profileRes.data;
    } catch (err) {
      console.error("Error leyendo contexto en proxy:", err);
    }

    const requireAuth = settings?.require_device_authorization ?? false;
    const metadata = user.user_metadata || {};
    const realRole = String(profile?.rol || metadata.rol || user.role || "user").toLowerCase();
    const isSuperAdmin = Boolean(profile?.is_super_admin || realRole === "super");
    const isAdmin = isSuperAdmin || realRole === "admin";
    const orgRaw = (profile as { organizations?: { status?: string } | Array<{ status?: string }> | null } | null)
      ?.organizations;
    const orgStatus = Array.isArray(orgRaw) ? orgRaw[0]?.status : orgRaw?.status;

    if (pathname === "/esperando-acceso") {
      if (!requireAuth || isAdmin) {
        const url = request.nextUrl.clone();
        url.pathname = "/kore";
        return NextResponse.redirect(url);
      }

      const userAgent = request.headers.get("user-agent") || "Desconocido";
      const { data: device } = await supabase
        .from("authorized_devices")
        .select("is_authorized")
        .eq("user_id", user.id)
        .eq("browser_fingerprint", userAgent)
        .maybeSingle();

      if (device?.is_authorized) {
        const url = request.nextUrl.clone();
        url.pathname = "/kore";
        return NextResponse.redirect(url);
      }
    }

    if (pathname === "/login") {
      const url = request.nextUrl.clone();
      url.pathname = "/kore";
      return NextResponse.redirect(url);
    }

    if (isProtected) {
      if (profile && (profile.activo === false || orgStatus === "suspended") && !isSuperAdmin) {
        const url = request.nextUrl.clone();
        url.pathname = "/sin-acceso";
        return NextResponse.redirect(url);
      }

      if (
        (pathname.startsWith("/kore/admin/organizations") ||
          pathname.startsWith("/admin/organizations")) &&
        !isSuperAdmin
      ) {
        const url = request.nextUrl.clone();
        url.pathname = "/sin-acceso";
        return NextResponse.redirect(url);
      }

      if (
        (pathname.startsWith("/kore/admin") ||
          pathname.startsWith("/kore/settings/users") ||
          pathname.startsWith("/settings/users")) &&
        !isAdmin
      ) {
        const url = request.nextUrl.clone();
        url.pathname = "/sin-acceso";
        return NextResponse.redirect(url);
      }

      if (requireAuth && !isAdmin) {
        const userAgent = request.headers.get("user-agent") || "Desconocido";
        const { data: device } = await supabase
          .from("authorized_devices")
          .select("is_authorized")
          .eq("user_id", user.id)
          .eq("browser_fingerprint", userAgent)
          .maybeSingle();

        if (!device?.is_authorized) {
          const url = request.nextUrl.clone();
          url.pathname = "/esperando-acceso";
          return NextResponse.redirect(url);
        }
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|csv|xlsx|woff|woff2|tff|otf|js|css)$).*)",
  ],
};
