"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireTenantContext } from "@/lib/bms/tenant";
import { createClient } from "@/utils/supabase/server";
import {
  Cliente,
  DeduccionItem,
  OtrosCamposProyecto,
  Proyecto,
  ProyectoFormValues,
  normalizeEstadoProyecto,
  proyectoSchema,
} from "@/components/(Kore)/proyectos/lib/zod";

function toDateMiddayGTM(value: string | undefined | null): string | null {
  if (!value || value.trim() === "") return null;
  const trimmed = value.trim();
  const isYYYYMMDD = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  return isYYYYMMDD ? `${trimmed}T12:00:00-06:00` : trimmed;
}

function toIsoDateOnly(value: string | undefined | null): string | null {
  if (!value || value.trim() === "") return null;
  const datePart = value.trim().split("T")[0];
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : null;
}

function buildDeducciones(
  deducciones: DeduccionItem[],
  proyectoId: string,
  organizationId: string,
) {
  return deducciones.map((d) => ({
    organization_id: organizationId,
    proyecto_id: proyectoId,
    tipo: d.tipo,
    porcentaje: Number(d.porcentaje) || 0,
    descripcion: d.descripcion || null,
    usuario_id: d.usuario_id || null,
  }));
}

async function findOrCreateCliente(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  data: Partial<ProyectoFormValues>,
): Promise<string | null> {
  if (!data.cliente_nombre?.trim()) return null;

  const { data: existing } = await supabase
    .from("pro_clientes")
    .select("id")
    .eq("organization_id", organizationId)
    .ilike("nombre", data.cliente_nombre.trim())
    .maybeSingle();

  if (existing?.id) {
    const patch: Record<string, string> = {};
    if (data.cliente_telefono) patch.telefono = data.cliente_telefono.trim();
    if (data.cliente_correo) patch.correo = data.cliente_correo.trim();
    if (data.cliente_nit) patch.nit = data.cliente_nit.trim();
    if (Object.keys(patch).length > 0) {
      await supabase
        .from("pro_clientes")
        .update(patch)
        .eq("id", existing.id)
        .eq("organization_id", organizationId);
    }
    return existing.id;
  }

  const { data: newCliente, error } = await supabase
    .from("pro_clientes")
    .insert([
      {
        organization_id: organizationId,
        nombre: data.cliente_nombre.trim(),
        nit: data.cliente_nit?.trim() || null,
        telefono: data.cliente_telefono?.trim() || null,
        correo: data.cliente_correo?.trim() || null,
      },
    ])
    .select("id")
    .single();

  if (error) {
    return null;
  }
  return newCliente?.id ?? null;
}

interface RawDeduccion {
  tipo: string;
  porcentaje?: number | null;
  descripcion?: string | null;
  usuario_id?: string | null;
}

interface RawProyecto {
  id: string;
  nombre: string;
  descripcion?: string | null;
  valor?: number | null;
  fecha_inicio?: string | null;
  fecha_entrega?: string | null;
  estado: string;
  activo: boolean;
  created_at: string;
  created_by?: string;
  cliente_id?: string | null;
  otros_campos?: OtrosCamposProyecto | null;
  pro_clientes?: Cliente | null;
  pro_deducciones?: RawDeduccion[] | null;
}

function mapRawProyecto(
  p: RawProyecto,
  profilesMap: Map<string, string>,
  includeClienteObj = false,
): Proyecto {
  const cliente = p.pro_clientes || {};
  const rawDeds: RawDeduccion[] = p.pro_deducciones || [];

  const deducciones = rawDeds.map((d) => ({
    tipo: d.tipo,
    porcentaje: Number(d.porcentaje) || 0,
    descripcion: d.descripcion || "",
    usuario_id: d.usuario_id || "",
    usuario_nombre: d.usuario_id ? profilesMap.get(d.usuario_id) || "" : "",
  }));

  const comisionDeds = rawDeds.filter(
    (d) => d.tipo === "Comisión" || d.tipo === "vendedor" || d.tipo === "Vendedor",
  );
  const ivaDeds = rawDeds.filter((d) => d.tipo === "IVA" || d.tipo === "iva");
  const docDeds = rawDeds.filter(
    (d) => d.tipo === "Documentación" || d.tipo === "doc",
  );
  const mantDeds = rawDeds.filter(
    (d) => d.tipo === "Mantenimiento" || d.tipo === "mantenimiento",
  );
  const desarrolloDeds = rawDeds.filter(
    (d) =>
      d.tipo === "Desarrollo" ||
      d.tipo === "desarrollo" ||
      d.tipo === "Desarrollador",
  );

  const sumPct = (arr: RawDeduccion[]) =>
    arr.reduce((acc, d) => acc + (Number(d.porcentaje) || 0), 0);

  const resolveAssignedNames = (items: RawDeduccion[]) => {
    const assignedItems = items.filter((d) => d.usuario_id);
    if (assignedItems.length > 0) {
      const names = assignedItems
        .map(
          (d) =>
            (d.usuario_id ? profilesMap.get(d.usuario_id) : "") ||
            d.descripcion ||
            "",
        )
        .filter(Boolean);
      const uniqueNames = Array.from(new Set(names));
      if (uniqueNames.length > 0) return uniqueNames.join(", ");
    }
    return items[0]?.descripcion || "";
  };

  return {
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion ?? null,
    valor: Number(p.valor) || 0,
    precio: Number(p.valor) || 0,
    fecha_inicio: p.fecha_inicio ?? null,
    fecha_entrega: p.fecha_entrega ?? null,
    estado: normalizeEstadoProyecto(p.estado),
    activo: p.activo,
    created_at: p.created_at,
    created_by: p.created_by,
    cliente_id: p.cliente_id,
    cliente_nombre: cliente.nombre || "",
    cliente_nit: cliente.nit || "",
    cliente_telefono: cliente.telefono || "",
    cliente_correo: cliente.correo || "",
    vendedor_id:
      (comisionDeds.find((d) => d.usuario_id) || comisionDeds[0])?.usuario_id ||
      "",
    vendedor_nombre: resolveAssignedNames(comisionDeds),
    desarrollador_id:
      (desarrolloDeds.find((d) => d.usuario_id) || desarrolloDeds[0])
        ?.usuario_id || "",
    desarrollador_nombre: resolveAssignedNames(desarrolloDeds),
    mantenimiento: sumPct(mantDeds),
    deducciones: deducciones.filter(
      (d) => d.tipo !== "Mantenimiento" && d.tipo !== "mantenimiento",
    ),
    aplica_vendedor: comisionDeds.length > 0,
    porcentaje_vendedor: sumPct(comisionDeds),
    aplica_iva: ivaDeds.length > 0,
    porcentaje_iva: sumPct(ivaDeds),
    aplica_doc: docDeds.length > 0,
    porcentaje_doc: sumPct(docDeds),
    aplica_mantenimiento:
      mantDeds.length > 0 || p.otros_campos?.mantenimiento_activo === true,
    monto_mantenimiento: sumPct(mantDeds),
    aplica_desarrollo: desarrolloDeds.length > 0,
    porcentaje_desarrollo: sumPct(desarrolloDeds),
    mantenimiento_categoria: mantDeds[0]?.descripcion ?? null,
    mantenimiento_fecha: null,
    resto_desarrollo: null,
    otros_campos: p.otros_campos,
    mantenimiento_activo: p.otros_campos?.mantenimiento_activo ?? false,
    mantenimiento_fecha_cobro: p.otros_campos?.mantenimiento_fecha_cobro ?? null,
    monto_mensual_fijo: p.otros_campos?.monto_mensual_fijo ?? null,
    ...(includeClienteObj ? { pro_clientes: p.pro_clientes } : {}),
  };
}

export async function getProyectos(): Promise<Proyecto[]> {
  let ctx;
  try {
    ctx = await requireTenantContext();
  } catch {
    return [];
  }

  const supabase = await createClient();
  const [{ data, error }, { data: profiles }] = await Promise.all([
    supabase
      .from("proyectos")
      .select(`*, pro_clientes(*), pro_deducciones(*)`)
      .eq("organization_id", ctx.organizationId)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, nombre")
      .eq("organization_id", ctx.organizationId),
  ]);

  if (error) {
    return [];
  }

  const profilesMap = new Map<string, string>(
    (profiles || []).map((p: { id: string; nombre?: string | null }) => [
      p.id,
      p.nombre || "Usuario",
    ]),
  );

  return ((data || []) as RawProyecto[]).map((p) =>
    mapRawProyecto(p, profilesMap),
  );
}

export async function getProyectoById(id: string): Promise<Proyecto | null> {
  if (!id) return null;

  let ctx;
  try {
    ctx = await requireTenantContext();
  } catch {
    return null;
  }

  const supabase = await createClient();
  const [{ data: rawP, error }, { data: profiles }] = await Promise.all([
    supabase
      .from("proyectos")
      .select(`*, pro_clientes(*), pro_deducciones(*)`)
      .eq("id", id)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, nombre")
      .eq("organization_id", ctx.organizationId),
  ]);

  if (error || !rawP) {
    return null;
  }

  const profilesMap = new Map<string, string>(
    (profiles || []).map((prof: { id: string; nombre?: string | null }) => [
      prof.id,
      prof.nombre || "Usuario",
    ]),
  );

  return mapRawProyecto(rawP as RawProyecto, profilesMap, true);
}

export async function createProyecto(rawData: ProyectoFormValues) {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const parseResult = proyectoSchema.safeParse(rawData);
    if (!parseResult.success) {
      return {
        error:
          parseResult.error.issues[0]?.message ||
          "Datos de formulario inválidos.",
      };
    }

    const data = parseResult.data;
    const clienteId = await findOrCreateCliente(
      supabase,
      ctx.organizationId,
      data,
    );

    const { data: proyecto, error: proyectoError } = await supabase
      .from("proyectos")
      .insert([
        {
          organization_id: ctx.organizationId,
          nombre: data.nombre.trim(),
          descripcion: data.descripcion?.trim() || null,
          valor: Number(data.precio) || 0,
          fecha_inicio: toIsoDateOnly(data.fecha_inicio),
          fecha_entrega: toDateMiddayGTM(data.fecha_entrega),
          estado: normalizeEstadoProyecto(data.estado),
          cliente_id: clienteId,
          created_by: ctx.userId,
          activo: true,
          otros_campos: {
            mantenimiento_activo: Boolean(
              data.monto_mensual_fijo && data.monto_mensual_fijo > 0,
            ),
            monto_mensual_fijo: data.monto_mensual_fijo || 0,
            mantenimiento_fecha_cobro: toDateMiddayGTM(
              data.mantenimiento_fecha_cobro,
            ),
          },
        },
      ])
      .select("id")
      .single();

    if (proyectoError || !proyecto) {
      return { error: "Error interno al crear el proyecto." };
    }

    const deducciones = buildDeducciones(
      data.deducciones || [],
      proyecto.id,
      ctx.organizationId,
    );

    if (deducciones.length > 0) {
      await supabase.from("pro_deducciones").insert(deducciones);
    }

    revalidatePath("/kore/proyectos");
    return { success: true, proyecto_id: proyecto.id };
  } catch {
    return { error: "Ocurrió un error inesperado al procesar la solicitud." };
  }
}

export async function updateProyecto(
  id: string,
  rawData: Partial<ProyectoFormValues>,
) {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const parseResult = proyectoSchema.partial().safeParse(rawData);
    if (!parseResult.success) {
      return {
        error:
          parseResult.error.issues[0]?.message ||
          "Datos de formulario inválidos.",
      };
    }
    const data = parseResult.data;

    let clienteId: string | null | undefined = undefined;
    if (data.cliente_nombre !== undefined) {
      clienteId = await findOrCreateCliente(supabase, ctx.organizationId, data);
    }

    const patch: Record<string, unknown> = {};
    if (data.nombre !== undefined) patch.nombre = data.nombre.trim();
    if (data.descripcion !== undefined) {
      patch.descripcion = data.descripcion?.trim() || null;
    }
    if (data.precio !== undefined) patch.valor = Number(data.precio);
    if (data.fecha_inicio !== undefined) {
      patch.fecha_inicio = toIsoDateOnly(data.fecha_inicio);
    }
    if (data.fecha_entrega !== undefined) {
      patch.fecha_entrega = toDateMiddayGTM(data.fecha_entrega);
    }
    if (data.estado !== undefined) {
      patch.estado = normalizeEstadoProyecto(data.estado);
    }
    if (clienteId !== undefined) patch.cliente_id = clienteId;

    if (
      data.monto_mensual_fijo !== undefined ||
      data.mantenimiento_fecha_cobro !== undefined
    ) {
      const { data: currentProyecto } = await supabase
        .from("proyectos")
        .select("otros_campos")
        .eq("id", id)
        .eq("organization_id", ctx.organizationId)
        .single();
      const otrosCampos = (currentProyecto?.otros_campos ||
        {}) as OtrosCamposProyecto;
      patch.otros_campos = {
        ...otrosCampos,
        mantenimiento_activo: Boolean(
          data.monto_mensual_fijo && data.monto_mensual_fijo > 0,
        ),
        monto_mensual_fijo:
          data.monto_mensual_fijo !== undefined
            ? data.monto_mensual_fijo || 0
            : otrosCampos.monto_mensual_fijo || 0,
        mantenimiento_fecha_cobro:
          data.mantenimiento_fecha_cobro !== undefined
            ? toDateMiddayGTM(data.mantenimiento_fecha_cobro)
            : otrosCampos.mantenimiento_fecha_cobro || null,
      };
    }

    if (Object.keys(patch).length > 0) {
      const { error } = await supabase
        .from("proyectos")
        .update(patch)
        .eq("id", id)
        .eq("organization_id", ctx.organizationId);
      if (error) {
        return { error: "Error interno al actualizar el proyecto." };
      }
    }

    if (data.deducciones !== undefined) {
      const { error: deleteError } = await supabase
        .from("pro_deducciones")
        .delete()
        .eq("proyecto_id", id)
        .eq("organization_id", ctx.organizationId);

      if (deleteError) {
        return { error: "Error al actualizar deducciones." };
      }

      const deducciones = buildDeducciones(
        data.deducciones || [],
        id,
        ctx.organizationId,
      );

      if (deducciones.length > 0) {
        await supabase.from("pro_deducciones").insert(deducciones);
      }
    }

    revalidatePath("/kore/proyectos");
    return { success: true };
  } catch {
    return { error: "Ocurrió un error inesperado al procesar la solicitud." };
  }
}

export async function deleteProyecto(id: string) {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const { error } = await supabase
      .from("proyectos")
      .delete()
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      return { error: "Error interno al eliminar." };
    }

    revalidatePath("/kore/proyectos");
    return { success: true };
  } catch {
    return { error: "Ocurrió un error inesperado al procesar la solicitud." };
  }
}

export async function updateProyectoOtrosCampos(
  id: string,
  otrosCampos: OtrosCamposProyecto,
) {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const { error } = await supabase
      .from("proyectos")
      .update({ otros_campos: otrosCampos })
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      return { error: "Error interno." };
    }

    revalidatePath("/kore/proyectos");
    return { success: true };
  } catch {
    return { error: "Ocurrió un error inesperado." };
  }
}

export async function updateMantenimientoProyecto(
  id: string,
  activo: boolean,
  fechaCobro: string | null,
) {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const { data: currentProyecto } = await supabase
      .from("proyectos")
      .select("otros_campos")
      .eq("id", id)
      .eq("organization_id", ctx.organizationId)
      .single();
    const otrosCampos = currentProyecto?.otros_campos || {};
    const updatedOtrosCampos = {
      ...otrosCampos,
      mantenimiento_activo: activo,
      mantenimiento_fecha_cobro: toDateMiddayGTM(fechaCobro) || null,
    };

    const { error } = await supabase
      .from("proyectos")
      .update({ otros_campos: updatedOtrosCampos })
      .eq("id", id)
      .eq("organization_id", ctx.organizationId);

    if (error) {
      return { error: "Error interno." };
    }

    revalidatePath("/kore/proyectos");
    revalidatePath("/kore/proyectos/mantenimiento");
    return { success: true };
  } catch {
    return { error: "Ocurrió un error inesperado." };
  }
}

export async function getMantenimientoHistorial(proyectoId: string) {
  let ctx;
  try {
    ctx = await requireTenantContext();
  } catch {
    return [];
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("pro_mantenimientos")
    .select("*")
    .eq("proyecto_id", proyectoId)
    .eq("organization_id", ctx.organizationId)
    .order("fecha_pago", { ascending: false });

  if (error) {
    return [];
  }

  return data || [];
}

const registroPagoSchema = z.object({
  proyectoId: z.string().uuid(),
  montoCobrado: z.number().min(0),
  fechaPago: z.string().min(1),
  periodoPagado: z.string().min(1),
  descripcion: z.string(),
  proximaFechaCobro: z.string().nullable(),
});

export async function registrarPagoMantenimiento(
  proyectoId: string,
  montoCobrado: number,
  fechaPago: string,
  periodoPagado: string,
  descripcion: string,
  proximaFechaCobro: string | null,
) {
  try {
    const parseResult = registroPagoSchema.safeParse({
      proyectoId,
      montoCobrado,
      fechaPago,
      periodoPagado,
      descripcion,
      proximaFechaCobro,
    });
    if (!parseResult.success) {
      return { error: "Datos de formulario inválidos." };
    }

    const ctx = await requireTenantContext();
    const supabase = await createClient();
    let username = "Usuario";

    const { data: profile } = await supabase
      .from("profiles")
      .select("nombre")
      .eq("id", ctx.userId)
      .eq("organization_id", ctx.organizationId)
      .maybeSingle();

    if (profile?.nombre) {
      username = profile.nombre;
    }

    const { error: insertError } = await supabase
      .from("pro_mantenimientos")
      .insert([
        {
          organization_id: ctx.organizationId,
          proyecto_id: proyectoId,
          monto_cobrado: montoCobrado,
          fecha_pago: toDateMiddayGTM(fechaPago),
          periodo_pagado: periodoPagado,
          descripcion: `${descripcion} | Confirmado por: ${username}`,
        },
      ]);

    if (insertError) {
      return { error: "Error al insertar el pago." };
    }

    const { data: currentProyecto } = await supabase
      .from("proyectos")
      .select("otros_campos")
      .eq("id", proyectoId)
      .eq("organization_id", ctx.organizationId)
      .single();
    const otrosCampos = currentProyecto?.otros_campos || {};
    const updatedOtrosCampos = { ...otrosCampos };
    let needsUpdate = false;

    if (proximaFechaCobro) {
      updatedOtrosCampos.mantenimiento_fecha_cobro =
        toDateMiddayGTM(proximaFechaCobro);
      needsUpdate = true;
    }

    if (!otrosCampos.monto_mensual_fijo && montoCobrado > 0) {
      const { data: mantDeds } = await supabase
        .from("pro_deducciones")
        .select("id")
        .eq("proyecto_id", proyectoId)
        .eq("organization_id", ctx.organizationId)
        .in("tipo", ["Mantenimiento", "mantenimiento"]);

      if (!mantDeds || mantDeds.length === 0) {
        updatedOtrosCampos.monto_mensual_fijo = montoCobrado;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      await supabase
        .from("proyectos")
        .update({ otros_campos: updatedOtrosCampos })
        .eq("id", proyectoId)
        .eq("organization_id", ctx.organizationId);
    }

    revalidatePath("/kore/proyectos");
    revalidatePath("/kore/proyectos/mantenimiento");
    return { success: true };
  } catch {
    return { error: "Error inesperado al registrar pago." };
  }
}

export async function eliminarPagoMantenimiento(
  pagoId: string,
  proyectoId: string,
  nuevaProximaFecha: string | null,
) {
  try {
    const ctx = await requireTenantContext();
    const supabase = await createClient();

    const { data: pagoOriginal } = await supabase
      .from("pro_mantenimientos")
      .select("*")
      .eq("id", pagoId)
      .eq("organization_id", ctx.organizationId)
      .single();

    const { error: deleteError } = await supabase
      .from("pro_mantenimientos")
      .delete()
      .eq("id", pagoId)
      .eq("organization_id", ctx.organizationId);

    if (deleteError) {
      return { error: "Error interno al eliminar el pago." };
    }

    if (pagoOriginal) {
      let username = "Usuario";
      const { data: profile } = await supabase
        .from("profiles")
        .select("nombre")
        .eq("id", ctx.userId)
        .eq("organization_id", ctx.organizationId)
        .maybeSingle();
      if (profile?.nombre) {
        username = profile.nombre;
      }

      await supabase.from("pro_gastos").insert([
        {
          organization_id: ctx.organizationId,
          proyecto_id: proyectoId,
          tipo: "Anulado",
          monto: 0,
          estado: "anulado",
          fecha: new Date().toISOString(),
          descripcion: `ANULADO: ${pagoOriginal.descripcion} | Anulado por: ${username}`,
          usuario_id: ctx.userId,
        },
      ]);
    }

    const { data: currentProyecto } = await supabase
      .from("proyectos")
      .select("otros_campos")
      .eq("id", proyectoId)
      .eq("organization_id", ctx.organizationId)
      .single();
    const otrosCampos = currentProyecto?.otros_campos || {};
    const updatedOtrosCampos = {
      ...otrosCampos,
      mantenimiento_fecha_cobro: nuevaProximaFecha
        ? toDateMiddayGTM(nuevaProximaFecha)
        : null,
    };

    await supabase
      .from("proyectos")
      .update({ otros_campos: updatedOtrosCampos })
      .eq("id", proyectoId)
      .eq("organization_id", ctx.organizationId);

    revalidatePath("/kore/proyectos");
    revalidatePath("/kore/proyectos/mantenimiento");
    return { success: true };
  } catch {
    return { error: "Ocurrió un error inesperado al eliminar pago." };
  }
}
