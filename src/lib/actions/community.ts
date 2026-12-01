"use server";

import { and, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { pageComments, pageFollows, pageLikes, pages, users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";

const idSchema = z.string().uuid();

async function publicPage(pageId: string) {
  const rows = await db.select({ id: pages.id, slug: pages.slug, userId: pages.userId, visibility: pages.visibility }).from(pages).where(eq(pages.id, pageId)).limit(1);
  const page = rows[0];
  if (!page || page.visibility !== "published") return null;
  return page;
}

export async function togglePageLike(pageId: string) {
  const user = await requireUser();
  if (!idSchema.safeParse(pageId).success) return { error: "صفحة غير صالحة." };
  const page = await publicPage(pageId);
  if (!page) return { error: "الصفحة غير متاحة." };
  if (page.userId === user.id) return { error: "لا يمكنك الإعجاب بصفحتك." };
  const existing = await db.select({ id: pageLikes.id }).from(pageLikes).where(and(eq(pageLikes.pageId, pageId), eq(pageLikes.userId, user.id))).limit(1);
  if (existing[0]) await db.delete(pageLikes).where(eq(pageLikes.id, existing[0].id));
  else await db.insert(pageLikes).values({ pageId, userId: user.id }).onConflictDoNothing();
  revalidatePath(`/@${page.slug}`);
  return { ok: true, liked: !existing[0] };
}

export async function togglePageFollow(pageId: string) {
  const user = await requireUser();
  if (!idSchema.safeParse(pageId).success) return { error: "صفحة غير صالحة." };
  const page = await publicPage(pageId);
  if (!page) return { error: "الصفحة غير متاحة." };
  if (page.userId === user.id) return { error: "لا يمكنك متابعة صفحتك." };
  const existing = await db.select({ id: pageFollows.id }).from(pageFollows).where(and(eq(pageFollows.pageId, pageId), eq(pageFollows.followerId, user.id))).limit(1);
  if (existing[0]) await db.delete(pageFollows).where(eq(pageFollows.id, existing[0].id));
  else await db.insert(pageFollows).values({ pageId, followerId: user.id }).onConflictDoNothing();
  revalidatePath(`/@${page.slug}`);
  return { ok: true, following: !existing[0] };
}

export async function addPageComment(pageId: string, rawBody: string) {
  const user = await requireUser();
  if (!idSchema.safeParse(pageId).success) return { error: "صفحة غير صالحة." };
  const page = await publicPage(pageId);
  if (!page) return { error: "الصفحة غير متاحة." };
  const verdict = await rateLimit("page-comment", user.id);
  if (!verdict.ok) return { error: "بتبعت تعليقات بسرعة. حاول بعد شوية." };
  const parsed = z.string().trim().min(2).max(500).safeParse(rawBody);
  if (!parsed.success) return { error: "اكتب تعليقًا من 2 إلى 500 حرف." };
  await db.insert(pageComments).values({ pageId, userId: user.id, body: parsed.data, status: "pending" });
  revalidatePath(`/@${page.slug}`);
  return { ok: true, message: "تم إرسال تعليقك للمراجعة قبل ظهوره." };
}

export async function getPageCommunityData(pageId: string, viewerId?: string) {
  const page = await publicPage(pageId);
  if (!page) return null;
  const [likes, followers, comments, liked, following] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(pageLikes).where(eq(pageLikes.pageId, pageId)),
    db.select({ count: sql<number>`count(*)::int` }).from(pageFollows).where(eq(pageFollows.pageId, pageId)),
    db.select({ id: pageComments.id, body: pageComments.body, createdAt: pageComments.createdAt, name: users.name, username: users.username }).from(pageComments).innerJoin(users, eq(users.id, pageComments.userId)).where(and(eq(pageComments.pageId, pageId), eq(pageComments.status, "published"))).orderBy(desc(pageComments.createdAt)).limit(12),
    viewerId ? db.select({ id: pageLikes.id }).from(pageLikes).where(and(eq(pageLikes.pageId, pageId), eq(pageLikes.userId, viewerId))).limit(1) : Promise.resolve([]),
    viewerId ? db.select({ id: pageFollows.id }).from(pageFollows).where(and(eq(pageFollows.pageId, pageId), eq(pageFollows.followerId, viewerId))).limit(1) : Promise.resolve([]),
  ]);
  return { likeCount: likes[0]?.count ?? 0, followerCount: followers[0]?.count ?? 0, comments, liked: liked.length > 0, following: following.length > 0 };
}
