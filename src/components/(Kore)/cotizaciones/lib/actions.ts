"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { requireTenantContext } from "@/lib/bms/tenant";
import { notifyOrgUsers } from "@/lib/bms/notifications";
import type { Quote, QuoteItem, QuoteStatus } from "@/lib/bms/types";

const quoteItemSchema = z.object({
  description: z.string().min(1, "La descripción del ítem es requerida"),
  quantity: z.coerce.number().positive("La cantidad debe ser mayor a 0"),
  unit_price: z.coerce.number().min(0, "Precio inválido"),
  discount: z.coerce.number().min(0, "Descuento inválido").default(0),
});

const quoteSchema = z.object({
  title: z.string().min(2, "El título es requerido"),
  cliente_id: z.string().optional().or(z.literal("")),
  opportunity_id: z.string().optional().or(z.literal("")),
  status: z.enum(["Borrador", "Enviada", "Aprobada", "Rechazada", "Convertida"]),
  valid_until: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
  terms: z.string().optional().or(z.literal("")),
  items: z.array(quoteItemSchema).min(1, "Agrega al menos un ítem"),
});

function computeTotals(items: Array<z.infer<typeof quoteItemSchema>>) {
  let subtotal = 0;
  let discountTotal = 0;
  const normalized: QuoteItem[] = items.map((item, idx) => {
    const gross = Number(item.quantity) * Number(item.unit_price);
    const disc = Math.min(gross, Math.max(0, Number(item.discount) || 0));
    const lineTotal = gross - disc;
    subtotal += gross;
    discountTotal += disc;
    return {
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      discount: disc,
      line_total: lineTotal,
      position: idx,
    };
  });

  return {
    items: normalized,
    subtotal,
    discountTotal,
    total: Math.max(0, subtotal - discountTotal),
  };
}

export async function getQuotes(): Promise<Quote[]> {
  const ctx = await requireTenantContext();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("quotes")
    .select(
      `
      *,
      cliente:pro_clientes(id, nombre, legal_name, nit, address, telefono, correo),
      items:quote_items(*)
    `,
    )
    .eq("organization_id", ctx.organizationId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error obteniendo cotizaciones:", error);
    return [];
  }

  return ((data || []) as unknown as Quote[]).map((q) => ({
    ...q,
    subtotal: Number(q.subtotal) || 0,
    discount_total: Number(q.discount_total) || 0,
    total: Number(q.total) || 0,
    items: (q.items || [])
      .map((i) => ({
        ...i,
        quantity: Number(i.quantity) || 1,
        unit_price: Number(i.unit_price) || 0,
        discount: Number(i.discount) || 0,
        line_total: Number(i.line_total) || 0,
      }))
      .sort((a, b) => a.position - b.position),
  }));
}

export async function createQuote(
  raw: z.infer<typeof quoteSchema>,
): Promise<{ data?: Quote; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = quoteSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const { items, subtotal, discountTotal, total } = computeTotals(parsed.data.items);

    const { count } = await supabase
      .from("quotes")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", ctx.organizationId);

    const seq = String((count ?? 0) + 1).padStart(4, "0");
    const year = new Date().getFullYear();
    const quoteNumber = `COT-${year}-${seq}`;

    const { data: quote, error: quoteErr } = await supabase
      .from("quotes")
      .insert({
        organization_id: ctx.organizationId,
        cliente_id: parsed.data.cliente_id || null,
        opportunity_id: parsed.data.opportunity_id || null,
        quote_number: quoteNumber,
        title: parsed.data.title.trim(),
        status: parsed.data.status,
        valid_until: parsed.data.valid_until || null,
        subtotal,
        discount_total: discountTotal,
        total,
        notes: parsed.data.notes?.trim() || null,
        terms: parsed.data.terms?.trim() || null,
        created_by: ctx.userId,
      })
      .select("*")
      .single();

    if (quoteErr || !quote) {
      return { error: quoteErr?.message || "Error creando cotización." };
    }

    const itemRows = items.map((item) => ({
      ...item,
      organization_id: ctx.organizationId,
      quote_id: quote.id,
    }));

    const { error: itemsErr } = await supabase.from("quote_items").insert(itemRows);
    if (itemsErr) {
      return { error: itemsErr.message };
    }

    await notifyOrgUsers({
      organizationId: ctx.organizationId,
      module: "quotes",
      title: `Nueva cotización ${quoteNumber}`,
      message: `${parsed.data.title.trim()} creada por ${ctx.profile.nombre || ctx.email}.`,
      actionUrl: "/kore/cotizaciones",
      excludeUserId: ctx.userId,
    });

    revalidatePath("/kore/cotizaciones");
    return { data: quote as Quote };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al crear cotización.",
    };
  }
}

export async function updateQuote(
  quoteId: string,
  raw: z.infer<typeof quoteSchema>,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const parsed = quoteSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message || "Datos inválidos." };
    }

    const supabase = await createClient();
    const { items, subtotal, discountTotal, total } = computeTotals(parsed.data.items);

    const { error: updErr } = await supabase
      .from("quotes")
      .update({
        cliente_id: parsed.data.cliente_id || null,
        opportunity_id: parsed.data.opportunity_id || null,
        title: parsed.data.title.trim(),
        status: parsed.data.status,
        valid_until: parsed.data.valid_until || null,
        subtotal,
        discount_total: discountTotal,
        total,
        notes: parsed.data.notes?.trim() || null,
        terms: parsed.data.terms?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", quoteId)
      .eq("organization_id", ctx.organizationId);

    if (updErr) return { error: updErr.message };

    await supabase
      .from("quote_items")
      .delete()
      .eq("quote_id", quoteId)
      .eq("organization_id", ctx.organizationId);

    const itemRows = items.map((item) => ({
      ...item,
      organization_id: ctx.organizationId,
      quote_id: quoteId,
    }));

    const { error: itemsErr } = await supabase.from("quote_items").insert(itemRows);
    if (itemsErr) return { error: itemsErr.message };

    revalidatePath("/kore/cotizaciones");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al actualizar cotización.",
    };
  }
}

export async function updateQuoteStatus(
  quoteId: string,
  status: QuoteStatus,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("quotes")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", quoteId)
      .eq("organization_id", ctx.organizationId)
      .select("quote_number, title")
      .single();

    if (error) return { error: error.message };

    if (status === "Aprobada") {
      await notifyOrgUsers({
        organizationId: ctx.organizationId,
        module: "quotes",
        title: `Cotización aprobada: ${data.quote_number}`,
        message: `"${data.title}" está lista para convertirse en proyecto.`,
        actionUrl: "/kore/cotizaciones",
      });
    }

    revalidatePath("/kore/cotizaciones");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al cambiar estado.",
    };
  }
}

export async function convertQuoteToProject(quoteId: string): Promise<{
  projectId?: string;
  error?: string;
}> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const { data: quote, error: fetchErr } = await supabase
      .from("quotes")
      .select("*")
      .eq("id", quoteId)
      .eq("organization_id", ctx.organizationId)
      .single();

    if (fetchErr || !quote) {
      return { error: "Cotización no encontrada." };
    }

    if (quote.status !== "Aprobada") {
      return { error: "Solo se pueden convertir cotizaciones con estado Aprobada." };
    }

    if (quote.converted_project_id) {
      return { projectId: quote.converted_project_id };
    }

    const { data: project, error: projErr } = await supabase
      .from("proyectos")
      .insert({
        organization_id: ctx.organizationId,
        nombre: quote.title,
        cliente_id: quote.cliente_id,
        valor: Number(quote.total) || 0,
        estado: "En curso",
        activo: true,
        fecha_inicio: new Date().toISOString().split("T")[0],
        descripcion: quote.notes || null,
        quote_id: quote.id,
        created_by: ctx.userId,
        otros_campos: { origen_cotizacion: quote.quote_number },
      })
      .select("id")
      .single();

    if (projErr || !project) {
      return { error: projErr?.message || "No se pudo crear el proyecto." };
    }

    await supabase
      .from("quotes")
      .update({
        status: "Convertida",
        converted_project_id: project.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", quote.id)
      .eq("organization_id", ctx.organizationId);

    await notifyOrgUsers({
      organizationId: ctx.organizationId,
      module: "projects",
      title: `Proyecto creado desde ${quote.quote_number}`,
      message: `Se convirtió la cotización "${quote.title}" en un proyecto activo.`,
      actionUrl: `/kore/proyectos/ver/${project.id}`,
    });

    revalidatePath("/kore/cotizaciones");
    revalidatePath("/kore/proyectos");
    return { projectId: project.id };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al convertir cotización.",
    };
  }
}

export async function deleteQuote(
  quoteId: string,
): Promise<{ success?: boolean; error?: string }> {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();
    const { error } = await supabase
      .from("quotes")
      .delete()
      .eq("id", quoteId)
      .eq("organization_id", ctx.organizationId);

    if (error) return { error: error.message };
    revalidatePath("/kore/cotizaciones");
    return { success: true };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Error al eliminar.",
    };
  }
}
