import "server-only";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { adminSettings, plans, subscriptions } from "@/db/schema";

/** Search visibility is opt-in globally and controlled per subscription plan. */
export async function canIndexUserPage(userId: string): Promise<boolean> {
  const [globalRow] = await db.select({ value: adminSettings.value }).from(adminSettings).where(eq(adminSettings.key, "search_indexing")).limit(1);
  const global = (globalRow?.value ?? {}) as { enabled?: boolean };
  if (global.enabled === false) return false;
  const now = new Date();
  const active = await db.select({ features: plans.features }).from(subscriptions)
    .innerJoin(plans, eq(plans.id, subscriptions.planId))
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active"), or(isNull(subscriptions.expiresAt), gt(subscriptions.expiresAt, now))))
    .orderBy(desc(subscriptions.expiresAt)).limit(1);
  let features = (active[0]?.features ?? {}) as Record<string, unknown>;
  if (!active.length) {
    const free = await db.select({ features: plans.features }).from(plans).where(eq(plans.slug, "free")).limit(1);
    features = (free[0]?.features ?? {}) as Record<string, unknown>;
  }
  return features.searchIndexing === true;
}
