import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { RESERVED_USERNAMES, USERNAME_RE } from "@/lib/constants";

/**
 * Username availability.
 * Deliberately returns a boolean only — never a list of users, never
 * which account owns a name, never any other profile data.
 */
export async function GET(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "0.0.0.0")
    .split(",")[0]
    .trim();

  const verdict = await rateLimit("username-check", ip);
  if (!verdict.ok) return tooMany(verdict.retryAfter);

  const raw = new URL(req.url).searchParams.get("u") ?? "";
  const u = raw.trim().toLowerCase();

  if (!u) return NextResponse.json({ available: false, reason: "empty" });
  if (!USERNAME_RE.test(u)) {
    return NextResponse.json({
      available: false,
      reason: "format",
      message:
        "استخدم من 3 إلى 30 حرفًا إنجليزية صغيرة أو أرقامًا، ويمكن استخدام النقطة والشرطة السفلية والشرطة في الوسط.",
    });
  }
  if (RESERVED_USERNAMES.has(u)) {
    return NextResponse.json({
      available: false,
      reason: "reserved",
      message: "هذا الاسم محجوز لاستخدامات المنصة.",
    });
  }

  // COUNT only — the row itself is never returned.
  const rows = await db.execute<{ count: string }>(
    sql`SELECT count(*)::text AS count FROM users WHERE lower(username) = ${u}`
  );
  const count = Number((rows.rows ?? [])[0]?.count ?? "0");

  return NextResponse.json(
    { available: count === 0 },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export const dynamic = "force-dynamic";
