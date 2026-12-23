"use client";

import { useState, useEffect, useActionState, useCallback } from "react";
import { login, getPublicAppSettings, type ActionState } from "./actions";
import { getPasskeyOptions, verifyPasskey } from "./passkeys/passkeys-actions";
import { startAuthentication } from "@simplewebauthn/browser";
import { MagicCard } from "@/components/ui/magic-card";
import { MorphIcon } from "morphicons/react";
import { Eye, EyeOff, LogIn as LogInIcon, ArrowRight } from "lucide";
import { Fingerprint, ScanFace, KeyRound, ArrowBigUpDash } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "next-themes";
import Swal from "sweetalert2";


export default function LogIn() {
  const [mounted, setMounted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isPasskeyPending, setIsPasskeyPending] = useState<boolean>(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [isPasskeysEnabled, setIsPasskeysEnabled] = useState<boolean>(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);
  const [loginHovered, setLoginHovered] = useState(false);
  const { theme } = useTheme();

  const handleKeyUpDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    setIsCapsLockOn(e.getModifierState("CapsLock"));
  };

  const [state, formAction, isPending] = useActionState<ActionState, FormData>(
    login,
    null,
  );

  const showError = useCallback(
    (message: string) => {
      const isDark = theme === "dark";
      Swal.fire({
        icon: "error",
        title: "Error de Acceso",
        text: message,
        background: isDark ? "#09090b" : "#ffffff",
        color: isDark ? "#ffffff" : "#09090b",
        confirmButtonColor: "#ea580c",
        customClass: {
          popup: cn(
            "rounded-3xl border backdrop-blur-xl transition-colors duration-300",
            isDark ? "border-white/10 shadow-2xl" : "border-black/10 shadow-lg",
          ),
        },
      });
    },
    [theme],
  );

  useEffect(() => {
    setMounted(true);
    getPublicAppSettings()
      .then((settings) => {
        const passkeysEnabled = settings?.enable_passkeys ?? false;
        const hasLocalPasskey = localStorage.getItem("cermad-device-passkey-enabled") === "true";

        const shouldShowPasskeys = passkeysEnabled && hasLocalPasskey;
        setIsPasskeysEnabled(shouldShowPasskeys);
        if (!shouldShowPasskeys) {
          setShowCredentials(true);
        }
        setIsLoadingSettings(false);
      })
      .catch(() => {
        setIsPasskeysEnabled(false);
        setShowCredentials(true);
        setIsLoadingSettings(false);
      });
  }, []);

  useEffect(() => {
    if (state?.success) {
      window.location.href = "/kore";
    } else if (state?.message === "DEVICE_LIMIT") {
      window.location.href = "/esperando-acceso?reason=limit";
    } else if (state?.message === "DEVICE_PENDING") {
      window.location.href = "/esperando-acceso";
    } else if (state?.message) {
      showError(state.message);
    }
  }, [state, showError]);

  const handlePasskeyLogin = async () => {
    setIsPasskeyPending(true);
    try {
      const options = await getPasskeyOptions();
      const asseResp = await startAuthentication({ optionsJSON: options });
      const verification = await verifyPasskey(asseResp);

      if (verification.success) {
        localStorage.setItem("cermad-device-passkey-enabled", "true");
        window.location.href = "/kore";
      } else if (verification.error === "DEVICE_LIMIT") {
        window.location.href = "/esperando-acceso?reason=limit";
      } else if (verification.error === "DEVICE_PENDING") {
        window.location.href = "/esperando-acceso";
      } else if (verification.error) {
        showError(verification.error);
      }
    } catch (error: unknown) {
      const err = error as Error;
      const msg = err.message || "";
      if (
        err.name === "NotAllowedError" ||
        err.name === "AbortError" ||
        msg.includes("timed out") ||
        msg.includes("not allowed")
      ) {
        return;
      }
      showError("Fallo en la biometría o tiempo excedido.");
    } finally {
      setIsPasskeyPending(false);
    }
  };

  if (!mounted) return null;

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center w-full bg-transparent z-0 overflow-hidden">
      <div className="relative w-full max-w-md px-6 md:px-12 pb-12 z-10">
        <MagicCard
          gradientFrom="#B7494E"
          gradientTo="#B7494E"
          gradientEnd="#000000"
          gradientMidStop={34}
          gradientSize={460}
          className="rounded-3xl border border-border/50 bg-white/40 dark:bg-black backdrop-blur-xl shadow-2xl overflow-visible!"
        >
          <div className="flex flex-col items-center px-10 pt-10 text-center">
            <div className="flex w-full flex-col items-center gap-0">
              <Image
                src="/kore/kore.png"
                alt="KORE"
                width={320}
                height={120}
                className="w-full h-auto object-contain"
                priority
              />
              <p className="-mt-2 w-full text-center text-sm font-bold uppercase tracking-[0.2em] text-white md:text-base">
                Software Engineering
              </p>
            </div>
          </div>

          <div className="flex items-center px-10 py-6">
            <div className="flex h-1 w-full shrink-0">
              <div className="flex-1 bg-secondary" />
              <div className="flex-1 bg-primary" />
            </div>
          </div>

          {isLoadingSettings ? (
            <div className="flex flex-col gap-6 px-10 pb-10 pt-0 w-full animate-in fade-in duration-500">
              <div className="flex flex-col gap-6">
                <div className="grid gap-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                </div>
                <div className="grid gap-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-10 w-full rounded-lg" />
                </div>
              </div>
              <Skeleton className="h-12 w-full rounded-xl mt-4" />
            </div>
          ) : (
            <form
              action={formAction}
              className={cn(
                "transition-all duration-500 flex flex-col",
                showCredentials ? "gap-6 px-10 pb-10 pt-0" : "gap-0 px-10 pb-10 pt-0"
              )}
            >
              <div
                className={cn(
                  "grid transition-all duration-500 ease-in-out",
                  showCredentials
                    ? "grid-rows-[1fr] opacity-100 mb-6"
                    : "grid-rows-[0fr] opacity-0 pointer-events-none mb-0",
                )}
              >
                <div className="overflow-hidden p-2 -m-2 flex flex-col gap-6">
                  <div className="grid gap-2">
                    <label className="text-sm font-semibold text-white">
                      Usuario
                    </label>
                    <input
                      id="username"
                      type="text"
                      placeholder="Tu usuario"
                      required={showCredentials}
                      value={username}
                      className="flex h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900/50 px-3 py-2 text-sm text-white placeholder:text-zinc-500 transition-all focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/40 focus:placeholder:text-primary/60 focus:placeholder:font-bold"
                      onChange={(e) =>
                        setUsername(e.target.value.toLowerCase().trim())
                      }
                    />
                    <input
                      type="hidden"
                      name="email"
                      value={username ? `${username}@app.com` : ""}
                    />
                  </div>

                  <div className="grid gap-2">
                    <label className="flex items-center gap-2 text-sm font-semibold text-white">
                      Contraseña
                      {isCapsLockOn && (
                        <span className="text-[10px] text-amber-500 font-bold uppercase animate-pulse">
                          Mayúsculas activadas
                        </span>
                      )}
                    </label>
                    <div className="relative">
                      {isCapsLockOn && (
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-amber-500 pointer-events-none" title="Mayúsculas activadas">
                          <ArrowBigUpDash className="size-4" />
                        </div>
                      )}
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        required={showCredentials}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={handleKeyUpDown}
                        onKeyUp={handleKeyUpDown}
                        className={cn(
                          "flex h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900/50 py-2 text-sm text-white placeholder:text-zinc-500 pr-10 transition-all focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/40 focus:placeholder:text-primary/60 focus:placeholder:font-bold",
                          isCapsLockOn ? "pl-9" : "pl-3"
                        )}
                        placeholder="••••••••"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 cursor-pointer text-muted-foreground hover:text-foreground"
                      >
                        <MorphIcon
                          icon={showPassword ? EyeOff : Eye}
                          size={16}
                          strokeWidth={2}
                          spring="snappy"
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <button
                  type={showCredentials ? "submit" : "button"}
                  onClick={(e) => {
                    if (!showCredentials) {
                      e.preventDefault();
                      setShowCredentials(true);
                    }
                  }}
                  onMouseEnter={() => setLoginHovered(true)}
                  onMouseLeave={() => setLoginHovered(false)}
                  className="w-full h-16 inline-flex items-center justify-center gap-3 rounded-xl text-lg font-black transition-all duration-300 bg-zinc-900 hover:bg-zinc-800 text-white cursor-pointer active:scale-[0.98] disabled:opacity-50"
                  disabled={showCredentials && (isPending || isPasskeyPending)}
                >
                  <span className="font-black">
                    {!showCredentials
                      ? "Iniciar sesión con contraseña"
                      : isPending
                        ? "Verificando..."
                        : "Entrar ahora"}
                  </span>
                  {!isPending && (
                    <MorphIcon
                      icon={loginHovered ? ArrowRight : LogInIcon}
                      size={24}
                      strokeWidth={2.5}
                      spring="snappy"
                      className="text-white"
                    />
                  )}
                </button>
                {isPasskeysEnabled && (
                  <>
                    <div className="relative my-2">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t border-border/50" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase font-bold tracking-widest">
                        <span className="bg-card px-3 text-muted-foreground/70">O</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePasskeyLogin}
                      className="w-full py-5 flex flex-col items-center justify-center gap-3 rounded-xl transition-all duration-300 bg-secondary hover:bg-secondary/90 hover:border-border/80 hover:shadow-md border border-border text-secondary-foreground cursor-pointer active:scale-[0.98] disabled:opacity-50"
                      disabled={isPending || isPasskeyPending}
                    >
                      {isPasskeyPending ? (
                        <div className="flex flex-col items-center gap-3">
                          <div className="size-6 rounded-full border-2 border-secondary-foreground/30 border-t-secondary-foreground animate-spin" />
                          <span className="text-sm font-bold">Esperando dispositivo...</span>
                        </div>
                      ) : (
                        <>
                          <span className="text-[15px] font-bold">
                            Ingreso Seguro
                          </span>
                          <div className="flex items-center gap-4">
                            <Fingerprint className="size-6 text-secondary-foreground/70" />
                            <div className="w-px h-5 bg-border" />
                            <ScanFace className="size-6 text-secondary-foreground/70" />
                            <div className="w-px h-5 bg-border" />
                            <KeyRound className="size-6 text-secondary-foreground/70" />
                          </div>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
        </MagicCard>
      </div>
    </div>
  );
}
