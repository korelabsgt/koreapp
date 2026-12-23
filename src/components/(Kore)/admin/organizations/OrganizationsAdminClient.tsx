"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { toast } from "react-toastify";
import { useUserContext } from "@/components/(base)/providers/UserProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileDropzone } from "@/components/ui/file-dropzone";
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
import { uploadBmsFile } from "@/lib/bms/storage";
import type { CurrencyCode, Organization, OrganizationStatus } from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  createOrganization,
  createUserInOrganization,
  getAllOrganizations,
  getUsersByOrganization,
  updateOrganization,
} from "./lib/actions";

interface OrgFormState {
  name: string;
  legal_name: string;
  tax_id: string;
  primary_color: string;
  currency: CurrencyCode;
  status: OrganizationStatus;
  logo_url: string;
}

const EMPTY_FORM: OrgFormState = {
  name: "",
  legal_name: "",
  tax_id: "",
  primary_color: "",
  currency: "GTQ",
  status: "active",
  logo_url: "",
};

export function OrganizationsAdminClient() {
  const { isSuperAdmin } = useUserContext();
  const queryClient = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [form, setForm] = useState<OrgFormState>(EMPTY_FORM);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const [usersOrg, setUsersOrg] = useState<Organization | null>(null);
  const [newUserForm, setNewUserForm] = useState({
    full_name: "",
    email: "",
    password: "",
    rol: "admin" as "admin" | "member" | "proyectos" | "finanzas",
  });
  const [creatingUser, setCreatingUser] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["bms-super-organizations"],
    queryFn: () => getAllOrganizations(),
    enabled: isSuperAdmin,
  });

  const { data: orgUsers = [], isFetching: loadingUsers } = useQuery({
    queryKey: ["bms-super-org-users", usersOrg?.id],
    queryFn: () => getUsersByOrganization(usersOrg!.id),
    enabled: Boolean(usersOrg?.id && isSuperAdmin),
  });

  if (!isSuperAdmin) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12 text-center">
        <ShieldCheck className="mx-auto size-10 text-primary" />
        <h1 className="mt-3 text-xl font-black uppercase">Solo Super Admin</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Esta consola está restringida exclusivamente al propietario de la plataforma.
        </p>
      </div>
    );
  }

  const orgs = data?.data ?? [];

  const openNew = () => {
    setEditingOrg(null);
    setForm(EMPTY_FORM);
    setLogoFile(null);
    setDialogOpen(true);
  };

  const openEdit = (org: Organization) => {
    setEditingOrg(org);
    setForm({
      name: org.name,
      legal_name: org.legal_name || "",
      tax_id: org.tax_id || "",
      primary_color: org.primary_color || "",
      currency: org.currency,
      status: org.status,
      logo_url: org.logo_url || "",
    });
    setLogoFile(null);
    setDialogOpen(true);
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let logoPath = form.logo_url;
      if (editingOrg && logoFile) {
        const fd = new FormData();
        fd.append("file", logoFile);
        fd.append("folder", "logos");
        fd.append("organizationId", editingOrg.id);
        const up = await uploadBmsFile(fd);
        if (up.error) {
          toast.error(up.error);
          setSaving(false);
          return;
        }
        logoPath = up.path || logoPath;
      }

      if (editingOrg) {
        const res = await updateOrganization(editingOrg.id, {
          ...form,
          logo_url: logoPath,
        });
        if (res.error) {
          toast.error(res.error);
          return;
        }
        toast.success("Organización actualizada.");
      } else {
        const res = await createOrganization(form);
        if (res.error || !res.data) {
          toast.error(res.error || "No se pudo crear la empresa.");
          return;
        }
        if (logoFile) {
          const fd = new FormData();
          fd.append("file", logoFile);
          fd.append("folder", "logos");
          fd.append("organizationId", res.data.id);
          const up = await uploadBmsFile(fd);
          if (up.path) {
            await updateOrganization(res.data.id, { logo_url: up.path });
          }
        }
        toast.success("Organización creada.");
      }

      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["bms-super-organizations"] });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (org: Organization) => {
    const nextStatus: OrganizationStatus =
      org.status === "active" ? "suspended" : "active";
    const res = await updateOrganization(org.id, { status: nextStatus });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success(
      nextStatus === "active" ? "Organización activada." : "Organización suspendida.",
    );
    await queryClient.invalidateQueries({ queryKey: ["bms-super-organizations"] });
  };

  const handleCreateUserInOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usersOrg) return;
    setCreatingUser(true);
    const res = await createUserInOrganization({
      organization_id: usersOrg.id,
      ...newUserForm,
    });
    setCreatingUser(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Usuario agregado a la organización.");
    setNewUserForm({ full_name: "", email: "", password: "", rol: "admin" });
    await queryClient.invalidateQueries({
      queryKey: ["bms-super-org-users", usersOrg.id],
    });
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
            Gestión de <span className="text-primary">Organizaciones</span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Panel Super Admin para administrar empresas SaaS, identidad visual y accesos.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
        <div className={koreTableAccentBarClass} aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-foreground">
            <Building2 className="size-4 text-primary" />
            Empresas registradas ({orgs.length})
          </div>
          <Button
            type="button"
            onClick={openNew}
            className="h-9 cursor-pointer rounded-xl text-xs"
          >
            <Plus className="size-4" />
            Nueva empresa
          </Button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Cargando organizaciones…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className={koreTableHeadRowClass}>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Empresa
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    NIT
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Moneda
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Color
                  </th>
                  <th className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                    Estado
                  </th>
                  <th className="px-4 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {orgs.map((org) => (
                  <tr key={org.id} className={koreTableBodyRowClass}>
                    <td className={cn("px-4 py-3", koreTableCellDividerClass)}>
                      <p className="font-bold text-foreground">{org.name}</p>
                      {org.legal_name ? (
                        <p className="text-[11px] text-muted-foreground">
                          {org.legal_name}
                        </p>
                      ) : null}
                    </td>
                    <td className={cn("px-4 py-3 text-center font-mono text-xs text-muted-foreground", koreTableCellDividerClass)}>
                      {org.tax_id || "—"}
                    </td>
                    <td className={cn("px-4 py-3 text-center font-bold", koreTableCellDividerClass)}>
                      {org.currency}
                    </td>
                    <td className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                      <span className="inline-flex items-center gap-1.5 text-xs font-mono">
                        <span
                          className="size-3.5 rounded-full border border-border"
                          style={{
                            backgroundColor: org.primary_color || "#B7494E",
                          }}
                        />
                        {org.primary_color || "Base"}
                      </span>
                    </td>
                    <td className={cn("px-4 py-3 text-center", koreTableCellDividerClass)}>
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(org)}
                        className={cn(
                          "cursor-pointer rounded-md border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition-opacity hover:opacity-80",
                          org.status === "active"
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                            : "border-destructive/30 bg-destructive/10 text-destructive",
                        )}
                      >
                        {org.status === "active" ? "Activa" : "Suspendida"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setUsersOrg(org)}
                          className="cursor-pointer rounded-lg text-xs"
                        >
                          <Users className="size-3.5" />
                          Usuarios
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => openEdit(org)}
                          className="cursor-pointer rounded-lg text-xs"
                        >
                          <Pencil className="size-3.5" />
                          Editar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Diálogo Crear / Editar Empresa */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              {editingOrg ? "Editar Organización" : "Nueva Organización"}
            </DialogTitle>
            <DialogDescription>
              Si dejas el color vacío se mantiene el tema base actual (#B7494E).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleSaveOrg(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nombre comercial *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Ej. kore"
                />
              </div>
              <div className="space-y-1.5">
                <Label>NIT</Label>
                <Input
                  value={form.tax_id}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, tax_id: e.target.value }))
                  }
                  placeholder="CF o número de NIT"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Razón social</Label>
              <Input
                value={form.legal_name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, legal_name: e.target.value }))
                }
                placeholder="Ej. SysGob Jiménez y Pinto S.A."
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Moneda</Label>
                <Select
                  value={form.currency}
                  onValueChange={(val) =>
                    setForm((p) => ({ ...p, currency: val as CurrencyCode }))
                  }
                >
                  <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GTQ">GTQ (Q)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Estado</Label>
                <Select
                  value={form.status}
                  onValueChange={(val) =>
                    setForm((p) => ({ ...p, status: val as OrganizationStatus }))
                  }
                >
                  <SelectTrigger className="w-full rounded-lg bg-white dark:bg-zinc-900">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Activa</SelectItem>
                    <SelectItem value="suspended">Suspendida</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Color primario (hex)</Label>
                <Input
                  value={form.primary_color}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, primary_color: e.target.value }))
                  }
                  placeholder="#B7494E"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Logo de la empresa</Label>
              <FileDropzone
                value={logoFile}
                onChange={setLogoFile}
                accept="image/png,image/jpeg,image/webp"
                hint="PNG, JPG o WEBP (se guarda en Storage privado)"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={saving}
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : null}
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Diálogo Usuarios por Empresa */}
      <Dialog open={Boolean(usersOrg)} onOpenChange={(o) => !o && setUsersOrg(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-white dark:border-zinc-700 dark:bg-zinc-900 sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black uppercase">
              Usuarios · {usersOrg?.name}
            </DialogTitle>
            <DialogDescription>
              Crea o revisa los administradores y miembros asignados a esta empresa.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => void handleCreateUserInOrg(e)}
            className="grid grid-cols-1 gap-3 border-b border-border pb-4 dark:border-zinc-800 sm:grid-cols-2"
          >
            <Input
              required
              placeholder="Nombre completo"
              value={newUserForm.full_name}
              onChange={(e) =>
                setNewUserForm((p) => ({ ...p, full_name: e.target.value }))
              }
            />
            <Input
              required
              type="email"
              placeholder="correo@empresa.com"
              value={newUserForm.email}
              onChange={(e) =>
                setNewUserForm((p) => ({ ...p, email: e.target.value }))
              }
            />
            <Input
              required
              type="password"
              minLength={6}
              placeholder="Contraseña temporal"
              value={newUserForm.password}
              onChange={(e) =>
                setNewUserForm((p) => ({ ...p, password: e.target.value }))
              }
            />
            <div className="flex gap-2">
              <Select
                value={newUserForm.rol}
                onValueChange={(val) =>
                  setNewUserForm((p) => ({
                    ...p,
                    rol: val as "admin" | "member" | "proyectos" | "finanzas",
                  }))
                }
              >
                <SelectTrigger className="flex-1 rounded-lg bg-white dark:bg-zinc-900">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="member">Miembro</SelectItem>
                  <SelectItem value="proyectos">Proyectos</SelectItem>
                  <SelectItem value="finanzas">Finanzas</SelectItem>
                </SelectContent>
              </Select>
              <Button
                type="submit"
                disabled={creatingUser}
              >
                {creatingUser ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              </Button>
            </div>
          </form>

          <div className="max-h-64 overflow-y-auto divide-y divide-border/60 dark:divide-zinc-800">
            {loadingUsers ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Cargando usuarios…
              </p>
            ) : orgUsers.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Sin usuarios registrados en esta empresa.
              </p>
            ) : (
              orgUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-foreground">{u.nombre || "Sin nombre"}</p>
                    <p className="text-muted-foreground">{u.email || "—"}</p>
                  </div>
                  <span className="rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-black uppercase text-primary">
                    {u.is_super_admin ? "Super Admin" : u.rol || "member"}
                  </span>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
