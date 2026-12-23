"use client";

import Link from "next/link";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import {
  getProyectoPathSegment,
  getProyectoQrPath,
  getProyectoVerPath,
  matchProyectoFromPathSegment,
} from "@/components/(Kore)/proyectos/lib/helpers";
import {
  useProyectos,
  useUpdateProyectoOtrosCampos,
} from "@/components/(Kore)/proyectos/lib/hooks";
import {
  OtrosCamposProyecto,
  Proyecto,
} from "@/components/(Kore)/proyectos/lib/zod";
import { ArrowLeft, Download, QrCode, RefreshCw } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { QRCode } from "react-qrcode-logo";

function getAccessFieldsFromProyecto(proyecto: Proyecto) {
  const otros: OtrosCamposProyecto = proyecto.otros_campos || {};
  let savedUrl = (otros.url_acceso as string) || "";
  if (
    savedUrl === "https://koreapp.vercel.app/login" ||
    (typeof window !== "undefined" &&
      savedUrl === `${window.location.origin}/login`)
  ) {
    savedUrl = "";
  }
  return {
    usuarioAcceso: (otros.usuario_acceso as string) || "",
    passAcceso: (otros.pass_acceso as string) || "",
    urlAcceso: savedUrl,
  };
}

function QRProyectoContent({ proyecto }: { proyecto: Proyecto }) {
  const updateOtrosCamposMutation = useUpdateProyectoOtrosCampos();
  const canvasRef = useRef<HTMLDivElement>(null);
  const initialAccess = getAccessFieldsFromProyecto(proyecto);
  const [usuarioAcceso, setUsuarioAcceso] = useState(initialAccess.usuarioAcceso);
  const [passAcceso, setPassAcceso] = useState(initialAccess.passAcceso);
  const [urlAcceso, setUrlAcceso] = useState(initialAccess.urlAcceso);
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    setSaving(true);

    updateOtrosCamposMutation.mutate(
      {
        id: proyecto.id,
        otrosCampos: {
          usuario_acceso: usuarioAcceso.trim(),
          pass_acceso: passAcceso.trim(),
          url_acceso: urlAcceso.trim(),
        },
      },
      {
        onSuccess: () => {
          setSaving(false);
        },
        onError: () => {
          setSaving(false);
        },
      },
    );
  };

  const code = proyecto.id.replace(/-/g, "").slice(0, 6).toUpperCase();
  const shortCode = code.slice(0, 3) + "-" + code.slice(3, 6);
  const qrValue = urlAcceso;

  const handleDownload = () => {
    const canvas = canvasRef.current?.querySelector("canvas");
    if (!canvas) return;

    const padding = 32;
    const labelH = 80;
    const finalCanvas = document.createElement("canvas");
    finalCanvas.width = canvas.width + padding * 2;
    finalCanvas.height = canvas.height + padding * 2 + labelH;

    const ctx = finalCanvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);

    ctx.strokeStyle = "#B7494E";
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, finalCanvas.width - 16, finalCanvas.height - 16);

    ctx.fillStyle = "#B7494E";
    ctx.font = "bold 20px helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KORE", finalCanvas.width / 2, 36);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "10px helvetica, sans-serif";
    ctx.fillText("SISTEMA INTEGRAL DE GESTIÓN", finalCanvas.width / 2, 52);

    ctx.drawImage(canvas, padding, padding + 60);

    const infoY = padding + 60 + canvas.height + 16;
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px helvetica, sans-serif";
    ctx.fillText(proyecto.nombre, finalCanvas.width / 2, infoY);

    ctx.fillStyle = "#71717a";
    ctx.font = "10px helvetica, sans-serif";
    ctx.fillText(
      `${proyecto.cliente_nombre || "N/A"}`,
      finalCanvas.width / 2,
      infoY + 18,
    );

    const link = document.createElement("a");
    link.download = `qr-${shortCode}.png`;
    link.href = finalCanvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-3 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6">
      <title>{`Código QR: ${proyecto.nombre} | KOREapp`}</title>

      {/* HEADER SECTION */}
      <div className="flex flex-col items-start justify-between gap-4 px-2 sm:flex-row sm:items-center md:px-1">
        <div className="space-y-1">
          <Link
            href={getProyectoVerPath(proyecto)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </Link>
          <h1 className="text-xl font-black uppercase tracking-tight sm:text-3xl">
            Código <span className="text-primary">QR</span>
          </h1>
          <p className="text-xs font-black uppercase tracking-wider text-zinc-600 dark:text-zinc-400 sm:text-sm">
            {proyecto.nombre}
          </p>
        </div>
      </div>

      {/* 2-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-8 items-start">
        {/* Left Column: QR and Download Action */}
        <div className="flex flex-col items-center gap-4">
          <div
            ref={canvasRef}
            className="p-6 bg-white rounded-3xl shrink-0 border border-zinc-200 dark:border-zinc-800 shadow-xl animate-fade-in flex items-center justify-center w-full"
          >
            <div className="w-full max-w-[280px] aspect-square flex items-center justify-center">
              {qrValue ? (
                <QRCode
                  value={qrValue}
                  size={280}
                  bgColor="#ffffff"
                  fgColor="#09090b"
                  ecLevel="H"
                  qrStyle="dots"
                  logoImage="/kore/kore.png"
                  logoWidth={96}
                  logoHeight={54}
                  logoPadding={5}
                  logoPaddingStyle="square"
                  removeQrCodeBehindLogo={true}
                  eyeRadius={10}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center gap-4 w-full h-full">
                  <QrCode className="w-16 h-16 text-slate-200 dark:text-zinc-800" />
                  <p className="text-sm font-bold text-slate-400 dark:text-zinc-500 max-w-[200px]">
                    Coloca una URL de acceso para generar el código QR
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Configuration and Project Info */}
        <div className="space-y-6">
          {/* Configuración Acceso Cliente Card */}
          <div className="rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900 p-5 sm:p-6 space-y-4">
            <h3 className="text-[10px] sm:text-xs font-black text-[#B7494E] uppercase tracking-widest border-b border-zinc-200 dark:border-zinc-800/80 pb-1.5">
              Configurar Acceso Cliente
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1 text-left">
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">
                  Usuario
                </label>
                <input
                  type="text"
                  placeholder=""
                  value={usuarioAcceso}
                  onChange={(e) => setUsuarioAcceso(e.target.value)}
                  className="w-full bg-background dark:bg-zinc-950 border border-border dark:border-white/10 rounded-xl px-3 py-2 text-xs text-foreground dark:text-white focus:border-[#B7494E]/50 outline-none transition-all"
                />
              </div>

              <div className="flex flex-col gap-1 text-left">
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">
                  Contraseña
                </label>
                <input
                  type="text"
                  placeholder=""
                  value={passAcceso}
                  onChange={(e) => setPassAcceso(e.target.value)}
                  className="w-full bg-background dark:bg-zinc-950 border border-border dark:border-white/10 rounded-xl px-3 py-2 text-xs text-foreground dark:text-white focus:border-[#B7494E]/50 outline-none transition-all"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1 text-left">
              <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider">
                URL de Acceso
              </label>
              <input
                type="text"
                placeholder=""
                value={urlAcceso}
                onChange={(e) => setUrlAcceso(e.target.value)}
                className="w-full bg-background dark:bg-zinc-950 border border-border dark:border-white/10 rounded-xl px-3 py-2 text-xs text-foreground dark:text-white focus:border-[#B7494E]/50 outline-none transition-all"
              />
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#B7494E]/10 hover:bg-[#B7494E]/20 text-[#B7494E] font-black text-[10px] tracking-widest uppercase border border-[#B7494E]/20 hover:border-[#B7494E]/30 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Guardando..." : "Guardar Credenciales"}
            </button>
          </div>

          {/* Información del Proyecto Card */}
          <div className="rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900 p-5 sm:p-6 space-y-3">
            <h3 className="text-[10px] sm:text-xs font-black text-celeste-kore uppercase tracking-widest border-b border-zinc-200 dark:border-zinc-800/80 pb-1.5">
              Información del Proyecto
            </h3>

            <div className="grid grid-cols-1 gap-4">
              <div className="flex flex-col items-start gap-0.5 px-4 py-2.5 rounded-xl bg-muted/20 dark:bg-white/5 border border-border dark:border-white/10 text-left">
                <span className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">
                  Cliente
                </span>
                <span className="text-xs font-bold text-foreground dark:text-white break-words w-full">
                  {proyecto.cliente_nombre || "N/A"}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={handleDownload}
            disabled={!qrValue}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#B7494E] hover:bg-[#B7494E]/90 text-white font-black text-sm tracking-wider transition-all active:scale-[0.98] shadow-lg shadow-[#B7494E]/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download size={16} />
            DESCARGAR QR
          </button>
        </div>
      </div>
    </div>
  );
}

export function QRProyectoView() {
  const params = useParams();
  const pathSegment =
    typeof params?.proyecto === "string" ? params.proyecto : null;
  const router = useRouter();
  const { data: proyectos, isLoading: loadingProyectos } = useProyectos();
  const { effectiveRole } = useUserContext();

  const proyecto = useMemo(() => {
    if (!proyectos || !pathSegment) return null;
    const preferredId =
      typeof window !== "undefined"
        ? sessionStorage.getItem("selectedProyectoId")
        : null;
    return matchProyectoFromPathSegment(proyectos, pathSegment, preferredId);
  }, [pathSegment, proyectos]);

  const notFound = Boolean(proyectos && pathSegment && !proyecto);

  useEffect(() => {
    if (!["super", "admin", "proyectos"].includes(effectiveRole)) {
      router.replace("/kore");
    }
  }, [effectiveRole, router]);

  useEffect(() => {
    if (!pathSegment) {
      router.replace("/kore/proyectos");
    }
  }, [pathSegment, router]);

  useEffect(() => {
    if (!proyecto || !pathSegment) return;

    sessionStorage.setItem("selectedProyectoId", proyecto.id);
    const canonicalSegment = getProyectoPathSegment(proyecto);
    if (pathSegment !== canonicalSegment) {
      router.replace(getProyectoQrPath(proyecto));
    }
  }, [pathSegment, proyecto, router]);

  const loading =
    !!pathSegment && (loadingProyectos || (!proyectos && !notFound));

  if (loading && !notFound) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 pt-32 md:p-8 md:pt-24">
        <div className="flex flex-col items-center gap-4 text-muted-foreground">
          <RefreshCw size={32} className="animate-spin text-celeste-kore" />
          <p className="text-sm font-bold uppercase tracking-widest">
            Cargando código QR…
          </p>
        </div>
      </div>
    );
  }

  if (notFound || !proyecto) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 pt-32 md:p-8 md:pt-24">
        <div className="text-center space-y-3">
          <p className="text-lg font-black text-foreground">
            Proyecto no encontrado
          </p>
          <p className="text-sm text-muted-foreground">
            El proyecto solicitado no existe o fue eliminado.
          </p>
        </div>
      </div>
    );
  }

  return <QRProyectoContent key={proyecto.id} proyecto={proyecto} />;
}
