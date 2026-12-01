"use server";

import crypto from "node:crypto";

import { and, desc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  adminSettings,
  auditLogs,
  avatarLibrary,
  badges,
  coupons,
  payments,
  plans,
  subscriptions,
  templateSubmissions,
  templates,
  users,
  verificationRequests,
} from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { notify, setSetting, writeAudit } from "@/lib/ops";
import { isEgyptianMobile, isUsablePhone } from "@/lib/contact";

export type AdminResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  data?: unknown;
};

async function adminGuard(action: string) {
  const admin = await requireAdmin();
  const verdict = await rateLimit("admin", `${admin.id}:${action}`);
  if (!verdict.ok) throw new Error("RATE_LIMITED");
  return admin;
}

/* ------------------------ verification ------------------------- */

export async function decideVerificationAction(input: {
  requestId: string;
  decision: "approved" | "rejected";
  note?: string;
}): Promise<AdminResult> {
  const admin = await adminGuard("verification");

  const rows = await db
    .select({ id: verificationRequests.id, userId: verificationRequests.userId })
    .from(verificationRequests)
    .where(eq(verificationRequests.id, input.requestId))
    .limit(1);
  const req = rows[0];
  if (!req) return { error: "الطلب غير موجود." };

  await db
    .update(verificationRequests)
    .set({
      status: input.decision,
      decidedBy: admin.id,
      decidedAt: new Date(),
      decisionNote: input.note?.slice(0, 500),
    })
    .where(eq(verificationRequests.id, req.id));

  await db
    .update(users)
    .set({
      status: input.decision === "approved" ? "verified" : "rejected",
      statusNote: input.note?.slice(0, 500) ?? null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, req.userId));

  await notify({
    userId: req.userId,
    category: "account",
    title:
      input.decision === "approved" ? "تم تفعيل حسابك" : "تم رفض طلب التفعيل",
    body:
      input.decision === "approved"
        ? "يمكنك الآن نشر صفحتك ومشاركتها."
        : (input.note ?? "راجع البيانات وأرسل طلبًا جديدًا."),
    href: "/dashboard/account",
    dedupeKey: `verify:${req.id}`,
  });

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: `admin.verification.${input.decision}`,
    targetType: "verification_request",
    targetId: req.id,
    meta: { userId: req.userId },
  });

  revalidatePath("/admin");
  return { ok: true, message: "تم تسجيل القرار." };
}

export async function setUserStatusAction(input: {
  userId: string;
  status: "unverified" | "pending" | "verified" | "rejected";
  role?: "user" | "moderator" | "admin";
  note?: string;
}): Promise<AdminResult> {
  const admin = await adminGuard("users");

  if (input.userId === admin.id && input.role && input.role !== "admin") {
    return { error: "لا يمكنك إزالة صلاحيتك الإدارية بنفسك." };
  }

  await db
    .update(users)
    .set({
      status: input.status,
      role: input.role ?? undefined,
      statusNote: input.note?.slice(0, 500) ?? null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, input.userId));

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.user.update",
    targetType: "user",
    targetId: input.userId,
    meta: { status: input.status, role: input.role },
  });

  revalidatePath("/admin");
  return { ok: true, message: "تم تحديث المستخدم." };
}

/* --------------------------- plans ----------------------------- */

export async function savePlanAction(input: {
  id?: string;
  slug: string;
  name: string;
  nameAr: string;
  description?: string;
  priceMonthly: number;
  priceYearly: number;
  limits: Record<string, number>;
  features: Record<string, boolean>;
  status: "active" | "archived";
  sortOrder: number;
}): Promise<AdminResult> {
  const admin = await adminGuard("plans");

  const values = {
    slug: input.slug.slice(0, 32),
    name: input.name.slice(0, 60),
    nameAr: input.nameAr.slice(0, 60),
    description: input.description?.slice(0, 600),
    priceMonthly: Math.max(0, input.priceMonthly | 0),
    priceYearly: Math.max(0, input.priceYearly | 0),
    limits: input.limits as never,
    features: input.features as never,
    status: input.status,
    sortOrder: input.sortOrder | 0,
    updatedAt: new Date(),
  };

  if (!/^[a-z0-9_-]{2,32}$/.test(values.slug)) {
    return { error: "المعرّف (slug) حروف إنجليزية صغيرة وأرقام وشرطة فقط." };
  }
  if (values.name.trim().length < 2 || values.nameAr.trim().length < 2) {
    return { error: "اكتب اسم الباقة بالعربية والإنجليزية." };
  }

  try {
    if (input.id) {
      await db.update(plans).set(values).where(eq(plans.id, input.id));
    } else {
      await db.insert(plans).values(values);
    }
  } catch (err) {
    if (/plans_slug_key|duplicate key/i.test(String(err))) {
      return { error: "يوجد باقة بنفس المعرّف (slug). اختر معرّفًا آخر." };
    }
    console.error("[plan]", err);
    return { error: "تعذّر حفظ الباقة." };
  }

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: input.id ? "admin.plan.update" : "admin.plan.create",
    targetType: "plan",
    targetId: input.id ?? input.slug,
    meta: { priceMonthly: values.priceMonthly, priceYearly: values.priceYearly },
  });

  revalidatePath("/admin");
  return { ok: true, message: "تم حفظ الباقة." };
}

export async function decidePaymentAction(input: {
  paymentId: string;
  decision: "pending" | "paid" | "failed" | "refunded" | "canceled";
  note?: string;
}): Promise<AdminResult> {
  const admin = await adminGuard("payments");

  const rows = await db
    .select()
    .from(payments)
    .where(eq(payments.id, input.paymentId))
    .limit(1);
  const p = rows[0];
  if (!p) return { error: "العملية غير موجودة." };
  if (p.status === input.decision) {
    return { ok: true, message: "الحالة كما هي، لم يتغير شيء." };
  }

  const wasPaid = p.status === "paid";

  await db
    .update(payments)
    .set({
      status: input.decision,
      decidedBy: admin.id,
      decidedAt: new Date(),
      note: input.note?.slice(0, 500) ?? p.note,
    })
    .where(eq(payments.id, p.id));

  if (input.decision === "paid" && p.planId && !wasPaid) {
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + (p.period === "yearly" ? 12 : 1));

    await db
      .update(subscriptions)
      .set({ status: "canceled", canceledAt: new Date() })
      .where(
        and(eq(subscriptions.userId, p.userId), eq(subscriptions.status, "active"))
      );

    const sub = await db
      .insert(subscriptions)
      .values({
        userId: p.userId,
        planId: p.planId,
        status: "active",
        period: p.period,
        // Historical price is preserved on the payment row.
        priceSnapshot: p.priceSnapshot,
        currency: p.currency,
        expiresAt,
      })
      .returning({ id: subscriptions.id });

    if (sub[0]) {
      await db
        .update(payments)
        .set({ subscriptionId: sub[0].id })
        .where(eq(payments.id, p.id));
    }

    await notify({
      userId: p.userId,
      category: "plan",
      title: "تم تفعيل اشتراكك",
      body: `تم تأكيد الدفع وتفعيل الباقة حتى ${expiresAt.toLocaleDateString("ar-EG")}.`,
      href: "/dashboard/billing",
      dedupeKey: `sub:${p.id}`,
    });
  }

  // Money returned / payment voided after it was approved → end that subscription.
  if (wasPaid && input.decision !== "paid" && p.subscriptionId) {
    await db
      .update(subscriptions)
      .set({ status: "canceled", canceledAt: new Date() })
      .where(eq(subscriptions.id, p.subscriptionId));
    await notify({
      userId: p.userId,
      category: "plan",
      title: "تم إيقاف اشتراكك",
      body: "تم إلغاء عملية الدفع المرتبطة باشتراكك. تواصل مع الإدارة للمساعدة.",
      href: "/dashboard/billing",
      dedupeKey: `subend:${p.id}:${Date.now()}`,
    });
  }

  if (input.decision === "failed") {
    await notify({
      userId: p.userId,
      category: "plan",
      title: "لم نتمكن من تأكيد الدفع",
      body:
        input.note?.slice(0, 300) ||
        "لم يصلنا التحويل أو كانت البيانات غير مطابقة. يمكنك إنشاء طلب جديد أو التواصل مع الإدارة.",
      href: "/dashboard/billing",
      dedupeKey: `payfail:${p.id}`,
    });
  }

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: `admin.payment.${input.decision}`,
    targetType: "payment",
    targetId: p.id,
    meta: { userId: p.userId, amount: p.amount },
  });

  revalidatePath("/admin");
  return { ok: true, message: "تم تحديث حالة الدفع." };
}

/* ------------------------ template review ---------------------- */

export async function decideTemplateAction(input: {
  submissionId: string;
  decision: "approved" | "rejected";
  note?: string;
}): Promise<AdminResult> {
  const admin = await adminGuard("templates");

  const rows = await db
    .select()
    .from(templateSubmissions)
    .where(eq(templateSubmissions.id, input.submissionId))
    .limit(1);
  const sub = rows[0];
  if (!sub) return { error: "الطلب غير موجود." };

  await db
    .update(templateSubmissions)
    .set({
      status: input.decision,
      reviewedBy: admin.id,
      reviewedAt: new Date(),
      reviewNote: input.note?.slice(0, 500),
    })
    .where(eq(templateSubmissions.id, sub.id));

  if (input.decision === "approved") {
    await db
      .insert(templates)
      .values({
        slug: `u-${sub.id.slice(0, 8)}`,
        name: sub.name,
        nameAr: sub.name,
        category: sub.category ?? "community",
        description: sub.note ?? "",
        design: sub.design as never,
        status: "approved",
        ownerId: sub.userId,
        reviewedBy: admin.id,
        reviewedAt: new Date(),
      })
      .onConflictDoNothing();

    await notify({
      userId: sub.userId,
      category: "platform",
      title: "قُبل قالبك في المعرض",
      body: "شكرًا لمساهمتك. قالبك متاح الآن للمستخدمين.",
      href: "/dashboard",
      dedupeKey: `tpl-acc:${sub.id}`,
    });
  }

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: `admin.template.${input.decision}`,
    targetType: "template_submission",
    targetId: sub.id,
    meta: { userId: sub.userId },
  });

  revalidatePath("/admin");
  return { ok: true, message: "تم تحديث حالة القالب." };
}

/* ----------------------- avatar library ------------------------ */

export async function addAvatarAction(input: {
  label: string;
  group: string;
  url: string;
}): Promise<AdminResult> {
  const admin = await adminGuard("avatars");
  if (!/^\/images\/|^https:\/\//.test(input.url)) {
    return { error: "رابط الصورة غير صالح." };
  }

  await db.insert(avatarLibrary).values({
    label: input.label.slice(0, 60) || "صورة",
    group: input.group.slice(0, 16) || "neutral",
    url: input.url.slice(0, 600),
    active: true,
  });

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.avatar.add",
    targetType: "avatar",
    targetId: input.url.slice(0, 60),
  });
  revalidatePath("/admin");
  return { ok: true, message: "تمت إضافة الصورة." };
}

export async function toggleAvatarAction(id: string, active: boolean): Promise<AdminResult> {
  const admin = await adminGuard("avatars");
  await db.update(avatarLibrary).set({ active }).where(eq(avatarLibrary.id, id));
  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.avatar.toggle",
    targetType: "avatar",
    targetId: id,
    meta: { active },
  });
  revalidatePath("/admin");
  return { ok: true };
}

/* -------------------------- coupons ---------------------------- */

export async function saveCouponAction(input: {
  code: string;
  percentOff?: number;
  amountOff?: number;
  maxUses?: number;
  expiresAt?: string;
}): Promise<AdminResult> {
  const admin = await adminGuard("coupons");
  const code = input.code.trim().toUpperCase().slice(0, 32);
  if (code.length < 3) return { error: "الكود قصير جدًا." };

  await db
    .insert(coupons)
    .values({
      code,
      percentOff: input.percentOff ?? null,
      amountOff: input.amountOff ?? null,
      maxUses: input.maxUses ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      active: true,
    })
    .onConflictDoUpdate({
      target: coupons.code,
      set: {
        percentOff: input.percentOff ?? null,
        amountOff: input.amountOff ?? null,
        maxUses: input.maxUses ?? null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      },
    });

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.coupon.save",
    targetType: "coupon",
    targetId: code,
  });
  revalidatePath("/admin");
  return { ok: true, message: "تم حفظ الكوبون." };
}

/* -------------------------- settings --------------------------- */

export async function saveSettingsAction(input: {
  key:
    | "manual_activation"
    | "telegram"
    | "payment"
    | "rate_limits"
    | "upload"
    | "retention"
    | "vodafone_cash"
    | "maintenance"
    | "platform_ads"
    | "search_indexing";
  value: unknown;
}): Promise<AdminResult> {
  const admin = await adminGuard("settings");

  let value = input.value;
  const v = (input.value ?? {}) as Record<string, unknown>;

  if (input.key === "vodafone_cash") {
    const number = String(v.number ?? "").trim().slice(0, 20);
    const whatsapp = String(v.whatsapp ?? "").trim().slice(0, 20);
    const enabled = Boolean(v.enabled);
    if (enabled && !isEgyptianMobile(number)) {
      return { error: "أدخل رقم فودافون كاش صحيحًا (مثال: 01012345678) قبل التفعيل." };
    }
    if (whatsapp && !isUsablePhone(whatsapp)) {
      return { error: "رقم واتساب غير صالح." };
    }
    value = {
      enabled,
      number,
      holderName: String(v.holderName ?? "").trim().slice(0, 80),
      whatsapp,
      instructions: String(v.instructions ?? "").trim().slice(0, 600),
    };
  }

  if (input.key === "manual_activation") {
    const contact = String(v.contact ?? "").trim().slice(0, 20);
    if (contact && !isUsablePhone(contact)) {
      return { error: "رقم واتساب غير صالح." };
    }
    value = {
      enabled: v.enabled === undefined ? true : Boolean(v.enabled),
      channel: "whatsapp",
      contact,
      message: String(v.message ?? "").trim().slice(0, 500),
    };
  }

  if (input.key === "platform_ads") {
    if (!Array.isArray(v.ads) || v.ads.length > 30) {
      return { error: "قائمة الإعلانات غير صالحة. الحد الأقصى 30 إعلانًا." };
    }
    const safeHttpsUrl = (raw: unknown): string => {
      const candidate = String(raw ?? "").trim();
      if (!candidate) return "";
      if (candidate.length > 600) return "";
      try {
        const parsed = new URL(candidate);
        if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) return "";
        if (parsed.port && parsed.port !== "443") return "";
        return parsed.toString();
      } catch {
        return "";
      }
    };
    const cleanAds = [] as Array<Record<string, unknown>>;
    for (const item of v.ads) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const ad = item as Record<string, unknown>;
      const title = String(ad.title ?? "").trim().slice(0, 100);
      if (!title) continue;
      const startAt = ad.startAt ? new Date(String(ad.startAt)) : null;
      const endAt = ad.endAt ? new Date(String(ad.endAt)) : null;
      if ((startAt && Number.isNaN(startAt.getTime())) || (endAt && Number.isNaN(endAt.getTime()))) {
        return { error: "تاريخ بداية أو نهاية أحد الإعلانات غير صالح." };
      }
      if (startAt && endAt && endAt < startAt) {
        return { error: "تاريخ نهاية الإعلان لازم يكون بعد تاريخ بدايته." };
      }
      const placement = String(ad.placement ?? "profile_bottom");
      if (!["profile_top", "profile_bottom", "home"].includes(placement)) {
        return { error: "مكان عرض أحد الإعلانات غير صالح." };
      }
      cleanAds.push({
        id: /^[a-zA-Z0-9_-]{1,64}$/.test(String(ad.id ?? "")) ? String(ad.id) : crypto.randomUUID(),
        title,
        body: String(ad.body ?? "").trim().slice(0, 400),
        imageUrl: safeHttpsUrl(ad.imageUrl),
        href: safeHttpsUrl(ad.href),
        placement,
        active: ad.active === true,
        startAt: startAt ? startAt.toISOString() : null,
        endAt: endAt ? endAt.toISOString() : null,
      });
    }
    value = { ads: cleanAds };
  }
  if (input.key === "search_indexing") {
    if (typeof v.enabled !== "boolean") return { error: "اختار تشغيل أو إيقاف فهرسة جوجل." };
    value = { enabled: v.enabled };
  }

  if (input.key === "maintenance") {
    value = {
      enabled: Boolean(v.enabled),
      message: String(v.message ?? "").trim().slice(0, 300),
    };
  }

  await setSetting(input.key, value, admin.id);
  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.settings.update",
    targetType: "setting",
    targetId: input.key,
    meta: { key: input.key },
  });
  revalidatePath("/admin");
  return { ok: true, message: "تم حفظ الإعدادات." };
}

/* --------------------- platform achievements ------------------- */
export async function setAchievementAction(input: { userId: string; code: string; award: boolean }): Promise<AdminResult> {
  const admin = await adminGuard("achievement");
  const allowed = ["early_creator", "profile_complete", "project_builder", "community_star", "verified"];
  if (!allowed.includes(input.code) || !/^[0-9a-f-]{36}$/i.test(input.userId)) return { error: "بيانات غير صالحة." };
  if (input.award) {
    await db.insert(badges).values({ userId: input.userId, code: input.code }).onConflictDoNothing();
  } else {
    await db.delete(badges).where(and(eq(badges.userId, input.userId), eq(badges.code, input.code)));
  }
  await writeAudit({ actorId: admin.id, actorLabel: admin.username, action: input.award ? "admin.achievement.award" : "admin.achievement.remove", targetType: "user", targetId: input.userId, meta: { code: input.code } });
  revalidatePath("/admin");
  return { ok: true, message: input.award ? "تمت إضافة الإنجاز." : "تم سحب الإنجاز." };
}

/* ------------------------- data views -------------------------- */

export async function adminStatsAction(): Promise<AdminResult> {
  await adminGuard("stats");

  const [userCount, pageCount, msgCount, storage] = await Promise.all([
    db.execute<{ n: string }>(sql`SELECT count(*)::text AS n FROM users`),
    db.execute<{ n: string }>(sql`SELECT count(*)::text AS n FROM pages`),
    db.execute<{ n: string }>(sql`SELECT count(*)::text AS n FROM messages`),
    db.execute<{ n: string }>(
      sql`SELECT coalesce(sum(bytes),0)::text AS n FROM assets WHERE deleted_at IS NULL`
    ),
  ]);

  return ok(undefined, {
    users: Number(userCount.rows?.[0]?.n ?? 0),
    pages: Number(pageCount.rows?.[0]?.n ?? 0),
    messages: Number(msgCount.rows?.[0]?.n ?? 0),
    storageBytes: Number(storage.rows?.[0]?.n ?? 0),
  });
}

const ok = (message?: string, data?: unknown): AdminResult => ({
  ok: true,
  message,
  data,
});

export async function auditLogRows(limit = 60) {
  await adminGuard("audit");
  return db
    .select({
      id: auditLogs.id,
      actorLabel: auditLogs.actorLabel,
      action: auditLogs.action,
      targetType: auditLogs.targetType,
      targetId: auditLogs.targetId,
      meta: auditLogs.meta,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}

export async function adminSettingsRows() {
  await adminGuard("settings-read");
  return db
    .select({ key: adminSettings.key, value: adminSettings.value })
    .from(adminSettings)
    .limit(20);
}

void and;
