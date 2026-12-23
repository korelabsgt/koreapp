"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronDown,
  LogOut,
  Shield,
} from "lucide-react";
import type { IconNode } from "lucide";
import {
  ArrowUpRight,
  Banknote,
  BellRing,
  Building2,
  Calendar,
  CalendarDays,
  ChartBar,
  ChevronRight,
  ChevronsRight,
  ClipboardList,
  FileSpreadsheet,
  Fingerprint,
  FolderKanban,
  GitBranch,
  Home,
  House,
  Inbox,
  LayoutGrid,
  LogIn,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  TabletSmartphone,
  TrendingUp,
  User as UserNode,
  UserRoundCheck,
  UserRoundPlus,
  Users,
} from "lucide";
import Swal from "sweetalert2";
import VerPerfil from "@/components/(base)/(users)/profile/VerPerfil";
import { useProfile } from "@/components/(base)/(users)/profile/lib/hooks";
import PassKeysModal from "@/components/(base)/layout/modals/PassKeysModal";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { HeaderNotificationsBell } from "@/components/(Kore)/notifications/HeaderNotificationsBell";
import { MorphIconBox } from "@/components/ui/morph-hover-icon";
import { PushNotificationToggle } from "@/components/ui/PushNotificationToggle";
import { cn } from "@/lib/utils";
import { createClient } from "@/utils/supabase/client";

interface MenuProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  user: User | null;
}

type KoreMenuModule = {
  id: string;
  title: string;
  desc: string;
  href: string;
  from: IconNode;
  to: IconNode;
  color: string;
  boxClass: string;
  allowedRoles?: string[];
};

const KORE_MODULES: KoreMenuModule[] = [
  {
    id: "proyectos",
    title: "Proyectos",
    desc: "Fichas, hitos, adjuntos y seguimiento de entrega.",
    href: "/kore/proyectos",
    from: FolderKanban,
    to: ClipboardList,
    color: "#B7494E",
    boxClass:
      "bg-red-50 dark:bg-red-950/45 border-red-200/90 dark:border-red-800/55",
    allowedRoles: ["super", "admin", "proyectos", "member"],
  },
  {
    id: "clientes",
    title: "Clientes",
    desc: "Directorio comercial, NIT, contacto y proyectos.",
    href: "/kore/clientes",
    from: Users,
    to: UserRoundCheck,
    color: "#2563EB",
    boxClass:
      "bg-blue-50 dark:bg-blue-950/45 border-blue-200/90 dark:border-blue-800/55",
    allowedRoles: ["super", "admin", "proyectos", "member"],
  },
  {
    id: "pipeline",
    title: "Pipeline CRM",
    desc: "Oportunidades desde prospecto hasta cierre.",
    href: "/kore/pipeline",
    from: GitBranch,
    to: TrendingUp,
    color: "#D97706",
    boxClass:
      "bg-amber-50 dark:bg-amber-950/45 border-amber-200/90 dark:border-amber-800/55",
    allowedRoles: ["super", "admin", "proyectos", "member"],
  },
  {
    id: "cotizaciones",
    title: "Cotizaciones",
    desc: "Propuestas con ítems, PDF y conversión rápida.",
    href: "/kore/cotizaciones",
    from: FileSpreadsheet,
    to: ClipboardList,
    color: "#6366F1",
    boxClass:
      "bg-indigo-50 dark:bg-indigo-950/45 border-indigo-200/90 dark:border-indigo-800/55",
    allowedRoles: ["super", "admin", "proyectos", "member"],
  },
  {
    id: "finanzas",
    title: "Cobros y Finanzas",
    desc: "Plan de pagos, comprobantes y flujo de caja.",
    href: "/kore/finanzas",
    from: Banknote,
    to: ChartBar,
    color: "#059669",
    boxClass:
      "bg-emerald-50 dark:bg-emerald-950/45 border-emerald-200/90 dark:border-emerald-800/55",
    allowedRoles: ["super", "admin", "finanzas"],
  },
  {
    id: "gastos",
    title: "Gastos",
    desc: "Facturas, deducibles y rentabilidad por proyecto.",
    href: "/kore/gastos",
    from: Receipt,
    to: Banknote,
    color: "#0891B2",
    boxClass:
      "bg-cyan-50 dark:bg-cyan-950/45 border-cyan-200/90 dark:border-cyan-800/55",
    allowedRoles: ["super", "admin", "finanzas"],
  },
  {
    id: "calendario",
    title: "Calendario",
    desc: "Agenda del equipo y fechas clave de entrega.",
    href: "/kore/calendario",
    from: Calendar,
    to: CalendarDays,
    color: "#EC4899",
    boxClass:
      "bg-pink-50 dark:bg-pink-950/45 border-pink-200/90 dark:border-pink-800/55",
    allowedRoles: ["super", "admin", "proyectos", "finanzas", "member"],
  },
  {
    id: "inbox",
    title: "Bandeja de Entrada",
    desc: "Historial persistente de notificaciones por módulo.",
    href: "/kore/inbox",
    from: Inbox,
    to: ClipboardList,
    color: "#71717A",
    boxClass:
      "bg-zinc-100 dark:bg-zinc-800/80 border-zinc-300/90 dark:border-zinc-600/55",
  },
  {
    id: "alertas",
    title: "Preferencias de Alertas",
    desc: "Canales por módulo y suscripciones Web Push.",
    href: "/kore/settings/notifications",
    from: BellRing,
    to: SlidersHorizontal,
    color: "#A855F7",
    boxClass:
      "bg-purple-50 dark:bg-purple-950/45 border-purple-200/90 dark:border-purple-800/55",
  },
];

const ROLE_LABELS: Record<string, string> = {
  super: "Sistemas",
  admin: "Administrador",
  proyectos: "Desarrollador",
  finanzas: "Finanzas",
  member: "Colaborador",
  user: "Usuario",
};

function labelRol(role: string): string {
  return ROLE_LABELS[role.toLowerCase()] ?? role.toUpperCase();
}

function MenuSectionLabel({
  dotClass,
  labelClass,
  children,
}: {
  dotClass: string;
  labelClass?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-3 flex min-w-0 items-center gap-2 px-1">
      <span className={cn("size-2 shrink-0 rounded-full", dotClass)} />
      <span
        className={cn(
          "shrink-0 text-[10px] font-black uppercase tracking-[0.22em]",
          labelClass ?? "text-zinc-500 dark:text-zinc-400",
        )}
      >
        {children}
      </span>
      <span
        className="h-px min-w-6 flex-1 bg-zinc-200 dark:bg-zinc-800"
        aria-hidden
      />
    </div>
  );
}

function MenuAccordionChevron({ open }: { open: boolean }) {
  return (
    <ChevronDown
      className={cn(
        "size-4 shrink-0 text-zinc-500 transition-transform duration-200 dark:text-zinc-400",
        open && "rotate-180",
      )}
    />
  );
}

const MENU_ICON_MAIN = {
  size: 20,
  strokeWidth: 2.25,
  padding: "sm" as const,
};

const MENU_ICON_SUB = {
  size: 18,
  strokeWidth: 2.25,
  padding: "xs" as const,
};

const MENU_CARD_CLASS =
  "overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm dark:border-zinc-700/80 dark:bg-zinc-900";

const MENU_ROW_HOVER_CLASS =
  "transition-colors hover:bg-zinc-50/90 dark:hover:bg-zinc-800/55";

const MENU_TILE_CLASS =
  "border-zinc-200/90 bg-zinc-100 shadow-none dark:border-zinc-600/55 dark:bg-zinc-800";

const MENU_TILE_SUB_CLASS =
  "border-zinc-200/80 bg-zinc-100/95 shadow-none dark:border-zinc-600/50 dark:bg-zinc-800/90";

export default function Menu({ isOpen, setIsOpen, user }: MenuProps) {
  const pathname = usePathname();
  const {
    realRole,
    effectiveRole,
    simulatedRole,
    setSimulatedRole,
    organization,
    profile: contextProfile,
    isSuperAdmin,
    isOrgAdmin,
  } = useUserContext();

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPasskeysOpen, setIsPasskeysOpen] = useState(false);
  const [modulosOpen, setModulosOpen] = useState(true);
  const [cuentaOpen, setCuentaOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);
  const [roleSearch, setRoleSearch] = useState("");
  const roleDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!roleOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        roleDropdownRef.current &&
        !roleDropdownRef.current.contains(event.target as Node)
      ) {
        setRoleOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [roleOpen]);

  const isRoot = pathname === "/kore" || pathname === "/kore/";
  const isSimulating = Boolean(simulatedRole);
  const showAdminSection = isOrgAdmin || isSuperAdmin || ["super", "admin"].includes(effectiveRole);

  const menuTop = "top-[var(--app-header-height,58px)]";
  const menuHeight = "h-[calc(100dvh-var(--app-header-height,58px))]";

  const metadata = user?.user_metadata || {};
  const username =
    metadata.username || user?.email?.split("@")[0] || "Invitado";
  const { profile: fetchedProfile } = useProfile(
    user?.id ?? "",
    isOpen && Boolean(user),
  );
  const displayName =
    fetchedProfile?.nombre ||
    contextProfile?.nombre ||
    metadata.nombre ||
    "Usuario";

  const visibleModules = KORE_MODULES.filter((mod) => {
    if (!mod.allowedRoles) return true;
    return mod.allowedRoles.includes(effectiveRole);
  });

  const closeMenu = () => setIsOpen(false);

  const handleLogout = async () => {
    const isDark = document.documentElement.classList.contains("dark");
    const result = await Swal.fire({
      title: "¿Cerrar sesión?",
      text: "Se cerrará tu sesión actual.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#71717a",
      confirmButtonText: "Sí, salir",
      cancelButtonText: "Cancelar",
      background: isDark ? "#000000" : "#ffffff",
      color: isDark ? "#ffffff" : "#000000",
      heightAuto: false,
      customClass: {
        container: "z-[300]",
      },
    });

    if (!result.isConfirmed) return;

    closeMenu();
    try {
      await createClient().auth.signOut({ scope: "local" });
    } catch {
      /* fallback redirect */
    }
    window.location.replace("/login");
  };

  const isActivePath = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <VerPerfil
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        userId={null}
      />
      <PassKeysModal
        isOpen={isPasskeysOpen}
        onClose={() => setIsPasskeysOpen(false)}
        user={user}
      />

      {isOpen ? (
        <div
          aria-hidden={!isOpen}
          onClick={closeMenu}
          className={cn(
            "fixed bottom-0 left-0 right-0 z-[105] cursor-pointer bg-black/45 backdrop-blur-[2px]",
            menuTop,
          )}
        />
      ) : null}

      <aside
        className={cn(
          "fixed right-0 z-[110] flex w-full flex-col overflow-y-auto border-l border-border/50 bg-zinc-100 text-foreground transition-transform duration-500 sm:w-100 dark:bg-zinc-950",
          menuTop,
          menuHeight,
          isOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none",
        )}
      >
        {user ? (
          <div className="shrink-0 border-b border-border/40 bg-zinc-100 dark:bg-zinc-950">
            <div className="flex w-full items-center justify-between gap-3 px-5 py-3">
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex cursor-pointer items-center gap-2 text-sm font-bold text-primary transition-opacity hover:opacity-80"
              >
                <LogOut className="size-4 shrink-0" strokeWidth={2.25} aria-hidden />
                Cerrar sesión
              </button>
              <div className="flex items-center gap-2">
                <HeaderNotificationsBell onNavigate={closeMenu} />
                <PushNotificationToggle />
              </div>
            </div>

            <div className="px-5 pb-5">
              <div className={cn(MENU_CARD_CLASS, "p-4")}>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Usuario
                    </p>
                    <p className="truncate font-bold leading-tight text-primary">
                      {username}
                    </p>
                  </div>
                  <div className="min-w-0 text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Rol
                    </p>
                    <p className="truncate font-bold uppercase leading-tight text-primary">
                      {labelRol(effectiveRole)}
                      {isSimulating ? (
                        <span className="block text-[9px] font-semibold normal-case tracking-normal text-amber-600 dark:text-amber-400">
                          (simulando)
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="col-span-2 flex min-w-0 items-end justify-between gap-2 border-t border-border/50 pt-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Nombre
                      </p>
                      <p className="truncate font-bold leading-tight text-foreground">
                        {displayName}
                      </p>
                    </div>
                    {organization?.name ? (
                      <span className="shrink-0 rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-primary">
                        {organization.name}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="shrink-0 border-b border-border/40 bg-zinc-100 dark:bg-zinc-950">
            <div className="px-5 py-5">
              <div className={cn(MENU_CARD_CLASS, "p-4")}>
                <div className="flex items-center gap-3">
                  <MorphIconBox
                    from={LogIn}
                    to={ArrowUpRight}
                    size={MENU_ICON_MAIN.size}
                    color="#B7494E"
                    strokeWidth={MENU_ICON_MAIN.strokeWidth}
                    spring="snappy"
                    padding={MENU_ICON_MAIN.padding}
                    boxClassName={cn("shrink-0", MENU_TILE_CLASS)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black uppercase tracking-wide text-foreground">
                      Acceso al sistema
                    </p>
                  </div>
                </div>
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary bg-transparent px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-primary transition-colors hover:bg-primary/10"
                >
                  Iniciar sesión
                  <ArrowRight className="size-4 shrink-0" strokeWidth={2.25} aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-1 flex-col gap-6 px-4 py-6 pb-8">
          {user ? (
            <>
              {/* INICIO */}
              <section>
                <MenuSectionLabel
                  dotClass="bg-primary"
                  labelClass="text-primary"
                >
                  Inicio
                </MenuSectionLabel>
                {isRoot ? (
                  <div className="rounded-2xl border border-primary/30 bg-white p-1.5 shadow-sm dark:border-primary/35 dark:bg-zinc-900">
                    <Link
                      href="/kore"
                      onClick={closeMenu}
                      className="flex items-start gap-3 rounded-xl border border-primary/25 border-l-4 border-l-primary bg-primary/10 px-4 py-3.5"
                    >
                      <MorphIconBox
                        from={Home}
                        to={House}
                        size={MENU_ICON_MAIN.size}
                        color="#B7494E"
                        strokeWidth={MENU_ICON_MAIN.strokeWidth}
                        spring="snappy"
                        padding={MENU_ICON_MAIN.padding}
                        boxClassName={cn("shrink-0", MENU_TILE_CLASS)}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-black uppercase tracking-wide text-primary">
                          Inicio
                        </p>
                        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                          Panel principal y acceso a los módulos del sistema.
                        </p>
                      </div>
                    </Link>
                  </div>
                ) : (
                  <Link
                    href="/kore"
                    onClick={closeMenu}
                    className={cn(
                      MENU_CARD_CLASS,
                      "flex items-start gap-3 px-4 py-3.5",
                      MENU_ROW_HOVER_CLASS,
                    )}
                  >
                    <MorphIconBox
                      from={Home}
                      to={House}
                      size={MENU_ICON_MAIN.size}
                      color="#B7494E"
                      strokeWidth={MENU_ICON_MAIN.strokeWidth}
                      spring="snappy"
                      padding={MENU_ICON_MAIN.padding}
                      boxClassName={cn("shrink-0", MENU_TILE_CLASS)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black uppercase tracking-wide text-foreground">
                        Inicio
                      </p>
                      <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                        Panel principal y acceso a los módulos del sistema.
                      </p>
                    </div>
                  </Link>
                )}
              </section>

              {/* MÓDULOS */}
              {visibleModules.length > 0 ? (
                <section>
                  <MenuSectionLabel
                    dotClass="bg-primary"
                    labelClass="text-primary"
                  >
                    Módulos
                  </MenuSectionLabel>
                  <div className={MENU_CARD_CLASS}>
                    <button
                      type="button"
                      onClick={() => setModulosOpen((v) => !v)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left",
                        MENU_ROW_HOVER_CLASS,
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <MorphIconBox
                          from={FolderKanban}
                          to={LayoutGrid}
                          size={MENU_ICON_MAIN.size}
                          color="#B7494E"
                          strokeWidth={MENU_ICON_MAIN.strokeWidth}
                          spring="snappy"
                          padding={MENU_ICON_MAIN.padding}
                          boxClassName={cn("shrink-0", MENU_TILE_CLASS)}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-black uppercase tracking-wide text-foreground">
                            {organization?.name || "KORE BMS"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            Módulos de negocio del sistema.
                          </p>
                        </div>
                      </div>
                      <MenuAccordionChevron open={modulosOpen} />
                    </button>

                    {modulosOpen ? (
                      <div className="border-t border-zinc-200/90 dark:border-zinc-800">
                        {visibleModules.map((mod) => {
                          const active = isActivePath(mod.href);
                          return (
                            <Link
                              key={mod.id}
                              href={mod.href}
                              onClick={closeMenu}
                              className={cn(
                                "flex items-center gap-3 border-t border-zinc-200/80 px-4 py-3 first:border-t-0 dark:border-zinc-800",
                                MENU_ROW_HOVER_CLASS,
                                active &&
                                  "border-l-4 border-l-primary bg-primary/10",
                              )}
                            >
                              <MorphIconBox
                                from={mod.from}
                                to={mod.to}
                                size={MENU_ICON_SUB.size}
                                color={mod.color}
                                strokeWidth={MENU_ICON_SUB.strokeWidth}
                                spring="snappy"
                                padding={MENU_ICON_SUB.padding}
                                boxClassName={cn("shrink-0 border", mod.boxClass)}
                              />
                              <div className="min-w-0 flex-1">
                                <p
                                  className={cn(
                                    "text-sm font-bold",
                                    active ? "text-primary" : "text-foreground",
                                  )}
                                >
                                  {mod.title}
                                </p>
                                <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                  {mod.desc}
                                </p>
                              </div>
                              <MorphIconBox
                                from={ChevronRight}
                                to={ChevronsRight}
                                size={16}
                                color="#B7494E"
                                strokeWidth={2}
                                spring="snappy"
                                padding="xs"
                                boxClassName={cn(
                                  "shrink-0 opacity-75",
                                  MENU_TILE_SUB_CLASS,
                                )}
                              />
                            </Link>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}

              {/* MI CUENTA */}
              <section>
                <MenuSectionLabel
                  dotClass="bg-purple-500"
                  labelClass="text-purple-600 dark:text-purple-400"
                >
                  Mi Cuenta
                </MenuSectionLabel>
                <div
                  className={cn(
                    MENU_CARD_CLASS,
                    "border-purple-200/70 dark:border-purple-500/25",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setCuentaOpen((v) => !v)}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left",
                      MENU_ROW_HOVER_CLASS,
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <MorphIconBox
                        from={UserNode}
                        to={UserRoundPlus}
                        size={MENU_ICON_MAIN.size}
                        color="#A855F7"
                        strokeWidth={MENU_ICON_MAIN.strokeWidth}
                        spring="snappy"
                        padding={MENU_ICON_MAIN.padding}
                        boxClassName={cn("shrink-0", MENU_TILE_CLASS)}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-black uppercase tracking-wide text-foreground">
                          Mi Perfil y Ajustes
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Opciones de cuenta y seguridad.
                        </p>
                      </div>
                    </div>
                    <MenuAccordionChevron open={cuentaOpen} />
                  </button>

                  {cuentaOpen ? (
                    <div className="border-t border-zinc-200/90 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileOpen(true);
                          closeMenu();
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left",
                          MENU_ROW_HOVER_CLASS,
                        )}
                      >
                        <MorphIconBox
                          from={UserNode}
                          to={UserRoundPlus}
                          size={MENU_ICON_SUB.size}
                          color="#A855F7"
                          strokeWidth={MENU_ICON_SUB.strokeWidth}
                          spring="snappy"
                          padding={MENU_ICON_SUB.padding}
                          boxClassName={cn("shrink-0", MENU_TILE_SUB_CLASS)}
                        />
                        <div>
                          <p className="text-sm font-bold text-foreground">
                            Mi Perfil
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Datos personales y credenciales.
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsPasskeysOpen(true);
                          closeMenu();
                        }}
                        className={cn(
                          "flex w-full cursor-pointer items-center gap-3 border-t border-zinc-200/90 px-4 py-3 text-left dark:border-zinc-800",
                          MENU_ROW_HOVER_CLASS,
                        )}
                      >
                        <MorphIconBox
                          from={Fingerprint}
                          to={ShieldAlert}
                          size={MENU_ICON_SUB.size}
                          color="#10B981"
                          strokeWidth={MENU_ICON_SUB.strokeWidth}
                          spring="snappy"
                          padding={MENU_ICON_SUB.padding}
                          boxClassName={cn("shrink-0", MENU_TILE_SUB_CLASS)}
                        />
                        <div>
                          <p className="text-sm font-bold text-foreground">
                            Ingreso Seguro
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Passkeys y acceso sin contraseña.
                          </p>
                        </div>
                      </button>
                    </div>
                  ) : null}
                </div>
              </section>

              {/* ADMINISTRACIÓN */}
              {showAdminSection ? (
                <section>
                  <MenuSectionLabel
                    dotClass="bg-primary"
                    labelClass="text-primary"
                  >
                    Administración
                  </MenuSectionLabel>
                  <div
                    className={cn(
                      MENU_CARD_CLASS,
                      "border-primary/25 dark:border-primary/35",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setAdminOpen((v) => !v)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left",
                        MENU_ROW_HOVER_CLASS,
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <MorphIconBox
                          from={Settings}
                          to={SlidersHorizontal}
                          size={MENU_ICON_MAIN.size}
                          color="#B7494E"
                          strokeWidth={MENU_ICON_MAIN.strokeWidth}
                          spring="snappy"
                          padding={MENU_ICON_MAIN.padding}
                          boxClassName={cn("shrink-0", MENU_TILE_CLASS)}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-black uppercase tracking-wide text-foreground">
                            Ajustes Administrador
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Panel de administración del sistema.
                          </p>
                        </div>
                      </div>
                      <MenuAccordionChevron open={adminOpen} />
                    </button>

                    {adminOpen ? (
                      <div className="border-t border-zinc-200/90 dark:border-zinc-800">
                        {isSuperAdmin ? (
                          <Link
                            href="/kore/admin/organizations"
                            onClick={closeMenu}
                            className={cn(
                              "flex items-center gap-3 px-4 py-3",
                              MENU_ROW_HOVER_CLASS,
                              isActivePath("/kore/admin/organizations") &&
                                "border-l-4 border-l-primary bg-primary/10",
                            )}
                          >
                            <MorphIconBox
                              from={ShieldCheck}
                              to={Building2}
                              size={MENU_ICON_SUB.size}
                              color="#B7494E"
                              strokeWidth={MENU_ICON_SUB.strokeWidth}
                              spring="snappy"
                              padding={MENU_ICON_SUB.padding}
                              boxClassName={cn(
                                "shrink-0 border border-red-200/90 bg-red-50 dark:border-red-800/55 dark:bg-red-950/45",
                              )}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-foreground">
                                Organizaciones
                              </p>
                              <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                Empresas, logos, colores y accesos.
                              </p>
                            </div>
                          </Link>
                        ) : null}

                        {isOrgAdmin ? (
                          <Link
                            href="/kore/settings/users"
                            onClick={closeMenu}
                            className={cn(
                              "flex items-center gap-3 border-t border-zinc-200/80 px-4 py-3 dark:border-zinc-800",
                              MENU_ROW_HOVER_CLASS,
                              isActivePath("/kore/settings/users") &&
                                "border-l-4 border-l-primary bg-primary/10",
                            )}
                          >
                            <MorphIconBox
                              from={Users}
                              to={UserRoundPlus}
                              size={MENU_ICON_SUB.size}
                              color="#A855F7"
                              strokeWidth={MENU_ICON_SUB.strokeWidth}
                              spring="snappy"
                              padding={MENU_ICON_SUB.padding}
                              boxClassName="shrink-0 border border-purple-200/90 bg-purple-50 dark:border-purple-700/55 dark:bg-purple-950/45"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-foreground">
                                Usuarios de la Empresa
                              </p>
                              <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                Altas, roles y estado por organización.
                              </p>
                            </div>
                          </Link>
                        ) : null}

                        {[
                          {
                            href: "/kore/admin",
                            exact: true,
                            title: "Panel Admin",
                            desc: "Estructura jerárquica institucional.",
                            from: Building2,
                            to: SlidersHorizontal,
                            color: "#0EA5E9",
                            boxClass:
                              "border-sky-200/90 bg-sky-50 dark:border-sky-800/55 dark:bg-sky-950/45",
                          },
                          {
                            href: "/kore/admin/dispositivos",
                            title: "Dispositivos",
                            desc: "Autorizar o rechazar acceso por dispositivo.",
                            from: Smartphone,
                            to: TabletSmartphone,
                            color: "#F59E0B",
                            boxClass:
                              "border-amber-200/90 bg-amber-50 dark:border-amber-700/55 dark:bg-amber-950/45",
                          },
                          {
                            href: "/kore/admin/usuarios",
                            title: "Usuarios",
                            desc: "Cuentas, roles y permisos.",
                            from: Users,
                            to: UserRoundPlus,
                            color: "#A855F7",
                            boxClass:
                              "border-purple-200/90 bg-purple-50 dark:border-purple-700/55 dark:bg-purple-950/45",
                          },
                          {
                            href: "/kore/admin/configuraciones",
                            title: "Configuraciones",
                            desc: "Ajustes generales y seguridad.",
                            from: Settings,
                            to: SlidersHorizontal,
                            color: "#B7494E",
                            boxClass:
                              "border-red-200/90 bg-red-50 dark:border-red-800/55 dark:bg-red-950/45",
                          },
                        ].map((item) => {
                          const active = item.exact
                            ? pathname === item.href || pathname === `${item.href}/`
                            : isActivePath(item.href);
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={closeMenu}
                              className={cn(
                                "flex items-center gap-3 border-t border-zinc-200/80 px-4 py-3 dark:border-zinc-800",
                                MENU_ROW_HOVER_CLASS,
                                active &&
                                  "border-l-4 border-l-primary bg-primary/10",
                              )}
                            >
                              <MorphIconBox
                                from={item.from}
                                to={item.to}
                                size={MENU_ICON_SUB.size}
                                color={item.color}
                                strokeWidth={MENU_ICON_SUB.strokeWidth}
                                spring="snappy"
                                padding={MENU_ICON_SUB.padding}
                                boxClassName={cn("shrink-0 border", item.boxClass)}
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-foreground">
                                  {item.title}
                                </p>
                                <p className="line-clamp-1 text-[11px] text-muted-foreground">
                                  {item.desc}
                                </p>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </section>
              ) : null}

              {/* SIMULADOR DE ROL (SUPER) */}
              {realRole === "super" ? (
                <div ref={roleDropdownRef} className="relative">
                  {roleOpen ? (
                    <div className="absolute bottom-full left-0 right-0 z-50 mb-2 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                      <div className="border-b border-zinc-200/80 p-2 dark:border-zinc-800">
                        <input
                          type="search"
                          value={roleSearch}
                          onChange={(e) => setRoleSearch(e.target.value)}
                          placeholder="Buscar rol..."
                          autoFocus
                          className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 px-3 text-xs font-medium text-foreground outline-none placeholder:text-zinc-400 focus:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-800/70 dark:focus:border-zinc-500"
                        />
                      </div>
                      <div className="max-h-60 overflow-y-auto p-1.5">
                        {[
                          {
                            value: "",
                            label: `Restablecer — ${labelRol(realRole)}`,
                          },
                          {
                            value: "admin",
                            label: `Simular: ${labelRol("admin")}`,
                          },
                          {
                            value: "proyectos",
                            label: `Simular: ${labelRol("proyectos")}`,
                          },
                          {
                            value: "finanzas",
                            label: `Simular: ${labelRol("finanzas")}`,
                          },
                          {
                            value: "user",
                            label: `Simular: ${labelRol("user")}`,
                          },
                        ]
                          .filter((opt) =>
                            opt.label
                              .toLowerCase()
                              .includes(roleSearch.trim().toLowerCase()),
                          )
                          .map((option) => {
                            const active = (simulatedRole || "") === option.value;
                            return (
                              <button
                                key={option.value || "real"}
                                type="button"
                                onClick={() => {
                                  setSimulatedRole(option.value || null);
                                  setRoleSearch("");
                                  setRoleOpen(false);
                                }}
                                className={cn(
                                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors",
                                  active
                                    ? "bg-zinc-100 font-bold text-foreground dark:bg-zinc-800"
                                    : "font-medium text-zinc-700 hover:bg-zinc-100/80 dark:text-zinc-200 dark:hover:bg-zinc-800/60",
                                )}
                              >
                                <span className="truncate">{option.label}</span>
                                {active ? (
                                  <Check className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                                ) : null}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  ) : null}

                  <div
                    className={cn(
                      MENU_CARD_CLASS,
                      "border-amber-200/80 dark:border-amber-500/30",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setRoleOpen((v) => !v);
                        setRoleSearch("");
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left",
                        MENU_ROW_HOVER_CLASS,
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200/90 bg-zinc-100 dark:border-zinc-600/55 dark:bg-zinc-800">
                          <Shield className="size-5 text-amber-600 dark:text-amber-400" />
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-bold uppercase text-foreground">
                            {isSimulating
                              ? `Simulando: ${labelRol(effectiveRole)}`
                              : labelRol(realRole)}
                          </span>
                          <span className="block truncate text-[11px] font-medium text-muted-foreground">
                            Rol Real: {labelRol(realRole)}
                          </span>
                        </div>
                      </div>
                      <MenuAccordionChevron open={roleOpen} />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}
