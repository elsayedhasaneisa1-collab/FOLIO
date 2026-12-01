-- ============================================================================
-- FOLIO — grant / revoke the ADMIN role.  Supabase → SQL Editor.
-- ============================================================================
-- This is the ONLY way to create an admin. The app has no screen, API or
-- server action that can change a user's role, so a bug or a stolen session
-- can never mint a new administrator.
--
-- Steps
--   1. The person signs up normally at /signup (username + password).
--   2. Run the statement below with their username.
--   3. They sign out and back in; /admin is now available to them.
-- ============================================================================

-- Grant (also marks the account verified so they can publish immediately).
UPDATE public.users
   SET role = 'admin',
       status = 'verified',
       updated_at = now()
 WHERE lower(username) = lower('REPLACE_WITH_USERNAME');

-- Check who the admins are.
SELECT username, name, role, status, created_at
  FROM public.users
 WHERE role = 'admin'
 ORDER BY created_at;

-- Revoke (uncomment). Bumping session_version signs the person out everywhere.
-- UPDATE public.users
--    SET role = 'user', session_version = session_version + 1, updated_at = now()
--  WHERE lower(username) = lower('REPLACE_WITH_USERNAME');
