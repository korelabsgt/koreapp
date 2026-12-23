"use server";

import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "./tenant";

const BUCKET_NAME = "bms-files";
const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
]);

function sanitizeFileName(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
}

function sanitizeFolder(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 48) || "general";
}

export async function uploadBmsFile(formData: FormData): Promise<{
  path?: string;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "general");
    const targetOrgRaw = formData.get("organizationId");
    const targetOrgId =
      ctx.isSuperAdmin && typeof targetOrgRaw === "string" && targetOrgRaw.trim()
        ? targetOrgRaw.trim()
        : ctx.organizationId;

    if (!(file instanceof File)) {
      return { error: "No se recibió un archivo válido." };
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return { error: "Formato no permitido. Usa PNG, JPG, WEBP o PDF." };
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return { error: "El archivo excede el tamaño máximo de 15 MB." };
    }

    const folder = sanitizeFolder(folderRaw);
    const safeName = sanitizeFileName(file.name || "archivo");
    const path = `${targetOrgId}/${folder}/${Date.now()}-${safeName}`;

    const supabase = await createClient();
    const arrayBuffer = await file.arrayBuffer();
    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(path, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("Error subiendo archivo a Storage:", error);
      return { error: error.message };
    }

    return {
      path,
      fileName: file.name,
      mimeType: file.type,
      fileSize: file.size,
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al subir el archivo.",
    };
  }
}

export async function getBmsSignedUrl(
  path: string,
  expiresIn = 3600,
): Promise<{ url?: string; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const normalized = path.trim();
    if (!normalized) {
      return { error: "Ruta de archivo vacía." };
    }

    if (!ctx.isSuperAdmin && !normalized.startsWith(`${ctx.organizationId}/`)) {
      return { error: "No autorizado para acceder a este archivo." };
    }

    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(normalized, expiresIn);

    if (error || !data?.signedUrl) {
      return { error: error?.message || "No se pudo generar el enlace." };
    }

    return { url: data.signedUrl };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al obtener enlace.",
    };
  }
}

export async function deleteBmsFile(
  path: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const normalized = path.trim();
    if (!normalized) return { success: true };

    if (!ctx.isSuperAdmin && !normalized.startsWith(`${ctx.organizationId}/`)) {
      return { error: "No autorizado para eliminar este archivo." };
    }

    const supabase = await createClient();
    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([normalized]);

    if (error) {
      return { error: error.message };
    }

    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar archivo.",
    };
  }
}
