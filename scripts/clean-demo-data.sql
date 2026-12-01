-- ============================================================================
-- FOLIO — remove ALL test/demo data.  *** DESTRUCTIVE ***
-- ============================================================================
-- Deletes every user and everything that belongs to them (pages, versions,
-- messages, questions/answers, notifications, uploads rows, subscriptions,
-- payments, badges, verification requests, template submissions, analytics),
-- plus the audit log and rate-limit counters.
--
-- KEPT: plans, plan limits, coupons, admin_settings, built-in templates.
--
-- Safety latch: refuses to run unless you opt in explicitly, so it can never
-- be executed by accident against a production database.
--
--   psql:      PGOPTIONS="-c folio.confirm_reset=yes" psql "$DATABASE_URL" -f scripts/clean-demo-data.sql
--   SQL editor: run   SET folio.confirm_reset = 'yes';   in the SAME session first.
-- ============================================================================

DO $$
BEGIN
  IF current_setting('folio.confirm_reset', true) IS DISTINCT FROM 'yes' THEN
    RAISE EXCEPTION 'Refusing to run. Set folio.confirm_reset = yes to confirm you want to wipe all users and their data.';
  END IF;
END
$$;

BEGIN;

-- 1) Rows that point at users WITHOUT "on delete cascade" must be released first.
UPDATE admin_settings        SET updated_by  = NULL;
UPDATE templates             SET owner_id    = NULL, reviewed_by = NULL;
UPDATE template_submissions  SET reviewed_by = NULL;
UPDATE verification_requests SET decided_by  = NULL;
UPDATE payments              SET decided_by  = NULL;
DELETE FROM audit_logs;

-- 2) Users. Cascades to: pages → page_versions, messages, custom_questions →
--    custom_answers, analytics_*; notifications; assets; subscriptions;
--    payments; badges; verification_requests; template_submissions.
DELETE FROM users;

-- 3) Tables with no owner.
DELETE FROM rate_limits;
DELETE FROM avatar_library;   -- built-in avatars now live in src/data/avatars.json

-- 4) Placeholder configuration must not point real users at a fake number.
UPDATE admin_settings
   SET value = jsonb_set(jsonb_set(value, '{contact}', '""'::jsonb), '{enabled}', 'false'::jsonb),
       updated_at = now()
 WHERE key = 'manual_activation';

-- 5) Upload limits: raw ceiling 8 MB (phones compress before sending), server
--    re-encodes everything to WebP at these sizes.
UPDATE admin_settings
   SET value = value || '{"maxBytes":8000000,"maxSide":1600,"avatarSide":512,"quality":80}'::jsonb,
       updated_at = now()
 WHERE key = 'upload';

COMMIT;

-- Verify: every count below should be 0 (except settings/plans/templates).
SELECT 'users' AS tbl, count(*) FROM users
UNION ALL SELECT 'pages', count(*) FROM pages
UNION ALL SELECT 'messages', count(*) FROM messages
UNION ALL SELECT 'notifications', count(*) FROM notifications
UNION ALL SELECT 'audit_logs', count(*) FROM audit_logs
UNION ALL SELECT 'analytics_daily', count(*) FROM analytics_daily
UNION ALL SELECT 'rate_limits', count(*) FROM rate_limits
UNION ALL SELECT 'avatar_library', count(*) FROM avatar_library
UNION ALL SELECT '(kept) plans', count(*) FROM plans
UNION ALL SELECT '(kept) admin_settings', count(*) FROM admin_settings
UNION ALL SELECT '(kept) templates', count(*) FROM templates;
