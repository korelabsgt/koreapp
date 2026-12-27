import { z } from "zod";

export const clienteSchema = z.object({
  nombre: z.string().min(1, "El nombre del cliente es requerido"),
  legal_name: z.string().optional().or(z.literal("")),
  nit: z.string().trim().min(1, "El NIT es requerido"),
  address: z.string().optional().or(z.literal("")),
  contact_name: z.string().optional().or(z.literal("")),
  telefono: z.string().trim().min(1, "El teléfono es requerido"),
  correo: z.string().email("Correo inválido").optional().or(z.literal("")),
  departamento: z.string().optional().or(z.literal("")),
  municipio: z.string().optional().or(z.literal("")),
  notes: z.string().optional().or(z.literal("")),
});

export type ClienteFormValues = z.infer<typeof clienteSchema>;
