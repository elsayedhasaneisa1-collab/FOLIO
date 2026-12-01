import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { verificationRequests } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

/**
 * One-shot status check for the signed-in user's latest Telegram request.
 * Triggered by the user pressing a button — never a background poll.
 */
export async function GET() {
  const user = await requireUser();
  const verdict = await rateLimit("verify-request", user.id);
  if (!verdict.ok) return tooMany(verdict.retryAfter);

  const rows = await db
    .select({
      status: verificationRequests.status,
      codeUsedAt: verificationRequests.codeUsedAt,
      codeExpiresAt: verificationRequests.codeExpiresAt,
    })
    .from(verificationRequests)
    .where(
      and(
        eq(verificationRequests.userId, user.id),
        eq(verificationRequests.method, "telegram")
      )
    )
    .orderBy(desc(verificationRequests.createdAt))
    .limit(1);

  const r = rows[0];
  return NextResponse.json({
    configured: Boolean(
      process.env.TELEGRAM_BOT_TOKEN?.trim() &&
        process.env.TELEGRAM_BOT_USERNAME?.trim() &&
        process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
    ),
    status: r?.status ?? null,
    used: Boolean(r?.codeUsedAt),
    expired: r?.codeExpiresAt
      ? new Date(r.codeExpiresAt).getTime() < Date.now()
      : false,
  });
}
