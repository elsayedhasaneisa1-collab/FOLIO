"use server";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  pageVersions,
  pages,
  templates,
  templateSubmissions,
  users,
} from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { writeAudit, notify, getSetting, DEFAULT_SETTINGS } from "@/lib/ops";
import { designSchema, emptyDesign, type Design } from "@/lib/design";
import { TEMPLATE_PRESETS, templateLayoutOf } from "@/lib/templates";

export type StudioState = {
  ok?: boolean;
  error?: string;
  savedAt?: string;
  versionId?: string;
};

async function ownPage(pageId: string) {
  const user = await requireUser();
  const rows = await db
    .select({
      id: pages.id,
      userId: pages.userId,
      suspendedAt: pages.suspendedAt,
      suspendedReason: pages.suspendedReason,
    })
    .from(pages)
    .where(eq(pages.id, pageId))
    .limit(1);
  const page = rows[0];
  // Ownership is always verified against the database, never the client.
  if (!page || (page.userId !== user.id && user.role !== "admin")) {
    throw new Error("FORBIDDEN");
  }
  return { user, page };
}

const saveSchema = z.object({
  pageId: z.string().uuid(),
  title: z.string().max(90).optional(),
  tagline: z.string().max(140).optional(),
  templateSlug: z.string().max(32).optional(),
  design: z.unknown(),
});

/** Debounced autosave: one write per burst, validated server-side. */
export async function saveDesignAction(input: {
  pageId: string;
  title?: string;
  tagline?: string;
  templateSlug?: string;
  design: unknown;
  snapshot?: boolean;
}): Promise<StudioState> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { error: "بيانات غير صالحة." };

  const { user, page } = await ownPage(parsed.data.pageId);

  const verdict = await rateLimit("design-save", user.id);
  if (!verdict.ok) {
    return {
      error: `تم تجاوز حد الحفظ. أعد المحاولة بعد ${Math.ceil(verdict.retryAfter / 60)} دقيقة.`,
    };
  }

  // Full structural validation — unknown shapes are dropped here.
  const result = designSchema.safeParse(parsed.data.design ?? {});
  if (!result.success) {
    return {
      error: "تصميم الصفحة يحتوي على بيانات غير مسموح بها ولم يُحفظ.",
    };
  }
  const design: Design = result.data;

  const templateSlug =
    parsed.data.templateSlug &&
    TEMPLATE_PRESETS.some((t) => t.slug === parsed.data.templateSlug)
      ? parsed.data.templateSlug
      : undefined;

  await db
    .update(pages)
    .set({
      design: design as never,
      title: parsed.data.title?.slice(0, 90) ?? undefined,
      tagline: parsed.data.tagline?.slice(0, 140) ?? undefined,
      templateSlug: templateSlug ?? undefined,
      version: sql`${pages.version} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(pages.id, page.id));

  let versionId: string | undefined;
  if (input.snapshot) {
    const retention = await getSetting("retention", DEFAULT_SETTINGS.retention);
    const inserted = await db
      .insert(pageVersions)
      .values({
        pageId: page.id,
        label: input.snapshot ? "نسخة تلقائية" : "نسخة يدوية",
        design: design as never,
        templateSlug: templateSlug ?? (await currentTemplate(page.id)),
      })
      .returning({ id: pageVersions.id });
    versionId = inserted[0]?.id;

    // Keep only the most recent N snapshots (bounded storage).
    const cutoff = await db
      .select({ id: pageVersions.id })
      .from(pageVersions)
      .where(eq(pageVersions.pageId, page.id))
      .orderBy(desc(pageVersions.createdAt))
      .offset(retention.versionLimit)
      .limit(100);
    if (cutoff.length) {
      await db
        .delete(pageVersions)
        .where(
          and(
            eq(pageVersions.pageId, page.id),
            inArray(pageVersions.id, cutoff.map((c) => c.id))
          )
        );
    }
  }

  return { ok: true, savedAt: new Date().toISOString(), versionId };
}

async function currentTemplate(pageId: string): Promise<string> {
  const rows = await db
    .select({ t: pages.templateSlug })
    .from(pages)
    .where(eq(pages.id, pageId))
    .limit(1);
  return rows[0]?.t ?? "minimal";
}

const VISIBILITY = ["draft", "published", "unlisted", "private", "maintenance"] as const;

export type StudioResult = {
  ok?: boolean;
  error?: string;
  design?: Design;
  pageId?: string;
};

export async function setVisibilityAction(
  pageId: string,
  visibility: (typeof VISIBILITY)[number]
): Promise<StudioResult> {
  if (!VISIBILITY.includes(visibility)) return { error: "حالة غير صالحة." };
  const { user, page } = await ownPage(pageId);

  if (page.suspendedAt && visibility !== "private" && visibility !== "draft") {
    return {
      error: `صفحتك موقوفة من الإدارة (${page.suspendedReason ?? "مخالفة"}). تواصل معنا لرفع الإيقاف.`,
    };
  }

  if (visibility === "published") {
    const status = user.status;
    if (status !== "verified") {
      return {
        error:
          "لا يمكن النشر قبل تفعيل الحساب. اتبع خطوات التفعيل من صفحة الحساب.",
      };
    }
    const plan = await currentPlan(user.id);
    const countRows = await db.execute<{ n: string }>(
      sql`SELECT count(*)::text AS n FROM pages WHERE user_id = ${user.id}`
    );
    const pagesUsed = Number(countRows.rows?.[0]?.n ?? "1");
    if (pagesUsed > (plan.limits?.pages ?? 1)) {
      return { error: "تجاوزت عدد الصفحات المسموح في باقتك." };
    }
  }

  await db
    .update(pages)
    .set({
      visibility,
      lastPublishedAt: visibility === "published" ? new Date() : undefined,
      updatedAt: new Date(),
    })
    .where(eq(pages.id, page.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: `page.visibility.${visibility}`,
    targetType: "page",
    targetId: page.id,
  });

  revalidatePath(`/@${user.username}`);
  revalidatePath(`/dashboard`);
  return { ok: true };
}

export async function currentPlan(userId: string) {
  const { plans, subscriptions } = await import("@/db/schema");
  const rows = await db
    .select({ limits: plans.limits, features: plans.features, slug: plans.slug })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.id, subscriptions.planId))
    .where(and(eq(subscriptions.userId, userId), eq(subscriptions.status, "active")))
    .limit(1);
  if (rows[0]) {
    return {
      slug: rows[0].slug,
      limits: rows[0].limits as Record<string, number>,
      features: rows[0].features as Record<string, boolean>,
    };
  }
  return { slug: "free", limits: { pages: 1, storageMb: 200, messagesPerMonth: 50 }, features: {} };
}

export async function listVersionsAction(pageId: string): Promise<
  { id: string; label: string | null; templateSlug: string; createdAt: Date }[]
> {
  await ownPage(pageId);
  const rows = await db
    .select({
      id: pageVersions.id,
      label: pageVersions.label,
      templateSlug: pageVersions.templateSlug,
      createdAt: pageVersions.createdAt,
    })
    .from(pageVersions)
    .where(eq(pageVersions.pageId, pageId))
    .orderBy(desc(pageVersions.createdAt))
    .limit(20);
  return rows;
}

export async function restoreVersionAction(
  pageId: string,
  versionId: string
): Promise<StudioResult> {
  const { user } = await ownPage(pageId);
  const rows = await db
    .select()
    .from(pageVersions)
    .where(and(eq(pageVersions.id, versionId), eq(pageVersions.pageId, pageId)))
    .limit(1);
  const v = rows[0];
  if (!v) return { error: "النسخة غير موجودة." };

  const check = designSchema.safeParse(v.design);
  if (!check.success) return { error: "هذه النسخة تحتوي بيانات غير صالحة." };

  await db
    .update(pages)
    .set({
      design: check.data as never,
      templateSlug: v.templateSlug,
      updatedAt: new Date(),
      version: sql`${pages.version} + 1`,
    })
    .where(eq(pages.id, pageId));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "page.version.restore",
    targetType: "page",
    targetId: pageId,
    meta: { versionId },
  });
  return { ok: true, design: check.data };
}

export async function applyTemplateAction(
  pageId: string,
  templateSlug: string
): Promise<StudioResult> {
  const { user, page } = await ownPage(pageId);
  const preset = TEMPLATE_PRESETS.find((t) => t.slug === templateSlug);
  if (!preset) return { error: "القالب غير موجود." };

  const rows = await db
    .select({ design: pages.design })
    .from(pages)
    .where(eq(pages.id, page.id))
    .limit(1);
  const current = designSchema.safeParse(rows[0]?.design ?? {});
  const base = current.success ? current.data : emptyDesign();

  // Switching templates preserves content: only presentation changes.
  const merged: Design = {
    ...base,
    theme: { ...base.theme, ...preset.design.theme },
    intro: { ...base.intro, ...preset.design.intro },
  };

  await db
    .update(pages)
    .set({
      templateSlug,
      design: merged as never,
      updatedAt: new Date(),
      version: sql`${pages.version} + 1`,
    })
    .where(eq(pages.id, page.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "page.template.apply",
    targetType: "page",
    targetId: page.id,
    meta: { templateSlug },
  });
  return { ok: true, design: merged };
}

export async function saveAsTemplateAction(
  pageId: string,
  name: string
): Promise<StudioResult> {
  const { user } = await ownPage(pageId);
  const rows = await db
    .select({ design: pages.design, templateSlug: pages.templateSlug })
    .from(pages)
    .where(eq(pages.id, pageId))
    .limit(1);
  const check = designSchema.safeParse(rows[0]?.design ?? {});
  if (!check.success) return { error: "لا يمكن حفظ تصميم غير صالح كقالب." };

  await db.insert(templateSubmissions).values({
    userId: user.id,
    name: name.slice(0, 60) || "قالب شخصي",
    design: check.data as never,
    note: "قالب محفوظ من المحرر — لا يُنشر إلا بعد مراجعة الإدارة.",
    status: "pending",
  });

  await notify({
    userId: user.id,
    category: "platform",
    title: "تم إرسال قالبك للمراجعة",
    body: "سيظهر في معرض القوالب بعد موافقة الإدارة.",
    href: "/dashboard",
    dedupeKey: `tpl:${pageId}:${Date.now()}`,
  });

  return { ok: true };
}

export async function deleteVersionAction(
  pageId: string,
  versionId: string
): Promise<StudioResult> {
  const { user } = await ownPage(pageId);
  await db
    .delete(pageVersions)
    .where(and(eq(pageVersions.id, versionId), eq(pageVersions.pageId, pageId)));
  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "page.version.delete",
    targetType: "page",
    targetId: pageId,
    meta: { versionId },
  });
  return { ok: true };
}

export async function getPageDesignAction(pageId: string) {
  const { page } = await ownPage(pageId);
  const rows = await db
    .select({
      design: pages.design,
      title: pages.title,
      tagline: pages.tagline,
      templateSlug: pages.templateSlug,
      visibility: pages.visibility,
    })
    .from(pages)
    .where(eq(pages.id, page.id))
    .limit(1);
  return rows[0] ?? null;
}

export async function createPageAction(input: {
  title: string;
  templateSlug: string;
}): Promise<StudioResult> {
  const user = await requireUser();
  const verdict = await rateLimit("page-create", user.id);
  if (!verdict.ok) return { error: "تجاوزت حد إنشاء الصفحات." };

  const plan = await currentPlan(user.id);
  const countRows = await db.execute<{ n: string }>(
    sql`SELECT count(*)::text AS n FROM pages WHERE user_id = ${user.id}`
  );
  if (Number(countRows.rows?.[0]?.n ?? "0") >= (plan.limits?.pages ?? 1)) {
    return {
      error: "وصلت إلى الحد الأقصى للصفحات في باقتك. الترقية تزيد الحد.",
    };
  }

  const preset = TEMPLATE_PRESETS.find((t) => t.slug === input.templateSlug);
  const design = emptyDesign();
  if (preset) {
    design.theme = { ...design.theme, ...preset.design.theme } as Design["theme"];
    design.intro = { ...design.intro, ...preset.design.intro } as Design["intro"];
  }

  const inserted = await db
    .insert(pages)
    .values({
      userId: user.id,
      slug: `${user.username}`,
      title: input.title.slice(0, 90) || `صفحة ${user.name}`,
      templateSlug: input.templateSlug,
      design: design as never,
    })
    .returning({ id: pages.id });

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "page.create",
    targetType: "page",
    targetId: inserted[0]?.id,
  });

  return { ok: true, pageId: inserted[0]?.id };
}

export async function updatePageSettingsAction(input: {
  pageId: string;
  title?: string;
  tagline?: string;
  rightClickGuard?: boolean;
  watermark?: boolean;
  messagesEnabled?: boolean;
  anonymousMessages?: boolean;
  introEnabled?: boolean;
}): Promise<StudioResult> {
  const { user, page } = await ownPage(input.pageId);
  await db
    .update(pages)
    .set({
      title: input.title?.slice(0, 90),
      tagline: input.tagline?.slice(0, 140),
      rightClickGuard: input.rightClickGuard,
      watermark: input.watermark,
      messagesEnabled: input.messagesEnabled,
      anonymousMessages: input.anonymousMessages,
      introEnabled: input.introEnabled,
      updatedAt: new Date(),
    })
    .where(eq(pages.id, page.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "page.settings.update",
    targetType: "page",
    targetId: page.id,
  });
  return { ok: true };
}

void users;
void templates;
