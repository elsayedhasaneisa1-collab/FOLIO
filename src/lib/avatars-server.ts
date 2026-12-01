import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { avatarLibrary } from "@/db/schema";
import { isValidAvatarUrl, type AvatarItem } from "@/lib/avatars";

/**
 * Admin-added avatars, cached in memory for a minute so the picker never
 * turns into one database query per page view. Built-in avatars never touch
 * the database at all.
 */
const TTL_MS = 60_000;

// Route handlers and server actions are bundled separately, so a plain module
// variable would be two different caches and an admin's change would not
// reach the picker. Keeping it on globalThis makes them share one.
type Cache = { at: number; items: AvatarItem[] } | null;
const g = globalThis as typeof globalThis & { __folioAvatarCache?: Cache };

export async function getCustomAvatars(): Promise<AvatarItem[]> {
  const hit = g.__folioAvatarCache;
  if (hit && Date.now() - hit.at < TTL_MS) return hit.items;
  try {
    const rows = await db
      .select({
        id: avatarLibrary.id,
        label: avatarLibrary.label,
        group: avatarLibrary.group,
        url: avatarLibrary.url,
      })
      .from(avatarLibrary)
      .where(eq(avatarLibrary.active, true))
      .orderBy(asc(avatarLibrary.sortOrder), asc(avatarLibrary.createdAt))
      .limit(200);

    const items = rows
      .filter((r) => isValidAvatarUrl(r.url))
      .map((r) => ({ ...r, source: "custom" as const }));
    g.__folioAvatarCache = { at: Date.now(), items };
    return items;
  } catch {
    // Database unavailable: the built-in library still works.
    return g.__folioAvatarCache?.items ?? [];
  }
}

export function invalidateAvatarCache() {
  g.__folioAvatarCache = null;
}
