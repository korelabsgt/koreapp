"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Link2,
  ListChecks,
  Paperclip,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import { ProyectoActionButton } from "@/components/(Kore)/proyectos/ui/ProyectoActionButton";
import { ProyectoFechaInput } from "@/components/(Kore)/proyectos/ui/ProyectoFechaInput";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileDropzone } from "@/components/ui/file-dropzone";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { uploadBmsFile } from "@/lib/bms/storage";
import {
  MILESTONE_STATUSES,
  type MilestoneStatus,
  type ProjectAttachment,
} from "@/lib/bms/types";
import { cn } from "@/lib/utils";
import {
  addProjectFileAttachment,
  addProjectLink,
  createProjectMilestone,
  deleteProjectAttachment,
  deleteProjectMilestone,
  getOrgMembersForProjects,
  getProjectAttachments,
  getProjectMilestones,
  openProjectAttachmentUrl,
  updateProjectMilestoneStatus,
} from "../lib/bms-actions";

const STATUS_BADGE: Record<MilestoneStatus, string> = {
  Pendiente: "border-zinc-400/30 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400",
  "En progreso":
    "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  Completado:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
};

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const part = iso.split("T")[0];
  const d = new Date(`${part}T00:00:00`);
  if (Number.isNaN(d.getTime())) return part;
  return d.toLocaleDateString("es-GT", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ProyectoMilestonesTab({ proyectoId }: { proyectoId: string }) {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [savingMilestone, setSavingMilestone] = useState(false);

  const { data: milestones = [] } = useQuery({
    queryKey: ["bms-milestones", proyectoId],
    queryFn: () => getProjectMilestones(proyectoId),
  });

  const { data: members = [] } = useQuery({
    queryKey: ["bms-project-members"],
    queryFn: () => getOrgMembersForProjects(),
  });

  const completedCount = milestones.filter(
    (m) => m.status === "Completado",
  ).length;
  const progressPct =
    milestones.length > 0
      ? Math.round((completedCount / milestones.length) * 100)
      : 0;

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!milestoneTitle.trim()) return;
    setSavingMilestone(true);
    const res = await createProjectMilestone({
      proyecto_id: proyectoId,
      title: milestoneTitle,
      assignee_id: assigneeId === "__none__" ? "" : assigneeId,
      due_date: dueDate,
      status: "Pendiente",
    });
    setSavingMilestone(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setMilestoneTitle("");
    setAssigneeId("");
    setDueDate("");
    setShowAdd(false);
    toast.success("Hito agregado.");
    await queryClient.invalidateQueries({
      queryKey: ["bms-milestones", proyectoId],
    });
  };

  const handleStatusChange = async (id: string, status: MilestoneStatus) => {
    const res = await updateProjectMilestoneStatus(id, proyectoId, status);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    await queryClient.invalidateQueries({
      queryKey: ["bms-milestones", proyectoId],
    });
  };

  const handleDeleteMilestone = async (id: string) => {
    const res = await deleteProjectMilestone(id, proyectoId);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    await queryClient.invalidateQueries({
      queryKey: ["bms-milestones", proyectoId],
    });
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
            <ListChecks className="size-4" />
          </span>
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">
              Hitos y Entregables
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              {completedCount} de {milestones.length} completados ({progressPct}%)
            </p>
          </div>
        </div>
        <ProyectoActionButton
          label={showAdd ? "Cerrar" : "Agregar hito"}
          accent={showAdd ? "neutral" : "primary"}
          icon={showAdd ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
          iconPosition="left"
          onClick={() => setShowAdd((prev) => !prev)}
        />
      </div>

      {showAdd ? (
        <form
          onSubmit={(e) => void handleAddMilestone(e)}
          className="space-y-3 border-b border-border/70 pb-4 dark:border-zinc-800"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="hito-title" className="text-xs font-bold">
                Nombre de la fase o entregable *
              </Label>
              <Input
                id="hito-title"
                required
                value={milestoneTitle}
                onChange={(e) => setMilestoneTitle(e.target.value)}
                placeholder="Ej. Diseño UI, API REST, Pruebas UAT..."
                className="h-10 bg-white dark:bg-zinc-900"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs font-bold">Responsable</Label>
              <Select
                value={assigneeId || "__none__"}
                onValueChange={(v) => setAssigneeId(v === "__none__" ? "" : v)}
              >
                <SelectTrigger className="h-10 w-full rounded-lg bg-white text-sm dark:bg-zinc-900">
                  <SelectValue placeholder="Sin responsable" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Sin responsable</SelectItem>
                  {members.map((mb) => (
                    <SelectItem key={mb.id} value={mb.id}>
                      {mb.nombre || "Sin nombre"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hito-due-date" className="text-xs font-bold">
                Fecha límite
              </Label>
              <ProyectoFechaInput
                id="hito-due-date"
                value={dueDate}
                onChange={setDueDate}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <ProyectoActionButton
              label="Cancelar"
              accent="neutral"
              onClick={() => setShowAdd(false)}
              disabled={savingMilestone}
            />
            <ProyectoActionButton
              type="submit"
              label="Guardar hito"
              accent="success"
              icon={<Plus className="size-3.5" />}
              iconPosition="left"
              loading={savingMilestone}
              disabled={savingMilestone}
            />
          </div>
        </form>
      ) : null}

      <div className="divide-y divide-border/60 dark:divide-zinc-800">
        {milestones.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Sin entregables registrados todavía.
          </p>
        ) : (
          milestones.map((m) => (
            <div
              key={m.id}
              className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                {m.status === "Completado" ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                ) : (
                  <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <p
                    className={cn(
                      "truncate text-sm font-bold text-foreground",
                      m.status === "Completado" && "line-through opacity-65",
                    )}
                  >
                    {m.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {m.assignee?.nombre || "Sin asignar"}
                    {m.due_date ? ` · Vence ${formatShortDate(m.due_date)}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
                <Select
                  value={m.status}
                  onValueChange={(val) =>
                    void handleStatusChange(m.id, val as MilestoneStatus)
                  }
                >
                  <SelectTrigger
                    className={cn(
                      "h-8 w-auto min-w-[9.5rem] gap-2 whitespace-nowrap rounded-lg border px-3 text-[10px] font-black uppercase tracking-wider",
                      STATUS_BADGE[m.status],
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MILESTONE_STATUSES.map((st) => (
                      <SelectItem key={st} value={st} className="text-xs">
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button
                  type="button"
                  onClick={() => void handleDeleteMilestone(m.id)}
                  className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  title="Eliminar hito"
                  aria-label={`Eliminar hito ${m.title}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export function ProyectoAttachmentsTab({ proyectoId }: { proyectoId: string }) {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);

  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [savingLink, setSavingLink] = useState(false);

  const [fileTitle, setFileTitle] = useState("");
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  const { data: attachments = [] } = useQuery({
    queryKey: ["bms-attachments", proyectoId],
    queryFn: () => getProjectAttachments(proyectoId),
  });

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLink(true);
    const res = await addProjectLink({
      proyecto_id: proyectoId,
      title: linkTitle,
      url: linkUrl,
    });
    setSavingLink(false);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setLinkTitle("");
    setLinkUrl("");
    setShowAdd(false);
    toast.success("Enlace guardado.");
    await queryClient.invalidateQueries({
      queryKey: ["bms-attachments", proyectoId],
    });
  };

  const handleUploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickedFile) {
      toast.error("Selecciona un archivo primero.");
      return;
    }
    setUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append("file", pickedFile);
      fd.append("folder", "projects");
      const uploaded = await uploadBmsFile(fd);
      if (uploaded.error || !uploaded.path) {
        toast.error(uploaded.error || "Error al subir archivo.");
        return;
      }
      const saved = await addProjectFileAttachment({
        proyecto_id: proyectoId,
        title: fileTitle.trim() || pickedFile.name,
        path: uploaded.path,
        file_name: uploaded.fileName || pickedFile.name,
        mime_type: uploaded.mimeType || pickedFile.type,
        file_size: uploaded.fileSize || pickedFile.size,
      });
      if (saved.error) {
        toast.error(saved.error);
        return;
      }
      setFileTitle("");
      setPickedFile(null);
      setShowAdd(false);
      toast.success("Archivo adjuntado.");
      await queryClient.invalidateQueries({
        queryKey: ["bms-attachments", proyectoId],
      });
    } finally {
      setUploadingFile(false);
    }
  };

  const handleOpenAttachment = async (att: ProjectAttachment) => {
    if (att.kind === "link") {
      window.open(att.url, "_blank", "noopener,noreferrer");
      return;
    }
    const res = await openProjectAttachmentUrl(att.url);
    if (res.error || !res.url) {
      toast.error(res.error || "No se pudo abrir el archivo.");
      return;
    }
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const handleDeleteAttachment = async (att: ProjectAttachment) => {
    const res = await deleteProjectAttachment(att);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Adjunto eliminado.");
    await queryClient.invalidateQueries({
      queryKey: ["bms-attachments", proyectoId],
    });
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3 dark:border-zinc-800">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
            <Paperclip className="size-4" />
          </span>
          <div>
            <h2 className="text-[11px] font-black uppercase tracking-[0.16em] text-primary">
              Adjuntos y Enlaces
            </h2>
            <p className="text-xs text-muted-foreground">
              Contratos, repositorios, Figma, Drive o documentos del proyecto
            </p>
          </div>
        </div>
        <ProyectoActionButton
          label={showAdd ? "Cerrar" : "Adjuntar"}
          accent={showAdd ? "neutral" : "primary"}
          icon={showAdd ? <X className="size-3.5" /> : <Plus className="size-3.5" />}
          iconPosition="left"
          onClick={() => setShowAdd((prev) => !prev)}
        />
      </div>

      {showAdd ? (
        <div className="border-b border-border/70 pb-4 dark:border-zinc-800">
          <Tabs defaultValue="file" className="w-full">
            <TabsList className="grid w-full max-w-sm grid-cols-2">
              <TabsTrigger value="file" className="text-xs">
                Subir archivo
              </TabsTrigger>
              <TabsTrigger value="link" className="text-xs">
                Agregar enlace
              </TabsTrigger>
            </TabsList>

            <TabsContent value="file" className="pt-3">
              <form
                onSubmit={(e) => void handleUploadFile(e)}
                className="space-y-3"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="adj-file-title" className="text-xs font-bold">
                    Título del documento
                  </Label>
                  <Input
                    id="adj-file-title"
                    value={fileTitle}
                    onChange={(e) => setFileTitle(e.target.value)}
                    placeholder="Ej. Contrato firmado"
                    className="h-10 bg-white dark:bg-zinc-900"
                  />
                </div>
                <FileDropzone value={pickedFile} onChange={setPickedFile} />
                <div className="flex justify-end gap-2">
                  <ProyectoActionButton
                    label="Cancelar"
                    accent="neutral"
                    onClick={() => setShowAdd(false)}
                    disabled={uploadingFile}
                  />
                  <ProyectoActionButton
                    type="submit"
                    label="Guardar archivo"
                    accent="success"
                    loading={uploadingFile}
                    disabled={!pickedFile || uploadingFile}
                  />
                </div>
              </form>
            </TabsContent>

            <TabsContent value="link" className="pt-3">
              <form
                onSubmit={(e) => void handleAddLink(e)}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="adj-link-title" className="text-xs font-bold">
                      Nombre *
                    </Label>
                    <Input
                      id="adj-link-title"
                      required
                      value={linkTitle}
                      onChange={(e) => setLinkTitle(e.target.value)}
                      placeholder="Ej. Repositorio GitHub / Figma"
                      className="h-10 bg-white dark:bg-zinc-900"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="adj-link-url" className="text-xs font-bold">
                      URL *
                    </Label>
                    <Input
                      id="adj-link-url"
                      required
                      type="url"
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="h-10 bg-white dark:bg-zinc-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <ProyectoActionButton
                    label="Cancelar"
                    accent="neutral"
                    onClick={() => setShowAdd(false)}
                    disabled={savingLink}
                  />
                  <ProyectoActionButton
                    type="submit"
                    label="Guardar enlace"
                    accent="success"
                    icon={<Link2 className="size-3.5" />}
                    iconPosition="left"
                    loading={savingLink}
                    disabled={savingLink}
                  />
                </div>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      ) : null}

      <div className="divide-y divide-border/60 dark:divide-zinc-800">
        {attachments.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Sin documentos ni enlaces todavía.
          </p>
        ) : (
          attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center justify-between gap-3 py-3"
            >
              <button
                type="button"
                onClick={() => void handleOpenAttachment(att)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left transition-colors hover:text-primary"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-zinc-50 text-primary dark:border-zinc-700 dark:bg-zinc-800">
                  {att.kind === "link" ? (
                    <Link2 className="size-4" />
                  ) : (
                    <FileText className="size-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    {att.title}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {att.kind === "link" ? att.url : att.file_name || "Archivo"}
                  </p>
                </div>
                <ExternalLink className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteAttachment(att)}
                className="cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                title="Eliminar adjunto"
                aria-label={`Eliminar adjunto ${att.title}`}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export function ProyectoBmsSections({ proyectoId }: { proyectoId: string }) {
  return (
    <div className="grid grid-cols-1 gap-8 border-t border-border/60 pt-6 lg:grid-cols-2 lg:items-start dark:border-zinc-800">
      <ProyectoMilestonesTab proyectoId={proyectoId} />
      <div className="lg:border-l lg:border-border/60 lg:pl-8 dark:lg:border-zinc-800">
        <ProyectoAttachmentsTab proyectoId={proyectoId} />
      </div>
    </div>
  );
}
