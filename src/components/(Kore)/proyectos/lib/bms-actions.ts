"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import { deleteBmsFile, getBmsSignedUrl } from "@/lib/bms/storage";
import { dispatchNotifications } from "@/lib/bms/notifications";
import type {
  MilestoneStatus,
  ProjectAttachment,
  ProjectMilestone,
} from "@/lib/bms/types";

const milestoneSchema = z.object({
  proyecto_id: z.string().uuid(),
  title: z.string().min(2, "El nombre del hito es requerido"),
  assignee_id: z.string().optional().or(z.literal("")),
  due_date: z.string().optional().or(z.literal("")),
  status: z.enum(["Pendiente", "En progreso", "Completado"]).default("Pendiente"),
});

const linkSchema = z.object({
  proyecto_id: z.string().uuid(),
  title: z.string().min(2, "El título es requerido"),
  url: z.string().url("Ingresa una URL válida (https://...)"),
});

export async function getOrgMembersForProjects(): Promise<
  Array<{ id: string; nombre: string | null }>
> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, nombre")
    .eq("organization_id", ctx.organizationId)
    .neq("activo", false)
    .order("nombre", { ascending: true });
  return (data || []) as Array<{ id: string; nombre: string | null }>;
}

export async function getProjectMilestones(
  proyectoId: string,
): Promise<ProjectMilestone[]> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_milestones")
    .select("*, assignee:profiles(id, nombre)")
    .eq("organization_id", ctx.organizationId)
    .eq("proyecto_id", proyectoId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error cargando hitos:", error);
    return [];
  }
  return (data || []) as unknown as ProjectMilestone[];
}

export async function createProjectMilestone(
  raw: z.infer<typeof milestoneSchema>,
): Promise<{ data?: ProjectMilestone; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = milestoneSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const { data: created, error } = await supabase
      .from("project_milestones")
      .insert({
        organization_id: ctx.organizationId,
        proyecto_id: parsed.data.proyecto_id,
        title: parsed.data.title.trim(),
        assignee_id: parsed.data.assignee_id || null,
        due_date: parsed.data.due_date || null,
        status: parsed.data.status,
        completed_at:
          parsed.data.status === "Completado" ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error) return { error: error.message };

    if (parsed.data.assignee_id && parsed.data.assignee_id !== ctx.userId) {
      await dispatchNotifications({
        organizationId: ctx.organizationId,
        userIds: [parsed.data.assignee_id],
        module: "projects",
        title: "Nuevo entregable asignado",
        message: `Te asignaron el hito "${parsed.data.title.trim()}".`,
        actionUrl: `/kore/proyectos/ver/${parsed.data.proyecto_id}`,
      });
    }

    revalidatePath(`/kore/proyectos/ver/${parsed.data.proyecto_id}`);
    return { data: created as ProjectMilestone };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al crear entregable.",
    };
  }
}

export async function updateProjectMilestoneStatus(
  id: string,
  proyectoId: string,
  status: MilestoneStatus,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const { error } = await supabase
      .from("project_milestones")
      .update({
        status,
        completed_at: status === "Completado" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath(`/kore/proyectos/ver/${proyectoId}`);
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al actualizar hito.",
    };
  }
}

export async function deleteProjectMilestone(
  id: string,
  proyectoId: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const { error } = await supabase
      .from("project_milestones")
      .delete()
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath(`/kore/proyectos/ver/${proyectoId}`);
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar hito.",
    };
  }
}

export async function getProjectAttachments(
  proyectoId: string,
): Promise<ProjectAttachment[]> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_attachments")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .eq("proyecto_id", proyectoId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error cargando adjuntos:", error);
    return [];
  }
  return (data || []) as ProjectAttachment[];
}

export async function addProjectLink(
  raw: z.infer<typeof linkSchema>,
): Promise<{ data?: ProjectAttachment; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = linkSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "URL inválida." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("project_attachments")
      .insert({
        organization_id: ctx.organizationId,
        proyecto_id: parsed.data.proyecto_id,
        kind: "link",
        title: parsed.data.title.trim(),
        url: parsed.data.url.trim(),
        uploaded_by: ctx.userId,
      })
      .select("*")
      .single();

    if (error) return { error: error.message };
    revalidatePath(`/kore/proyectos/ver/${parsed.data.proyecto_id}`);
    return { data: data as ProjectAttachment };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al guardar enlace.",
    };
  }
}

export async function addProjectFileAttachment(input: {
  proyecto_id: string;
  title: string;
  path: string;
  file_name: string;
  mime_type: string;
  file_size: number;
}): Promise<{ data?: ProjectAttachment; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    if (!ctx.isSuperAdmin && !input.path.startsWith(`${ctx.organizationId}/`)) {
      return { error: "Ruta de archivo no autorizada." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("project_attachments")
      .insert({
        organization_id: ctx.organizationId,
        proyecto_id: input.proyecto_id,
        kind: "file",
        title: input.title.trim() || input.file_name,
        url: input.path,
        file_name: input.file_name,
        mime_type: input.mime_type,
        file_size: input.file_size,
        uploaded_by: ctx.userId,
      })
      .select("*")
      .single();

    if (error) return { error: error.message };
    revalidatePath(`/kore/proyectos/ver/${input.proyecto_id}`);
    return { data: data as ProjectAttachment };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al registrar archivo.",
    };
  }
}

export async function deleteProjectAttachment(
  attachment: Pick<ProjectAttachment, "id" | "proyecto_id" | "kind" | "url">,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    if (attachment.kind === "file" && attachment.url) {
      await deleteBmsFile(attachment.url);
    }

    const { error } = await supabase
      .from("project_attachments")
      .delete()
      .eq("id", attachment.id)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath(`/kore/proyectos/ver/${attachment.proyecto_id}`);
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar adjunto.",
    };
  }
}

export async function openProjectAttachmentUrl(
  path: string,
): Promise<{ url?: string; error?: string }> {
  return getBmsSignedUrl(path, 3600);
}
