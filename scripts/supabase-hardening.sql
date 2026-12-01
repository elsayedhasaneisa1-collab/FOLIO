-- ============================================================================
-- FOLIO — Supabase hardening (run AFTER scripts/schema.sql). Supabase ONLY.
-- ============================================================================
-- Why this exists:
--   Supabase exposes every table in the `public` schema through its REST API.
--   Anyone holding the public anon key could then read `users` (including
--   password_hash and phone) unless Row Level Security is on.
--
-- How FOLIO is built:
--   The app talks to PostgreSQL directly through DATABASE_URL, using the
--   `postgres` role. That role has BYPASSRLS, so enabling RLS below does NOT
--   affect the app — it only closes the REST/anon door.
--
-- Result: RLS enabled + NO policies = anon and authenticated roles are denied
--   everything. That is the intended state for this architecture.
--
-- If you later move to Supabase Auth + the supabase-js client from the browser,
-- you must write real per-table policies (owner checks) — this file is not a
-- substitute for that.
-- ============================================================================

DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END
$$;

-- Defence in depth: remove the default table grants from the API roles.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

-- Verify: every row below should show rls_enabled = true.
SELECT tablename, rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
