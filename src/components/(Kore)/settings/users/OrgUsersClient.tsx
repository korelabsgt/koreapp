"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Plus, Shield, UserCheck, UserX, Users } from "lucide-react";
import { toast } from "react-toastify";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  koreTableAccentBarClass,
  koreTableBodyRowClass,
  koreTableCellDividerClass,
  koreTableHeadRowClass,
} from "@/components/ui/kore-table";
import { cn } from "@/lib/utils";
import { createOrgUser, getOrgUsers, updateOrgUser } from "./lib/actions";

const ROLE_OPTIONS = [
  { value: "admin", label: "Administrador" },
  { value: "member", label: "Miembro" },
  { value: "proyectos", label: "Desarrollador / Proyectos" },
  { value: "finanzas", label: "Finanzas" },
] as const;

type AllowedRole = (typeof ROLE_OPTIONS)[number]["value"];

export function OrgUsersClient() {
  const { organization, isOrgAdmin } = useUserContext();
  const queryClient = useQueryClient();
  const [openCreate, setOpenCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<{
    full_name: string;
    email: string;
    password: string;
    rol: AllowedRole;
  }>({
    full_name: "",
    email: "",
    password: "",
    rol: "member",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["bms-org-users", organization?.id],
    queryFn: () => getOrgUsers(),
    enabled: isOrgAdmin,
  });

  const users = data?.data ?? [];

  if (!isOrgAdmin) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12 text-center">
        <Shield className="mx-auto size-10 text-primary" />
        <h1 className="mt-3 text-xl font-black uppercase">Acceso restringido</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Solo los administradores de la organización pueden gestionar usuarios.
        </p>
      </div>
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createOrgUser(form);
    setSubmitting(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Usuario creado en la organización.");
    setForm({ full_name: "", email: "", password: "", rol: "member" });
    setOpenCreate(false);
    await queryClient.invalidateQueries({ queryKey: ["bms-org-users"] });
  };

  const handleRoleChange = async (userId: string, rol: AllowedRole) => {
    const res = await updateOrgUser(userId, { rol });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Rol actualizado.");
    await queryClient.invalidateQueries({ queryKey: ["bms-org-users"] });
  };

  const handleToggleActive = async (userId: string, activo: boolean) => {
    const res = await updateOrgUser(userId, { activo });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(activo ? "Usuario activado." : "Usuario desactivado.");
    await queryClient.invalidateQueries({ queryKey: ["bms-org-users"] });
  };

  return (
    <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-2 px-0 pt-2 pb-8 text-foreground sm:gap-5 md:px-6 md:pt-6">
      <div className="flex flex-col gap-3 px-2 sm:flex-row sm:items-end sm:justify-between md:px-1">
        <div className="space-y-1">
          <Link
            href="/kore"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" />
            Volver
          </Link>
          <h1 className="text-xl font-black uppercase tracking-tight text-foreground sm:text-3xl">
            Usuarios de <span className="text-primary">{organization?.name || "la Empresa"}</span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Administra los accesos y roles exclusivamente dentro de tu organización.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
            <Users className="size-4 text-primary" />
            Miembros ({users.length})
          </div>
          <Button
            type="button"
            onClick={() => setOpenCreate(true)}
            className="h-9 cursor-pointer rounded-xl text-xs"
          >
            <Plus className="size-4" />
            Nuevo usuario
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Cargando usuarios…
          </div>
        ) : users.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            Aún no hay usuarios registrados en esta empresa.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={koreTableHeadRowClass}>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Usuario
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Correo
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Rol
                  </th>
                  <th className="px-4 py-3 text-center">Acceso</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const normalizedRole = ROLE_OPTIONS.some(
                    (o) => o.value === (u.rol || "").toLowerCase(),
                  )
                    ? ((u.rol || "member").toLowerCase() as AllowedRole)
                    : "member";

                  return (
                    <tr key={u.id} className={koreTableBodyRowClass}>
                      <td className={cn("px-4 py-3 font-semibold text-foreground", koreTableCellDividerClass)}>
                        <div className="flex items-center gap-2">
                          <span>{u.nombre || "Sin nombre"}</span>
                          {u.is_super_admin ? (
                            <span className="rounded-md border border-primary/40 bg-primary/10 px-1.5 py-0.5 text-[10px] font-black uppercase text-primary">
                              Super
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className={cn("px-4 py-3 text-muted-foreground", koreTableCellDividerClass)}>
                        {u.email || "—"}
                      </td>
                      <td className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                        {u.is_super_admin ? (
                          <span className="text-xs font-bold uppercase text-primary">
                            Super Admin
                          </span>
                        ) : (
                          <Select
                            value={normalizedRole}
                            onValueChange={(val) =>
                              void handleRoleChange(u.id, val as AllowedRole)
                            }
                          >
                            <SelectTrigger className="mx-auto h-8 w-44 rounded-lg bg-white text-xs dark:bg-zinc-900">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ROLE_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-2">
                          {u.activo !== false ? (
                            <UserCheck className="size-4 text-emerald-500" />
                          ) : (
                            <UserX className="size-4 text-destructive" />
                          )}
                          <Switch
                            checked={u.activo !== false}
                            disabled={u.is_super_admin}
                            onCheckedChange={(checked) =>
                              void handleToggleActive(u.id, checked)
                            }
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={openCreate} onOpenChange={setOpenCreate}>
        <DialogContent className="border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              Nuevo Usuario
            </DialogTitle>
            <DialogDescription>
              El usuario quedará aislado dentro de {organization?.name || "tu empresa"}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="org-user-name">Nombre completo *</Label>
              <Input
                id="org-user-name"
                required
                value={form.full_name}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, full_name: e.target.value }))
                }
                placeholder="Ej. María López"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-user-email">Correo electrónico *</Label>
              <Input
                id="org-user-email"
                type="email"
                required
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="correo@empresa.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-user-pass">Contraseña temporal *</Label>
              <Input
                id="org-user-pass"
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                }
                placeholder="Mínimo 6 caracteres"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Rol</Label>
              <Select
                value={form.rol}
                onValueChange={(val) =>
                  setForm((prev) => ({ ...prev, rol: val as AllowedRole }))
                }
              >
                <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpenCreate(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={submitting}
              >
                {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                Crear usuario
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
