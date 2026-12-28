export type CurrencyCode = "GTQ" | "USD";
export type OrganizationStatus = "active" | "suspended";

export interface Organization {
  id: string;
  name: string;
  legal_name: string | null;
  tax_id: string | null;
  logo_url: string | null;
  logo_signed_url?: string | null;
  primary_color: string | null;
  currency: CurrencyCode;
  status: OrganizationStatus;
  created_at: string;
  updated_at: string;
}

export interface TenantProfile {
  id: string;
  nombre: string | null;
  email: string | null;
  rol: string | null;
  activo: boolean | null;
  is_super_admin: boolean;
  organization_id: string | null;
  avatar_url?: string | null;
  telefono?: string | null;
  created_at?: string | null;
}

export type NotificationModule =
  | "clients"
  | "quotes"
  | "projects"
  | "finance"
  | "expenses"
  | "system";

export interface BmsNotification {
  id: string;
  organization_id: string;
  user_id: string;
  module: NotificationModule;
  title: string;
  message: string;
  action_url: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  requires_ack?: boolean;
  acknowledged_at?: string | null;
  snoozed_until?: string | null;
  push_sent_at?: string | null;
  reminder_key?: string | null;
}

export interface NotificationPreferences {
  id?: string;
  organization_id: string;
  user_id: string;
  master_enabled: boolean;
  clients_enabled: boolean;
  quotes_enabled: boolean;
  projects_enabled: boolean;
  finance_enabled: boolean;
  expenses_enabled: boolean;
  system_enabled: boolean;
  updated_at?: string;
}

export type OpportunityStage =
  | "Prospecto"
  | "Propuesta enviada"
  | "Negociación"
  | "Ganado"
  | "Perdido";

export const OPPORTUNITY_STAGES: readonly OpportunityStage[] = [
  "Prospecto",
  "Propuesta enviada",
  "Negociación",
  "Ganado",
  "Perdido",
] as const;

export type OpportunityActivityType =
  | "created"
  | "stage_change"
  | "followup_call"
  | "updated";

export interface OpportunityActivityEntry {
  id: string;
  type: OpportunityActivityType;
  at: string; // ISO timestamp
  user_id?: string | null;
  user_name?: string | null;
  from_stage?: OpportunityStage | null;
  to_stage?: OpportunityStage | null;
  next_followup_date?: string | null; // YYYY-MM-DD
  note?: string | null;
}

export interface CrmOpportunity {
  id: string;
  organization_id: string;
  cliente_id: string | null;
  title: string;
  stage: OpportunityStage;
  estimated_amount: number;
  expected_close_date: string | null;
  owner_id: string | null;
  notes: string | null;
  stage_changed_at?: string | null;
  activity_log?: OpportunityActivityEntry[];
  created_at: string;
  updated_at: string;
  cliente?: { id: string; nombre: string } | null;
  owner?: { id: string; nombre: string | null } | null;
}

export type QuoteStatus =
  | "Borrador"
  | "Enviada"
  | "Aprobada"
  | "Rechazada"
  | "Convertida";

export const QUOTE_STATUSES: readonly QuoteStatus[] = [
  "Borrador",
  "Enviada",
  "Aprobada",
  "Rechazada",
  "Convertida",
] as const;

export interface QuoteItem {
  id?: string;
  organization_id?: string;
  quote_id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  line_total: number;
  position: number;
}

export interface Quote {
  id: string;
  organization_id: string;
  cliente_id: string | null;
  opportunity_id: string | null;
  quote_number: string;
  title: string;
  status: QuoteStatus;
  valid_until: string | null;
  subtotal: number;
  discount_total: number;
  total: number;
  notes: string | null;
  terms: string | null;
  converted_project_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  cliente?: {
    id: string;
    nombre: string;
    legal_name?: string | null;
    nit?: string | null;
    address?: string | null;
    telefono?: string | null;
    correo?: string | null;
  } | null;
  items?: QuoteItem[];
}

export type MilestoneStatus = "Pendiente" | "En progreso" | "Completado";

export const MILESTONE_STATUSES: readonly MilestoneStatus[] = [
  "Pendiente",
  "En progreso",
  "Completado",
] as const;

export interface ProjectMilestone {
  id: string;
  organization_id: string;
  proyecto_id: string;
  title: string;
  assignee_id: string | null;
  due_date: string | null;
  status: MilestoneStatus;
  position: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  assignee?: { id: string; nombre: string | null } | null;
}

export interface ProjectAttachment {
  id: string;
  organization_id: string;
  proyecto_id: string;
  kind: "link" | "file";
  title: string;
  url: string;
  file_name: string | null;
  mime_type: string | null;
  file_size: number | null;
  uploaded_by: string | null;
  created_at: string;
}

export type PaymentPlanStatus = "Pendiente" | "Vencido" | "Pagado";
export type PaymentMethod = "Transferencia" | "Depósito" | "Efectivo";

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  "Transferencia",
  "Depósito",
  "Efectivo",
] as const;

export interface PaymentPlan {
  id: string;
  organization_id: string;
  proyecto_id: string;
  concept: string;
  amount: number;
  due_date: string;
  status: PaymentPlanStatus;
  computed_status: PaymentPlanStatus;
  paid_at: string | null;
  payment_method: PaymentMethod | null;
  reference_number: string | null;
  receipt_path: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  proyecto?: {
    id: string;
    nombre: string;
    cliente?: { id: string; nombre: string } | null;
  } | null;
}

export const EXPENSE_CATEGORIES = [
  "Hosting/Vercel/Supabase",
  "Dominios",
  "Honorarios",
  "Oficina",
  "Transporte",
  "Software/Suscripciones",
  "Otros",
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface BmsExpense {
  id: string;
  organization_id: string;
  tipo: string;
  descripcion: string;
  proveedor: string | null;
  monto: number;
  usuario_id: string;
  fecha: string;
  estado: string | null;
  metodo_pago: string | null;
  es_deducible: boolean;
  proyecto_id: string | null;
  comprobante_url: string | null;
  created_at: string | null;
  proyecto?: { id: string; nombre: string } | null;
}

export interface DashboardKpiData {
  currency: CurrencyCode;
  cobradoMes: number;
  porCobrarTotal: number;
  porCobrarVencido: number;
  gastosMes: number;
  utilidadNetaMes: number;
  proximosCobros: Array<{
    id: string;
    concept: string;
    amount: number;
    due_date: string;
    status: PaymentPlanStatus;
    proyecto_id: string;
    proyecto_nombre: string;
  }>;
  proximosEntregables: Array<{
    id: string;
    title: string;
    due_date: string | null;
    status: MilestoneStatus;
    proyecto_id: string;
    proyecto_nombre: string;
  }>;
  proyectosActivos: Array<{
    id: string;
    nombre: string;
    estado: string;
    valor: number;
    fecha_entrega: string | null;
  }>;
  ultimosGastos: Array<{
    id: string;
    tipo: string;
    descripcion: string;
    proveedor: string | null;
    monto: number;
    fecha: string;
    es_deducible: boolean;
  }>;
  alertasRecientes: BmsNotification[];
}

export const MODULE_LABELS: Record<NotificationModule, string> = {
  clients: "Clientes",
  quotes: "Cotizaciones",
  projects: "Proyectos",
  finance: "Cobros y Finanzas",
  expenses: "Gastos",
  system: "Sistema",
};

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = "GTQ",
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(currency === "USD" ? "en-US" : "es-GT", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function isValidHexColor(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}
