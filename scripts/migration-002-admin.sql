-- ============================================================================
-- FOLIO — Migration 002: admin tools, moderation, Vodafone Cash, WhatsApp
-- ============================================================================
-- RUN THIS ONCE in Supabase → SQL Editor BEFORE deploying the new code.
-- It is idempotent (safe to run twice) and only ADDS things — no data is
-- changed or removed.
--
-- Adds:
--   • user_role value 'moderator'          (limited staff role)
--   • pages.suspended_at / suspended_reason (admin can suspend a page)
--   • payments.sender_phone / proof_submitted_at (Vodafone Cash proof)
--   • reports            (visitor reports on pages)
--   • blocked_senders    (blocked message senders, by hashed IP)
--   • announcements      (platform-wide notices)
-- ============================================================================

ALTER TYPE "public"."user_role" ADD VALUE IF NOT EXISTS 'moderator';

ALTER TABLE public.pages
  ADD COLUMN IF NOT EXISTS suspended_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS suspended_reason text;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS sender_phone varchar(20),
  ADD COLUMN IF NOT EXISTS proof_submitted_at timestamp with time zone;

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  page_id uuid NOT NULL REFERENCES public.pages(id) ON DELETE CASCADE,
  reason varchar(24) NOT NULL,
  details text,
  reporter_hash varchar(40),
  status varchar(16) DEFAULT 'open' NOT NULL,
  decision_note text,
  decided_by uuid REFERENCES public.users(id),
  decided_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports (status, created_at);
CREATE INDEX IF NOT EXISTS reports_page_idx ON public.reports (page_id);
CREATE UNIQUE INDEX IF NOT EXISTS reports_open_once_key
  ON public.reports (page_id, reporter_hash) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS public.blocked_senders (
  ip_hash varchar(40) PRIMARY KEY NOT NULL,
  reason text,
  blocked_by uuid REFERENCES public.users(id),
  expires_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  title varchar(120) NOT NULL,
  body text,
  audience varchar(24) DEFAULT 'all' NOT NULL,
  href text,
  recipients integer DEFAULT 0 NOT NULL,
  created_by uuid REFERENCES public.users(id),
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS announcements_created_idx ON public.announcements (created_at);

-- Same hardening as the rest of the schema (Supabase): deny the REST/anon door.
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_senders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
