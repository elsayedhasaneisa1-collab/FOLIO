import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { pages, users } from "@/db/schema";
import { designSchema, emptyDesign, type Design } from "@/lib/design";
import { templateLayoutOf, type TemplateLayout } from "@/lib/templates";

/**
 * Reads a page's stored design JSON and validates it again on the way out.
 * Anything unexpected is dropped — the renderer only ever receives shapes
 * the schema allows.
 */
export function sanitizeDesign(raw: unknown): Design {
  const parsed = designSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : emptyDesign();
}

export type LoadedPage = {
  page: typeof pages.$inferSelect;
  design: Design;
  layout: TemplateLayout;
  owner: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
  };
};

export async function loadPageBySlug(slug: string): Promise<LoadedPage | null> {
  const rows = await db
    .select({
      page: pages,
      owner: {
        id: users.id,
        name: users.name,
        username: users.username,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(pages)
    .innerJoin(users, eq(users.id, pages.userId))
    .where(eq(pages.slug, slug))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    page: row.page,
    design: sanitizeDesign(row.page.design),
    layout: templateLayoutOf(row.page.templateSlug),
    owner: row.owner,
  };
}

export async function loadPageForOwner(
  pageId: string,
  userId: string
): Promise<LoadedPage | null> {
  const rows = await db
    .select({
      page: pages,
      owner: {
        id: users.id,
        name: users.name,
        username: users.username,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(pages)
    .innerJoin(users, eq(users.id, pages.userId))
    .where(and(eq(pages.id, pageId), eq(pages.userId, userId)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    page: row.page,
    design: sanitizeDesign(row.page.design),
    layout: templateLayoutOf(row.page.templateSlug),
    owner: row.owner,
  };
}

export const normalizeUsername = (raw: string) =>
  raw.replace(/^@/, "").trim().toLowerCase();
