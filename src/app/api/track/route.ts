import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { analyticsCounters, analyticsDaily, analyticsVisitors, pages } from "@/db/schema";
import { visitorHash } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Batched analytics intake.
 * The client buffers click/section events and sends one request every
 * ~20 seconds (and on page hide). We never write a row per scroll or
 * per mouse movement, and we never store raw IP or user agent.
 */

const payloadSchema = z.object({
  pageId: z.string().uuid(),
  visit: z.boolean().optional(),
  events: z
    .array(
      z.object({
        kind: z.enum(["click", "section", "ref"]),
        label: z.string().max(80),
      })
    )
    .max(60)
    .optional(),
});

const dayStr = () => new Date().toISOString().slice(0, 10);

export async function POST(req: Request) {
  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false }, { status: 422 });
  }
  const { pageId, visit, events } = parsed.data;

  // Only published pages accumulate analytics.
  const owned = await db
    .select({ id: pages.id, visibility: pages.visibility })
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.visibility, "published")))
    .limit(1);
  if (!owned[0]) return NextResponse.json({ ok: false }, { status: 404 });

  const day = dayStr();

  try {
    if (visit) {
      const ip = (req.headers.get("x-forwarded-for") ?? "0.0.0.0")
        .split(",")[0]
        .trim();
      const ua = req.headers.get("user-agent") ?? "";
      // daily salted hash — enough for a rough unique count, nothing more
      const vh = visitorHash(ip, ua, day);

      await db
        .insert(analyticsDaily)
        .values({ pageId, day, visits: 1, uniques: 1 })
        .onConflictDoUpdate({
          target: [analyticsDaily.pageId, analyticsDaily.day],
          set: {
            visits: sql`${analyticsDaily.visits} + 1`,
            uniques: sql`${analyticsDaily.uniques} + 1`,
          },
        })
        .catch(() => undefined);

      // Roll back the unique bump if this visitor was already counted today.
      const ins = await db
        .insert(analyticsVisitors)
        .values({ pageId, day, visitorHash: vh })
        .onConflictDoNothing()
        .returning({ id: analyticsVisitors.id });
      if (ins.length === 0) {
        await db
          .update(analyticsDaily)
          .set({ uniques: sql`greatest(0, ${analyticsDaily.uniques} - 1)` })
          .where(
            and(eq(analyticsDaily.pageId, pageId), eq(analyticsDaily.day, day))
          );
      }
    }

    if (events?.length) {
      const tally = new Map<string, number>();
      for (const e of events) {
        const key = `${e.kind}|${e.label.slice(0, 80)}`;
        tally.set(key, (tally.get(key) ?? 0) + 1);
      }
      for (const [key, count] of tally) {
        const [kind, label] = key.split("|");
        await db
          .insert(analyticsCounters)
          .values({ pageId, day, kind, label, count })
          .onConflictDoUpdate({
            target: [
              analyticsCounters.pageId,
              analyticsCounters.day,
              analyticsCounters.kind,
              analyticsCounters.label,
            ],
            set: { count: sql`${analyticsCounters.count} + ${count}` },
          });
      }
    }
  } catch (err) {
    // Analytics must never break the page.
    console.error("[track]", err);
  }

  return NextResponse.json({ ok: true });
}
