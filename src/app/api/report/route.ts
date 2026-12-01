import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { pages, reports } from "@/db/schema";
import { ipHash } from "@/lib/auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { alertAdmins } from "@/lib/alerts";

export const dynamic = "force-dynamic";

const REPORT_REASONS = {
  abuse: "محتوى مسيء أو مهين",
  impersonation: "انتحال شخصية",
  scam: "احتيال أو رابط مشبوه",
  privacy: "نشر بيانات شخصية",
  other: "سبب آخر",
} as const;

const schema = z.object({
  slug: z.string().min(1).max(32),
  reason: z.enum(["abuse", "impersonation", "scam", "privacy", "other"]),
  details: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "0.0.0.0").split(",")[0].trim();
  const verdict = await rateLimit("report-send", ip);
  if (!verdict.ok) return tooMany(verdict.retryAfter);

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "راجع بيانات البلاغ." }, { status: 422 });
  }
  const d = parsed.data;

  const rows = await db
    .select({ id: pages.id, slug: pages.slug })
    .from(pages)
    .where(and(eq(pages.slug, d.slug.toLowerCase()), eq(pages.visibility, "published")))
    .limit(1);
  const page = rows[0];
  if (!page) {
    return NextResponse.json({ error: "الصفحة غير موجودة." }, { status: 404 });
  }

  // One open report per visitor per page (partial unique index).
  const inserted = await db
    .insert(reports)
    .values({
      pageId: page.id,
      reason: d.reason,
      details: d.details?.trim().slice(0, 500) || null,
      reporterHash: ipHash(ip),
    })
    .onConflictDoNothing()
    .returning({ id: reports.id });

  if (inserted[0]) {
    await alertAdmins(`🚩 بلاغ جديد على @${page.slug}\nالسبب: ${REPORT_REASONS[d.reason]}`);
  }

  return NextResponse.json({
    ok: true,
    message: "شكرًا لك. وصلنا البلاغ وسنراجعه.",
  });
}
