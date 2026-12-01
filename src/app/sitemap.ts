import type { MetadataRoute } from "next";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { pages, adminSettings } from "@/db/schema";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Only pages their owners explicitly PUBLISHED are listed. Drafts,
 * unlisted, private and maintenance pages never appear. Capped so the
 * query stays cheap as the platform grows.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await getSiteUrl();

  const [globalRow] = await db.select({ value: adminSettings.value }).from(adminSettings).where(eq(adminSettings.key, "search_indexing")).limit(1);
  const enabled = (globalRow?.value as { enabled?: boolean } | undefined)?.enabled !== false;
  const rows = enabled ? await db
    .select({ slug: pages.slug, updatedAt: pages.updatedAt })
    .from(pages)
    .where(and(
      eq(pages.visibility, "published"),
      sql`(
        EXISTS (
          SELECT 1 FROM subscriptions s JOIN plans p ON p.id = s.plan_id
          WHERE s.user_id = ${pages.userId} AND s.status = 'active'
            AND (s.expires_at IS NULL OR s.expires_at > now())
            AND coalesce((p.features->>'searchIndexing')::boolean, false) = true
        ) OR (
          NOT EXISTS (
            SELECT 1 FROM subscriptions s
            WHERE s.user_id = ${pages.userId} AND s.status = 'active'
              AND (s.expires_at IS NULL OR s.expires_at > now())
          ) AND EXISTS (
            SELECT 1 FROM plans fp WHERE fp.slug = 'free'
              AND coalesce((fp.features->>'searchIndexing')::boolean, false) = true
          )
        )
      )`
    ))
    .orderBy(desc(pages.updatedAt))
    .limit(5000) : [];

  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/signup`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
    ...rows.map((r) => ({
      url: `${base}/@${r.slug}`,
      lastModified: r.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
