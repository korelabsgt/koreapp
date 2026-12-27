"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { BreadcrumbNav } from "@/components/ui/breadcrumb-nav";
import { MorphIcon } from "morphicons/react";
import { EllipsisVertical, X, RefreshCw, RotateCw } from "lucide";
import Menu from "./Menu";
import { getPendingDevicesCount } from "@/components/(Kore)/admin/lib/actions";
import { createPortal } from "react-dom";
import AnimacionLogoKore from "@/components/(Kore)/logo/AnimacionLogoKore";
import { MaintenanceAlertBar } from "@/components/(base)/layout/MaintenanceAlertBar";

export default function Header() {
  const { user, organization, isOrgAdmin } = useUserContext();
  const [isOpen, setIsOpen] = useState(false);
  const [pendingDevices, setPendingDevices] = useState(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [refreshHovered, setRefreshHovered] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const pathname = usePathname();
  const isRoot = pathname === "/kore";

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const sync = () => {
      document.documentElement.style.setProperty(
        "--app-header-height",
        `${el.offsetHeight}px`,
      );
      const visible = Math.max(0, Math.round(el.getBoundingClientRect().bottom));
      document.documentElement.style.setProperty(
        "--app-header-visible-height",
        `${visible}px`,
      );
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      document.documentElement.style.removeProperty("--app-header-height");
      document.documentElement.style.removeProperty("--app-header-visible-height");
    };
  }, [pathname, isRoot, user]);

  const canManage = isOrgAdmin;
  const logoSrc =
    organization?.logo_signed_url ||
    (organization?.logo_url &&
    (organization.logo_url.startsWith("http") ||
      organization.logo_url.startsWith("/"))
      ? organization.logo_url
      : "/kore/kore.png");
  const orgName = organization?.name || "KORE";
  const isDefaultBrand = orgName.toLowerCase() === "kore" && logoSrc === "/kore/kore.png";

  useEffect(() => {
    const init = async () => {
      setMounted(true);
      if (!canManage) return;
      const c = await getPendingDevicesCount();
      setPendingDevices(c ?? 0);
    };
    init();
  }, [canManage]);

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsFullScreen(true);
  };

  if (!user) return null;

  return (
    <>
      <header ref={headerRef} className="relative z-[100] w-full border-b border-border/20 bg-transparent">
        <div className="mx-auto flex flex-col px-4 pt-2 pb-1 md:px-8 md:pb-1.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center">
              <Link
                href={user ? "/kore" : "/"}
                onClick={handleLogoClick}
                className="group flex shrink-0 cursor-pointer items-center"
              >
                <motion.img
                  src={logoSrc}
                  alt={orgName}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-8 w-auto origin-left object-contain transition-transform duration-300 group-hover:scale-105 md:h-10"
                />
                {!isDefaultBrand ? (
                  <span className="ml-2.5 hidden text-sm font-black uppercase tracking-tight text-foreground sm:inline">
                    {orgName}
                  </span>
                ) : null}
              </Link>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                id="refresh-btn"
                type="button"
                aria-label="Recargar"
                onClick={() => window.location.reload()}
                onMouseEnter={() => setRefreshHovered(true)}
                onMouseLeave={() => setRefreshHovered(false)}
                className="flex items-center justify-center text-white hover:text-celeste-kore cursor-pointer transition-colors active:scale-95"
              >
                <MorphIcon
                  icon={refreshHovered ? RotateCw : RefreshCw}
                  size={26}
                  strokeWidth={2}
                  spring="snappy"
                />
              </button>
              <div className="relative ml-2">
                <button
                  type="button"
                  aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
                  onClick={() => setIsOpen(!isOpen)}
                  className="flex items-center justify-center text-foreground hover:text-foreground/80 cursor-pointer transition-colors active:scale-95"
                >
                  <MorphIcon
                    icon={isOpen ? X : EllipsisVertical}
                    size={28}
                    strokeWidth={2.25}
                    spring="snappy"
                  />
                </button>
                {!isOpen && canManage && pendingDevices > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-celeste-kore text-[10px] font-bold text-white animate-pulse pointer-events-none">
                    {pendingDevices}
                  </span>
                )}
              </div>
            </div>
          </div>

          {mounted && user && pathname.startsWith("/kore") ? (
            <div className="min-w-0 w-full py-1.5 md:py-0 md:pb-0.5 md:pt-1">
              <BreadcrumbNav />
            </div>
          ) : null}
        </div>
      </header>

      <Menu isOpen={isOpen} setIsOpen={setIsOpen} user={user} />

      {/* Maintenance alert bar: shows below header on proyectos pages when billing is due within 5 days */}
      {user && <MaintenanceAlertBar />}

      {mounted && createPortal(
        <AnimacionLogoKore isOpen={isFullScreen} onClose={() => setIsFullScreen(false)} />,
        document.body
      )}
    </>
  );
}
