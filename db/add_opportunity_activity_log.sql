-- Agrega fecha de último cambio de etapa y bitácora JSONB en crm_opportunities
-- No destructivo e idempotente. Ejecutar en el SQL Editor de Supabase.

ALTER TABLE public.crm_opportunities
  ADD COLUMN IF NOT EXISTS stage_changed_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS activity_log jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Backfill inicial para registros existentes con bitácora vacía
UPDATE public.crm_opportunities
SET
  stage_changed_at = COALESCE(updated_at, created_at, now()),
  activity_log = jsonb_build_array(
    jsonb_build_object(
      'id', gen_random_uuid()::text,
      'type', 'created',
      'at', COALESCE(created_at, now()),
      'to_stage', stage,
      'note', 'Registro inicial'
    )
  )
WHERE activity_log = '[]'::jsonb;
