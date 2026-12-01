import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/* ================================================================
   Central rate limiting backed by PostgreSQL (not function memory),
   so it survives across serverless invocations.
   Limits are settings — never hardcoded policy.
   ================================================================ */

export type RateVerdict = {
  ok: boolean;
  retryAfter: number;
  remaining: number;
};

export const DEFAULT_LIMITS: Record<string, { limit: number; window: number }> = {
  "signup": { limit: 5, window: 3600 },
  "login": { limit: 10, window: 900 },
  "username-check": { limit: 30, window: 60 },
  "message-send": { limit: 5, window: 600 },
  "answer-send": { limit: 5, window: 600 },
  "design-save": { limit: 240, window: 3600 },
  "page-create": { limit: 10, window: 3600 },
  "upload": { limit: 30, window: 3600 },
  "verify-request": { limit: 5, window: 3600 },
  "account-recovery": { limit: 5, window: 3600 },
  "report-send": { limit: 5, window: 3600 },
  "admin": { limit: 400, window: 3600 },
};

async function limitFor(action: string) {
  const { adminSettings } = await import("@/db/schema");
  try {
    const rows = await db
      .select()
      .from(adminSettings)
      .where(sql`key = 'rate_limits'`)
      .limit(1);
    const val = rows[0]?.value as Record<string, { limit: number; window: number }> | undefined;
    if (val && val[action]) return val[action];
  } catch {
    /* settings table not ready yet */
  }
  return DEFAULT_LIMITS[action] ?? { limit: 60, window: 3600 };
}

/**
 * Fixed-window counter with escalating cooldown on repeated abuse.
 * Returns 429-ready verdict with a `Retry-After` value in seconds.
 */
export async function rateLimit(
  action: string,
  identifier: string
): Promise<RateVerdict> {
  const { limit, window } = await limitFor(action);
  const key = `${action}:${identifier}`.slice(0, 120);

  const rows = await db.execute(sql`
    INSERT INTO rate_limits (key, count, window_started_at, strikes)
    VALUES (${key}, 1, now(), 0)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.window_started_at + make_interval(secs => ${window}) < now()
          THEN 1
        ELSE rate_limits.count + 1
      END,
      window_started_at = CASE
        WHEN rate_limits.window_started_at + make_interval(secs => ${window}) < now()
          THEN now()
        ELSE rate_limits.window_started_at
      END,
      strikes = CASE
        WHEN rate_limits.count + 1 > ${limit} THEN rate_limits.strikes + 1
        ELSE rate_limits.strikes
      END,
      cooldown_until = CASE
        WHEN rate_limits.count + 1 > ${limit}
          THEN now() + make_interval(secs => LEAST(3600, 30 * power(2, LEAST(rate_limits.strikes, 6))))
        ELSE rate_limits.cooldown_until
      END
    RETURNING count, strikes,
      EXTRACT(EPOCH FROM (cooldown_until - now()))::int AS cooldown,
      EXTRACT(EPOCH FROM (window_started_at + make_interval(secs => ${window}) - now()))::int AS reset_in
  `);

  const row = (rows.rows ?? [])[0] as
    | { count: number; strikes: number; cooldown: number | null; reset_in: number }
    | undefined;
  if (!row) return { ok: true, retryAfter: 0, remaining: limit };

  const cooldown = Math.max(0, Number(row.cooldown ?? 0));
  if (cooldown > 0) {
    return { ok: false, retryAfter: cooldown, remaining: 0 };
  }
  if (row.count > limit) {
    return { ok: false, retryAfter: Math.max(1, Number(row.reset_in ?? window)), remaining: 0 };
  }
  return { ok: true, retryAfter: 0, remaining: Math.max(0, limit - row.count) };
}

/** Wraps a route handler response with the right 429 headers. */
export function tooMany(retryAfter: number): Response {
  return new Response(
    JSON.stringify({
      error: "تم تجاوز الحد المسموح من الطلبات. حاول مرة أخرى لاحقًا.",
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Retry-After": String(Math.max(1, Math.ceil(retryAfter))),
      },
    }
  );
}
