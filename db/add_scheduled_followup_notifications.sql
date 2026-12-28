-- Scheduled follow-up notifications (8:00 AM & 2:00 PM America/Guatemala)
-- Adds blocking acknowledgement + push tracking + idempotent reminder keys
-- and schedules Supabase pg_cron + pg_net to call /api/cron/followups.

-- 1. Columns on public.notifications
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS requires_ack boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS acknowledged_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS snoozed_until timestamptz NULL,
  ADD COLUMN IF NOT EXISTS push_sent_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS reminder_key text NULL;

-- Idempotency: prevents duplicate reminders for the same opportunity/date/slot
CREATE UNIQUE INDEX IF NOT EXISTS notifications_reminder_key_uidx
  ON public.notifications (reminder_key)
  WHERE reminder_key IS NOT NULL;

-- Fast lookup for blocking modal (pending ack per tenant user)
CREATE INDEX IF NOT EXISTS notifications_pending_ack_idx
  ON public.notifications (organization_id, user_id, created_at ASC)
  WHERE requires_ack = true AND acknowledged_at IS NULL;

-- Fast lookup for due snoozed notifications
CREATE INDEX IF NOT EXISTS notifications_snoozed_until_idx
  ON public.notifications (organization_id, user_id, snoozed_until ASC)
  WHERE requires_ack = true AND acknowledged_at IS NULL AND snoozed_until IS NOT NULL;

-- Fast lookup for cron endpoint sending pending Web Push notifications
CREATE INDEX IF NOT EXISTS notifications_pending_push_idx
  ON public.notifications (created_at ASC)
  WHERE reminder_key IS NOT NULL AND push_sent_at IS NULL;

-- 2. SQL function that enqueues due follow-up reminders atomically (zero HTTP dependency)
--    Runs twice daily: 08:00 AM (slot '08') and 02:00 PM (slot '14') in America/Guatemala.
CREATE OR REPLACE FUNCTION public.enqueue_followup_reminders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now_gt timestamp := now() AT TIME ZONE 'America/Guatemala';
  v_today date := v_now_gt::date;
  v_slot text := CASE WHEN EXTRACT(HOUR FROM v_now_gt) < 12 THEN '08' ELSE '14' END;
  v_inserted integer := 0;
BEGIN
  WITH due AS (
    SELECT
      o.id AS opportunity_id,
      o.organization_id,
      o.owner_id AS user_id,
      o.title,
      c.nombre AS cliente_nombre,
      o.expected_close_date,
      CASE
        WHEN o.expected_close_date < v_today THEN 'Seguimiento vencido'
        ELSE 'Seguimiento programado'
      END AS notif_title,
      CASE
        WHEN o.expected_close_date < v_today THEN
          format(
            'Tienes un seguimiento vencido (%s): %s%s.',
            to_char(o.expected_close_date, 'DD/MM/YYYY'),
            o.title,
            CASE WHEN c.nombre IS NOT NULL AND c.nombre <> '' THEN ' · ' || c.nombre ELSE '' END
          )
        ELSE
          format(
            'Hoy tienes seguimiento agendado: %s%s.',
            o.title,
            CASE WHEN c.nombre IS NOT NULL AND c.nombre <> '' THEN ' · ' || c.nombre ELSE '' END
          )
      END AS notif_message,
      format('followup:%s:%s:%s', o.id::text, v_today::text, v_slot) AS rem_key
    FROM public.crm_opportunities o
    LEFT JOIN public.clientes c ON c.id = o.cliente_id
    LEFT JOIN public.notification_preferences np
      ON np.organization_id = o.organization_id
     AND np.user_id = o.owner_id
    WHERE o.owner_id IS NOT NULL
      AND o.expected_close_date IS NOT NULL
      AND o.expected_close_date <= v_today
      AND o.stage NOT IN ('Ganado', 'Perdido')
      AND COALESCE(np.master_enabled, true) = true
      AND COALESCE(np.clients_enabled, true) = true
  ),
  inserted AS (
    INSERT INTO public.notifications (
      organization_id,
      user_id,
      module,
      title,
      message,
      action_url,
      is_read,
      requires_ack,
      reminder_key
    )
    SELECT
      d.organization_id,
      d.user_id,
      'clients',
      d.notif_title,
      d.notif_message,
      '/kore/comercial?tab=ventas',
      false,
      true,
      d.rem_key
    FROM due d
    ON CONFLICT (reminder_key) WHERE reminder_key IS NOT NULL DO NOTHING
    RETURNING id
  )
  SELECT count(*)::integer INTO v_inserted FROM inserted;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.enqueue_followup_reminders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enqueue_followup_reminders() TO service_role;

-- 3. Enable pg_cron & pg_net extensions
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 4. Store secrets in Supabase Vault (run ONCE in SQL Editor with your real values):
--
--    SELECT vault.create_secret('https://TU-DOMINIO.com', 'app_base_url');
--    SELECT vault.create_secret('TU_CRON_SECRET_LARGO_Y_ALEATORIO', 'cron_secret');
--
--    Add the exact same CRON_SECRET to your .env / Vercel environment variables.

-- 5. Schedule job at 08:00 AM and 02:00 PM Guatemala time (UTC-6, no DST):
--    08:00 GT = 14:00 UTC | 14:00 GT = 20:00 UTC
SELECT cron.unschedule('kore-followup-reminders')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'kore-followup-reminders'
);

SELECT cron.schedule(
  'kore-followup-reminders',
  '0 14,20 * * *',
  $$
    SELECT public.enqueue_followup_reminders();
    SELECT net.http_post(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'app_base_url' LIMIT 1) || '/api/cron/followups',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_secret' LIMIT 1)
      ),
      body := '{}'::jsonb
    )
    WHERE EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'app_base_url')
      AND EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'cron_secret');
  $$
);
