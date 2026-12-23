# Migración SQL — Kore BMS Multi-tenant

Script SQL **no destructivo** para preparar la base de datos en **Supabase (PostgreSQL + RLS + Storage)** sin eliminar tablas ni datos existentes. Ejecutar en el **SQL Editor** de Supabase.

```sql
-- ============================================================================
-- KORE BMS MULTI-TENANT — MIGRACIÓN NO DESTRUCTIVA DEFINITIVA
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ORGANIZACIONES (TENANTS)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  legal_name text,
  tax_id text,
  logo_url text,
  primary_color text, -- NULL = usa el color base actual (#B7494E)
  currency text NOT NULL DEFAULT 'GTQ' CHECK (currency IN ('GTQ', 'USD')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Seed inicial (idempotente) para kore / SysGob Jiménez y Pinto S.A.
INSERT INTO public.organizations (id, name, legal_name, tax_id, currency, status)
SELECT
  '00000000-0000-0000-0000-000000000001'::uuid,
  'kore',
  'SysGob Jiménez y Pinto S.A.',
  'CF',
  'GTQ',
  'active'
WHERE NOT EXISTS (
  SELECT 1 FROM public.organizations WHERE id = '00000000-0000-0000-0000-000000000001'::uuid
);

-- 2. EXTENDER TABLAS EXISTENTES (NO DESTRUCTIVO) + BACKFILL
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS is_super_admin boolean NOT NULL DEFAULT false;

UPDATE public.profiles
SET organization_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE organization_id IS NULL;

-- Promover a Super Admin a los perfiles que ya tienen rol = 'super'
UPDATE public.profiles
SET is_super_admin = true
WHERE lower(coalesce(rol, '')) = 'super';

ALTER TABLE public.pro_clientes
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS contact_name text,
  ADD COLUMN IF NOT EXISTS notes text;

UPDATE public.pro_clientes
SET organization_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE organization_id IS NULL;

ALTER TABLE public.proyectos
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS fecha_inicio date,
  ADD COLUMN IF NOT EXISTS descripcion text,
  ADD COLUMN IF NOT EXISTS quote_id uuid;

UPDATE public.proyectos
SET organization_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE organization_id IS NULL;

ALTER TABLE public.pro_deducciones
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;

UPDATE public.pro_deducciones
SET organization_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE organization_id IS NULL;

ALTER TABLE public.pro_mantenimientos
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS metodo_pago text,
  ADD COLUMN IF NOT EXISTS referencia text,
  ADD COLUMN IF NOT EXISTS comprobante_url text;

UPDATE public.pro_mantenimientos
SET organization_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE organization_id IS NULL;

ALTER TABLE public.pro_gastos
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS proveedor text,
  ADD COLUMN IF NOT EXISTS metodo_pago text DEFAULT 'Transferencia',
  ADD COLUMN IF NOT EXISTS es_deducible boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS comprobante_url text;

UPDATE public.pro_gastos
SET organization_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE organization_id IS NULL;

ALTER TABLE public.pro_ingresos
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS proyecto_id uuid REFERENCES public.proyectos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS metodo_pago text DEFAULT 'Transferencia',
  ADD COLUMN IF NOT EXISTS referencia text,
  ADD COLUMN IF NOT EXISTS comprobante_url text,
  ADD COLUMN IF NOT EXISTS estado text DEFAULT 'activo';

UPDATE public.pro_ingresos
SET organization_id = '00000000-0000-0000-0000-000000000001'::uuid
WHERE organization_id IS NULL;

ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;

UPDATE public.push_subscriptions ps
SET organization_id = coalesce(
  (SELECT p.organization_id FROM public.profiles p WHERE p.id = ps.user_id),
  '00000000-0000-0000-0000-000000000001'::uuid
)
WHERE ps.organization_id IS NULL;

-- 3. FUNCIONES HELPER SECURITY DEFINER (EVITAN RECURSIÓN EN RLS)
CREATE OR REPLACE FUNCTION public.current_user_org_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_current_user_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((SELECT is_super_admin FROM public.profiles WHERE id = auth.uid()), false);
$$;

CREATE OR REPLACE FUNCTION public.is_current_user_org_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT lower(coalesce(rol, '')) IN ('admin', 'super') OR is_super_admin
    FROM public.profiles
    WHERE id = auth.uid()
  ), false);
$$;

-- Trigger de compatibilidad: autocompleta organization_id en inserts si viene NULL
CREATE OR REPLACE FUNCTION public.set_default_organization_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS NULL THEN
    NEW.organization_id := public.current_user_org_id();
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'pro_clientes', 'proyectos', 'pro_deducciones',
    'pro_mantenimientos', 'pro_gastos', 'pro_ingresos', 'push_subscriptions'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_default_org ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_default_org BEFORE INSERT ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_default_organization_id()',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 4. TABLAS NUEVAS DEL BMS

-- 4.1 Pipeline de oportunidades (CRM)
CREATE TABLE IF NOT EXISTS public.crm_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cliente_id uuid REFERENCES public.pro_clientes(id) ON DELETE SET NULL,
  title text NOT NULL,
  stage text NOT NULL DEFAULT 'Prospecto'
    CHECK (stage IN ('Prospecto', 'Propuesta enviada', 'Negociación', 'Ganado', 'Perdido')),
  estimated_amount numeric(14,2) NOT NULL DEFAULT 0,
  expected_close_date date,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4.2 Cotizaciones e ítems
CREATE TABLE IF NOT EXISTS public.quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  cliente_id uuid REFERENCES public.pro_clientes(id) ON DELETE SET NULL,
  opportunity_id uuid REFERENCES public.crm_opportunities(id) ON DELETE SET NULL,
  quote_number text NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'Borrador'
    CHECK (status IN ('Borrador', 'Enviada', 'Aprobada', 'Rechazada', 'Convertida')),
  valid_until date,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  discount_total numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  notes text,
  terms text,
  converted_project_id uuid REFERENCES public.proyectos(id) ON DELETE SET NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.quote_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quote_id uuid NOT NULL REFERENCES public.quotes(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric(12,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  discount numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  line_total numeric(14,2) NOT NULL DEFAULT 0,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4.3 Hitos / Entregables y Adjuntos de Proyectos
CREATE TABLE IF NOT EXISTS public.project_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  proyecto_id uuid NOT NULL REFERENCES public.proyectos(id) ON DELETE CASCADE,
  title text NOT NULL,
  assignee_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  due_date date,
  status text NOT NULL DEFAULT 'Pendiente'
    CHECK (status IN ('Pendiente', 'En progreso', 'Completado')),
  position integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  proyecto_id uuid NOT NULL REFERENCES public.proyectos(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('link', 'file')),
  title text NOT NULL,
  url text NOT NULL, -- URL externa o storage path en bucket 'bms-files'
  file_name text,
  mime_type text,
  file_size bigint,
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 4.4 Plan de Pagos / Cuentas por Cobrar
CREATE TABLE IF NOT EXISTS public.payment_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  proyecto_id uuid NOT NULL REFERENCES public.proyectos(id) ON DELETE CASCADE,
  concept text NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount >= 0),
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'Pendiente'
    CHECK (status IN ('Pendiente', 'Vencido', 'Pagado')),
  paid_at timestamptz,
  payment_method text CHECK (payment_method IN ('Transferencia', 'Depósito', 'Efectivo') OR payment_method IS NULL),
  reference_number text,
  receipt_path text, -- storage path en 'bms-files'
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4.5 Notificaciones Persistentes y Preferencias por Usuario
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  module text NOT NULL CHECK (module IN ('clients', 'quotes', 'projects', 'finance', 'expenses', 'system')),
  title text NOT NULL,
  message text NOT NULL,
  action_url text,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  master_enabled boolean NOT NULL DEFAULT true,
  clients_enabled boolean NOT NULL DEFAULT true,
  quotes_enabled boolean NOT NULL DEFAULT true,
  projects_enabled boolean NOT NULL DEFAULT true,
  finance_enabled boolean NOT NULL DEFAULT true,
  expenses_enabled boolean NOT NULL DEFAULT true,
  system_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

-- Trigger para inicializar notification_preferences por usuario
CREATE OR REPLACE FUNCTION public.ensure_notification_preferences()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS NOT NULL THEN
    INSERT INTO public.notification_preferences (organization_id, user_id)
    VALUES (NEW.organization_id, NEW.id)
    ON CONFLICT (organization_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_notification_prefs ON public.profiles;
CREATE TRIGGER trg_profiles_notification_prefs
AFTER INSERT OR UPDATE OF organization_id ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.ensure_notification_preferences();

INSERT INTO public.notification_preferences (organization_id, user_id)
SELECT organization_id, id FROM public.profiles WHERE organization_id IS NOT NULL
ON CONFLICT (organization_id, user_id) DO NOTHING;

-- 5. ÍNDICES
CREATE INDEX IF NOT EXISTS idx_profiles_org ON public.profiles(organization_id);
CREATE INDEX IF NOT EXISTS idx_clientes_org ON public.pro_clientes(organization_id);
CREATE INDEX IF NOT EXISTS idx_proyectos_org ON public.proyectos(organization_id);
CREATE INDEX IF NOT EXISTS idx_deducciones_org ON public.pro_deducciones(organization_id);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_org ON public.pro_mantenimientos(organization_id);
CREATE INDEX IF NOT EXISTS idx_gastos_org_proj ON public.pro_gastos(organization_id, proyecto_id);
CREATE INDEX IF NOT EXISTS idx_ingresos_org_proj ON public.pro_ingresos(organization_id, proyecto_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_org_stage ON public.crm_opportunities(organization_id, stage);
CREATE INDEX IF NOT EXISTS idx_quotes_org_status ON public.quotes(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_milestones_proj ON public.project_milestones(organization_id, proyecto_id);
CREATE INDEX IF NOT EXISTS idx_attachments_proj ON public.project_attachments(organization_id, proyecto_id);
CREATE INDEX IF NOT EXISTS idx_payment_plans_org_due ON public.payment_plans(organization_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(organization_id, user_id, is_read, created_at DESC);

-- 6. REEMPLAZAR POLÍTICAS RLS ABIERTAS POR AISLAMIENTO MULTI-TENANT ESTRICTO

-- Eliminar políticas permisivas actuales
DROP POLICY IF EXISTS "Acceso total para usuarios autenticados" ON public.profiles;
DROP POLICY IF EXISTS "Permitir todo a usuarios autenticados" ON public.pro_clientes;
DROP POLICY IF EXISTS "Permitir todo a usuarios autenticados" ON public.proyectos;
DROP POLICY IF EXISTS "Permitir todo a usuarios autenticados" ON public.pro_deducciones;
DROP POLICY IF EXISTS "Permitir todo a usuarios autenticados" ON public.pro_mantenimientos;
DROP POLICY IF EXISTS "Solo admins gestionan gastos" ON public.pro_gastos;
DROP POLICY IF EXISTS "Acceso total para usuarios autenticados" ON public.pro_ingresos;

-- Habilitar RLS en todas las tablas del BMS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proyectos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_deducciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_mantenimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_gastos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pro_ingresos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quote_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Organizations
DROP POLICY IF EXISTS orgs_select ON public.organizations;
CREATE POLICY orgs_select ON public.organizations
  FOR SELECT USING (id = public.current_user_org_id() OR public.is_current_user_super_admin());

DROP POLICY IF EXISTS orgs_super_all ON public.organizations;
CREATE POLICY orgs_super_all ON public.organizations
  FOR ALL USING (public.is_current_user_super_admin())
  WITH CHECK (public.is_current_user_super_admin());

-- Profiles (aislado por empresa; solo super admin cruza empresas)
DROP POLICY IF EXISTS profiles_org_select ON public.profiles;
CREATE POLICY profiles_org_select ON public.profiles
  FOR SELECT USING (
    organization_id = public.current_user_org_id()
    OR id = auth.uid()
    OR public.is_current_user_super_admin()
  );

DROP POLICY IF EXISTS profiles_org_insert ON public.profiles;
CREATE POLICY profiles_org_insert ON public.profiles
  FOR INSERT WITH CHECK (
    (organization_id = public.current_user_org_id() AND public.is_current_user_org_admin() AND is_super_admin = false)
    OR public.is_current_user_super_admin()
  );

DROP POLICY IF EXISTS profiles_org_update ON public.profiles;
CREATE POLICY profiles_org_update ON public.profiles
  FOR UPDATE USING (
    id = auth.uid()
    OR (organization_id = public.current_user_org_id() AND public.is_current_user_org_admin())
    OR public.is_current_user_super_admin()
  )
  WITH CHECK (
    (organization_id = public.current_user_org_id() AND is_super_admin = false)
    OR public.is_current_user_super_admin()
  );

-- Tablas de negocio existentes + nuevas: tenant-scoped estricto
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'pro_clientes', 'proyectos', 'pro_deducciones', 'pro_mantenimientos', 'pro_ingresos',
    'crm_opportunities', 'quotes', 'quote_items',
    'project_milestones', 'project_attachments', 'payment_plans'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_tenant_all ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_tenant_all ON public.%I FOR ALL TO authenticated
       USING (organization_id = public.current_user_org_id() OR public.is_current_user_super_admin())
       WITH CHECK (organization_id = public.current_user_org_id() OR public.is_current_user_super_admin())',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Gastos: aislado por empresa y restringido a admins de esa empresa (o super admin)
DROP POLICY IF EXISTS pro_gastos_tenant_admin ON public.pro_gastos;
CREATE POLICY pro_gastos_tenant_admin ON public.pro_gastos
  FOR ALL TO authenticated
  USING (
    (organization_id = public.current_user_org_id() AND public.is_current_user_org_admin())
    OR public.is_current_user_super_admin()
  )
  WITH CHECK (
    (organization_id = public.current_user_org_id() AND public.is_current_user_org_admin())
    OR public.is_current_user_super_admin()
  );

-- Notificaciones: cada usuario ve y marca leídas solo las suyas dentro de su empresa
DROP POLICY IF EXISTS notifications_user_select ON public.notifications;
CREATE POLICY notifications_user_select ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND organization_id = public.current_user_org_id());

DROP POLICY IF EXISTS notifications_user_update ON public.notifications;
CREATE POLICY notifications_user_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND organization_id = public.current_user_org_id())
  WITH CHECK (user_id = auth.uid() AND organization_id = public.current_user_org_id());

DROP POLICY IF EXISTS notifications_org_insert ON public.notifications;
CREATE POLICY notifications_org_insert ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (organization_id = public.current_user_org_id() OR public.is_current_user_super_admin());

-- Preferencias de notificación y suscripciones push
DROP POLICY IF EXISTS notif_prefs_user_all ON public.notification_preferences;
CREATE POLICY notif_prefs_user_all ON public.notification_preferences
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND organization_id = public.current_user_org_id())
  WITH CHECK (user_id = auth.uid() AND organization_id = public.current_user_org_id());

DROP POLICY IF EXISTS push_subs_user_all ON public.push_subscriptions;
CREATE POLICY push_subs_user_all ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = auth.uid() AND organization_id = public.current_user_org_id())
  WITH CHECK (user_id = auth.uid() AND organization_id = public.current_user_org_id());

-- 7. SUPABASE STORAGE: BUCKET PRIVADO 'bms-files' ({organization_id}/...)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'bms-files',
  'bms-files',
  false,
  15728640, -- 15 MB
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS bms_files_select ON storage.objects;
CREATE POLICY bms_files_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'bms-files'
    AND (
      (storage.foldername(name))[1] = public.current_user_org_id()::text
      OR public.is_current_user_super_admin()
    )
  );

DROP POLICY IF EXISTS bms_files_insert ON storage.objects;
CREATE POLICY bms_files_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'bms-files'
    AND (
      (storage.foldername(name))[1] = public.current_user_org_id()::text
      OR public.is_current_user_super_admin()
    )
  );

DROP POLICY IF EXISTS bms_files_delete ON storage.objects;
CREATE POLICY bms_files_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'bms-files'
    AND (
      (storage.foldername(name))[1] = public.current_user_org_id()::text
      OR public.is_current_user_super_admin()
    )
  );
```
