"use server";

import crypto from "node:crypto";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  assets,
  customAnswers,
  customQuestions,
  messages,
  notifications,
  pages,
  payments,
  plans,
  subscriptions,
  users,
  verificationRequests,
} from "@/db/schema";
import {
  clientIp,
  getSessionUser,
  hashPassword,
  requireUser,
  verifyPassword,
} from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import {
  DEFAULT_SETTINGS,
  getActivationContact,
  getSetting,
  getVodafoneSettings,
  notify,
  setSetting,
  writeAudit,
} from "@/lib/ops";
import { designSchema } from "@/lib/design";
import { alertAdmins } from "@/lib/alerts";
import { isValidAvatarUrl } from "@/lib/avatars";
import { isEgyptianMobile, isUsablePhone, toWaNumber, waLink } from "@/lib/contact";

export type ActionResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  data?: unknown;
};

const ok = (message?: string, data?: unknown): ActionResult => ({
  ok: true,
  message,
  data,
});

/* ===================== activation (telegram) ===================== */

const CODE_TTL_MINUTES = 30;

export async function requestTelegramActivation(): Promise<ActionResult> {
  const user = await requireUser();
  const verdict = await rateLimit("verify-request", user.id);
  if (!verdict.ok) return { error: "طلبات كثيرة. حاول لاحقًا." };

  const cfg = await getSetting("telegram", DEFAULT_SETTINGS.telegram);
  // The environment variables are the single source of truth. The DB row
  // (admin_settings.telegram) is only a fallback for the bot username and
  // must NOT gate activation: it is seeded as configured=false and no admin
  // screen flips it, which made the bot look "not configured" even with
  // correct env vars.
  const botUsername = (
    process.env.TELEGRAM_BOT_USERNAME?.trim() ||
    String(cfg.botUsername ?? "").trim()
  ).replace(/^@/, "");
  const missing = [
    !process.env.TELEGRAM_BOT_TOKEN?.trim() && "TELEGRAM_BOT_TOKEN",
    !botUsername && "TELEGRAM_BOT_USERNAME",
    !process.env.TELEGRAM_WEBHOOK_SECRET?.trim() && "TELEGRAM_WEBHOOK_SECRET",
  ].filter(Boolean) as string[];
  const configured = missing.length === 0;

  if (!configured) {
    // Never pretend an integration works when it is not configured.
    return {
      error: "التفعيل عبر تيليجرام غير مهيأ بعد.",
      data: {
        configured: false,
        instructions:
          `المتغيّرات الناقصة في الخادم: ${missing.join("، ")}. أضفها في متغيّرات البيئة ثم أعد النشر (Redeploy).`,
      },
    };
  }

  const code = crypto.randomBytes(5).toString("hex").toUpperCase();
  const inserted = await db
    .insert(verificationRequests)
    .values({
      code,
      userId: user.id,
      method: "telegram",
      status: "pending",
      codeExpiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60_000),
    })
    .returning({ id: verificationRequests.id });

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "verify.telegram.request",
    targetType: "user",
    targetId: user.id,
    meta: { requestId: inserted[0]?.id },
  });

  const bot = botUsername;
  return ok("تم إنشاء رمز التفعيل.", {
    configured: true,
    code,
    // The deep link carries ONLY the activation code — never a phone,
    // password or any personal data.
    deepLink: `https://t.me/${bot}?start=${code}`,
    expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60_000).toISOString(),
    requestId: inserted[0]?.id,
  });
}

export async function requestManualActivation(note?: string): Promise<ActionResult> {
  const user = await requireUser();
  const verdict = await rateLimit("verify-request", user.id);
  if (!verdict.ok) return { error: "طلبات كثيرة. حاول لاحقًا." };

  const existing = await db
    .select({ id: verificationRequests.id })
    .from(verificationRequests)
    .where(
      and(
        eq(verificationRequests.userId, user.id),
        eq(verificationRequests.method, "manual"),
        eq(verificationRequests.status, "pending")
      )
    )
    .limit(1);
  if (existing[0]) return { error: "لديك طلب تفعيل قيد المراجعة بالفعل." };

  const requestId = crypto.randomBytes(4).toString("hex").toUpperCase();
  await db.insert(verificationRequests).values({
    code: requestId,
    userId: user.id,
    method: "manual",
    status: "pending",
    message: note?.slice(0, 500),
  });

  await db
    .update(users)
    .set({ status: "pending", updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "verify.manual.request",
    targetType: "user",
    targetId: user.id,
    meta: { requestId },
  });

  const cfg = await getActivationContact();
  // The ready-made message contains the username and request id only —
  // never a password, token or login code.
  const message = cfg.message
    .replaceAll("{REQUEST_ID}", requestId)
    .replaceAll("{USERNAME}", user.username);

  await alertAdmins(`🔔 طلب تفعيل جديد\n@${user.username}\nرقم الطلب: ${requestId}`);

  const usable = isUsablePhone(cfg.contact);
  return ok("تم إرسال طلب التفعيل للمراجعة.", {
    requestId,
    contact: usable ? cfg.contact : "",
    channel: cfg.channel,
    message,
    status: "pending",
    whatsappUrl: usable ? waLink(cfg.contact, message) : null,
  });
}

/* ========================= account actions ====================== */

export async function updateAccountAction(input: {
  name?: string;
  phoneCountry?: string;
  phone?: string;
  governorate?: string;
  marketingOptIn?: boolean;
}): Promise<ActionResult> {
  const user = await requireUser();
  await db
    .update(users)
    .set({
      name: input.name?.slice(0, 80) ?? undefined,
      phoneCountry: input.phoneCountry ?? undefined,
      phone: input.phone?.replace(/\D/g, "").slice(0, 15) ?? undefined,
      governorate: input.governorate ?? undefined,
      marketingOptIn: input.marketingOptIn ?? undefined,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "account.update",
    targetType: "user",
    targetId: user.id,
  });
  revalidatePath("/dashboard/account");
  return ok("تم حفظ بيانات الحساب.");
}

export async function setAvatarAction(url: string): Promise<ActionResult> {
  const user = await requireUser();
  const isLocal =
    url === "" ||
    /^\/images\/[A-Za-z0-9_\-.\/]+\?tile=\d+$/.test(url) ||
    isValidAvatarUrl(url); // built-in /avatars/*.svg and our own /uploads/*
  const isRemote = /^https:\/\//.test(url);
  if (!isLocal && !isRemote) return { error: "رابط الصورة غير صالح." };

  await db
    .update(users)
    .set({
      avatarUrl: url || null,
      avatarKind: url ? (isLocal ? "library" : "upload") : "none",
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));
  revalidatePath("/dashboard/account");
  return ok(url ? "تم تحديث الصورة." : "تمت إزالة الصورة.");
}

export async function changePasswordAction(input: {
  current: string;
  next: string;
}): Promise<ActionResult> {
  const user = await requireUser();
  const verdict = await rateLimit("login", `pw:${user.id}`);
  if (!verdict.ok) return { error: "محاولات كثيرة. حاول لاحقًا." };

  const rows = await db
    .select({ hash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  if (!rows[0] || !verifyPassword(input.current, rows[0].hash)) {
    return { error: "كلمة السر الحالية غير صحيحة." };
  }
  if (input.next.length < 8) {
    return { error: "كلمة السر الجديدة قصيرة جدًا." };
  }

  await db
    .update(users)
    .set({
      passwordHash: hashPassword(input.next),
      // Invalidates every existing session cookie.
      sessionVersion: sql`${users.sessionVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "account.password.change",
    targetType: "user",
    targetId: user.id,
  });
  await notify({
    userId: user.id,
    category: "security",
    title: "تم تغيير كلمة السر",
    body: "إذا لم تكن أنت، تواصل مع الدعم فورًا.",
    href: "/dashboard/account",
    dedupeKey: `pw:${user.id}:${Date.now()}`,
  });
  return ok("تم تغيير كلمة السر. ستحتاج إلى تسجيل الدخول من جديد.");
}

/** Export: states clearly what is and is not included. */
export async function exportAccountAction(): Promise<ActionResult> {
  const user = await requireUser();
  const pageRows = await db
    .select()
    .from(pages)
    .where(eq(pages.userId, user.id));
  const msgRows = await db
    .select()
    .from(messages)
    .where(inArray(messages.pageId, pageRows.map((p) => p.id)));

  return ok("تم تجهيز النسخة.", {
    generatedAt: new Date().toISOString(),
    includes: [
      "بيانات الحساب العامة (الاسم، اسم المستخدم، المحافظة)",
      "محتوى صفحتك: النصوص، الأقسام، الروابط، إعدادات التصميم",
      "الرسائل والإجابات المحفوظة في حسابك",
      "روابط الملفات التي رفعتها",
    ],
    excludes: [
      "كلمة السر أو أي بيانات دخول",
      "أي بيانات عن الزوّار",
      "سجلات الأمان والتدقيق الداخلية",
      "الملفات المحذوفة سابقًا",
    ],
    account: {
      name: user.name,
      username: user.username,
      governorate: user.governorate,
      createdAt: user.createdAt,
    },
    pages: pageRows.map((p) => ({
      slug: p.slug,
      title: p.title,
      visibility: p.visibility,
      design: p.design,
    })),
    messages: msgRows.map((m) => ({
      body: m.body,
      senderName: m.isAnonymous ? null : m.senderName,
      status: m.status,
      createdAt: m.createdAt,
    })),
    assetLinks: (
      await db
        .select({ url: assets.url })
        .from(assets)
        .where(eq(assets.userId, user.id))
    ).map((a) => a.url),
  });
}

export async function deleteAccountAction(): Promise<ActionResult> {
  const user = await requireUser();
  const verdict = await rateLimit("account-recovery", user.id);
  if (!verdict.ok) return { error: "محاولات كثيرة. حاول لاحقًا." };

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "account.delete",
    targetType: "user",
    targetId: user.id,
    meta: { username: user.username },
  });

  // Cascade removes pages, messages, assets rows and notifications.
  await db.delete(users).where(eq(users.id, user.id));
  return ok("تم حذف الحساب وبياناته وفق سياسة الحذف.");
}

/* ======================= message moderation ===================== */

const MOD_ACTIONS = ["publish", "private", "delete", "report", "restore"] as const;

export async function moderateMessageAction(
  ids: string[],
  action: (typeof MOD_ACTIONS)[number]
): Promise<ActionResult> {
  const user = await requireUser();
  if (!ids.length) return { error: "لم يتم تحديد رسائل." };
  if (ids.length > 200) return { error: "حد أقصى 200 رسالة في العملية الواحدة." };

  // Ownership is verified server-side for every single row.
  const owned = await db
    .select({ id: messages.id })
    .from(messages)
    .innerJoin(pages, eq(pages.id, messages.pageId))
    .where(inArray(messages.id, ids));

  const ownedIds = owned.map((m) => m.id);
  if (!ownedIds.length) return { error: "لا توجد رسائل تخصك." };

  if (action === "delete") {
    await db
      .update(messages)
      .set({ status: "deleted" })
      .where(
        inArray(
          messages.id,
          ownedIds
        )
      );
    await writeAudit({
      actorId: user.id,
      actorLabel: user.username,
      action: "messages.delete",
      targetType: "messages",
      targetId: String(ownedIds.length),
      meta: { count: ownedIds.length },
    });
    return ok(`تم حذف ${ownedIds.length} رسالة.`);
  }

  const next =
    action === "publish"
      ? "published"
      : action === "private"
        ? "private"
        : action === "report"
          ? "reported"
          : "new";

  await db
    .update(messages)
    .set({ status: next as never })
    .where(inArray(messages.id, ownedIds));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: `messages.${action}`,
    targetType: "messages",
    targetId: String(ownedIds.length),
    meta: { count: ownedIds.length },
  });
  revalidatePath("/dashboard/inbox");
  return ok(`تم تحديث ${ownedIds.length} رسالة.`);
}

export async function deleteAllMessagesAction(pageId: string): Promise<ActionResult> {
  const user = await requireUser();
  const owned = await db
    .select({ id: pages.id })
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.userId, user.id)))
    .limit(1);
  if (!owned[0]) return { error: "الصفحة غير موجودة." };

  await db
    .update(messages)
    .set({ status: "deleted" })
    .where(eq(messages.pageId, pageId));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "messages.delete_all",
    targetType: "page",
    targetId: pageId,
  });
  revalidatePath("/dashboard/inbox");
  return ok("تم حذف كل الرسائل نهائيًا من العرض.");
}

/* ==================== custom questions & answers ================ */

export async function createQuestionAction(input: {
  pageId: string;
  question: string;
}): Promise<ActionResult> {
  const user = await requireUser();
  const owned = await db
    .select({ id: pages.id })
    .from(pages)
    .where(and(eq(pages.id, input.pageId), eq(pages.userId, user.id)))
    .limit(1);
  if (!owned[0]) return { error: "الصفحة غير موجودة." };

  const q = input.question.trim().slice(0, 220);
  if (q.length < 5) return { error: "السؤال قصير جدًا." };

  const slug = crypto.randomBytes(5).toString("base64url").slice(0, 10).toLowerCase();
  await db.insert(customQuestions).values({
    pageId: input.pageId,
    slug,
    question: q,
    enabled: true,
  });
  revalidatePath("/dashboard/inbox");
  return ok("تم إنشاء السؤال.", { slug });
}

export async function toggleQuestionAction(
  questionId: string,
  enabled: boolean
): Promise<ActionResult> {
  const user = await requireUser();
  const owned = await db
    .select({ id: customQuestions.id })
    .from(customQuestions)
    .innerJoin(pages, eq(pages.id, customQuestions.pageId))
    .where(and(eq(customQuestions.id, questionId), eq(pages.userId, user.id)))
    .limit(1);
  if (!owned[0]) return { error: "السؤال غير موجود." };

  await db
    .update(customQuestions)
    .set({ enabled })
    .where(eq(customQuestions.id, owned[0].id));
  revalidatePath("/dashboard/inbox");
  return ok(enabled ? "تم تفعيل السؤال." : "تم إيقاف السؤال.");
}

export async function moderateAnswerAction(
  ids: string[],
  action: "publish" | "delete"
): Promise<ActionResult> {
  const user = await requireUser();
  if (!ids.length) return { error: "لم يتم تحديد إجابات." };

  const owned = await db
    .select({ id: customAnswers.id })
    .from(customAnswers)
    .innerJoin(pages, eq(pages.id, customAnswers.pageId))
    .where(and(inArray(customAnswers.id, ids), eq(pages.userId, user.id)));

  const ownedIds = owned.map((a) => a.id);
  if (!ownedIds.length) return { error: "لا توجد إجابات تخصك." };

  await db
    .update(customAnswers)
    .set({ status: action === "publish" ? "published" : "deleted" })
    .where(inArray(customAnswers.id, ownedIds));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: `answers.${action}`,
    targetType: "answers",
    targetId: String(ownedIds.length),
    meta: { count: ownedIds.length },
  });
  revalidatePath("/dashboard/inbox");
  return ok(`تم تحديث ${ownedIds.length} إجابة.`);
}

/* ========================= notifications ======================== */

export async function markNotificationsAction(
  ids: string[] | "all",
  mode: "read" | "dismiss"
): Promise<ActionResult> {
  const user = await requireUser();
  const cond =
    ids === "all"
      ? eq(notifications.userId, user.id)
      : and(eq(notifications.userId, user.id), inArray(notifications.id, ids));

  await db
    .update(notifications)
    .set(
      mode === "read"
        ? { readAt: new Date() }
        : { dismissedAt: new Date(), readAt: new Date() }
    )
    .where(cond);

  revalidatePath("/dashboard/inbox");
  return ok(mode === "read" ? "تم تعليم الإشعارات كمقروءة." : "تم إغلاق الإشعارات.");
}

/* =========================== billing ============================ */

export async function requestSubscriptionAction(input: {
  planSlug: string;
  period: "monthly" | "yearly";
  couponCode?: string;
}): Promise<ActionResult> {
  const user = await requireUser();
  const verdict = await rateLimit("admin", `billing:${user.id}`);
  if (!verdict.ok) return { error: "طلبات كثيرة. حاول لاحقًا." };

  const planRows = await db
    .select()
    .from(plans)
    .where(and(eq(plans.slug, input.planSlug), eq(plans.status, "active")))
    .limit(1);
  const plan = planRows[0];
  if (!plan) return { error: "الباقة غير متاحة." };

  const base =
    input.period === "yearly" ? plan.priceYearly : plan.priceMonthly;
  if (base <= 0) return { error: "هذه الباقة مجانية ولا تحتاج إلى دفع." };
  let amount = base;
  let couponUsed: string | undefined;

  if (input.couponCode?.trim()) {
    const { coupons } = await import("@/db/schema");
    const c = await db
      .select()
      .from(coupons)
      .where(
        and(
          sql`lower(${coupons.code}) = ${input.couponCode.trim().toLowerCase()}`,
          eq(coupons.active, true)
        )
      )
      .limit(1);
    const coupon = c[0];
    const valid =
      coupon &&
      (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date()) &&
      (!coupon.maxUses || coupon.usedCount < coupon.maxUses);

    if (valid) {
      amount = coupon.percentOff
        ? Math.round((base * (100 - coupon.percentOff)) / 100)
        : Math.max(0, base - (coupon.amountOff ?? 0));
      couponUsed = coupon.code;
      await db
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.id, coupon.id));
    }
  }

  const vf = await getVodafoneSettings();
  const useVodafone = vf.enabled && isUsablePhone(vf.number);

  // One open request at a time: older unpaid requests are closed.
  await db
    .update(payments)
    .set({ status: "canceled", note: "استُبدل بطلب أحدث", decidedAt: new Date() })
    .where(and(eq(payments.userId, user.id), eq(payments.status, "pending")));

  const payment = await db
    .insert(payments)
    .values({
      userId: user.id,
      planId: plan.id,
      amount,
      currency: plan.currency,
      // Price is captured now so later price edits never change history.
      priceSnapshot: base,
      period: input.period,
      status: "pending",
      method: useVodafone ? "vodafone_cash" : "manual",
      couponCode: couponUsed,
    })
    .returning({ id: payments.id });

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "billing.payment.request",
    targetType: "payment",
    targetId: payment[0]?.id,
    meta: { plan: plan.slug, period: input.period, amount },
  });

  await notify({
    userId: user.id,
    category: "plan",
    title: "طلب اشتراك قيد المراجعة",
    body: `باقة ${plan.nameAr} — ${amount} ${plan.currency}. ستتم مراجعة الدفع يدويًا.`,
    href: "/dashboard/billing",
    dedupeKey: `pay:${payment[0]?.id}`,
  });

  await alertAdmins(
    `💳 طلب اشتراك جديد\n@${user.username}\nباقة ${plan.nameAr} — ${amount} ${plan.currency}`
  );

  const paymentId = payment[0]?.id;
  if (useVodafone) {
    const waText = `مرحبًا FOLIO، حوّلت ${amount} ${plan.currency} عبر فودافون كاش لاشتراك باقة ${plan.nameAr}.\nاسم المستخدم: ${user.username}\nرقم العملية: ${String(paymentId).slice(0, 8).toUpperCase()}`;
    const waTarget = isUsablePhone(vf.whatsapp) ? vf.whatsapp : vf.number;
    return ok("تم إنشاء طلب الاشتراك. حوّل المبلغ ثم أكّد التحويل.", {
      paymentId,
      amount,
      priceSnapshot: base,
      currency: plan.currency,
      planName: plan.nameAr,
      vodafone: {
        number: vf.number,
        holderName: vf.holderName,
        instructions: vf.instructions,
        whatsappUrl: waLink(waTarget, waText),
      },
    });
  }

  return ok(
    "تم إنشاء طلب الاشتراك وسيتم التواصل معك لإتمام الدفع.",
    { paymentId, amount, priceSnapshot: base, currency: plan.currency, planName: plan.nameAr }
  );
}

/**
 * The user confirms they sent the Vodafone Cash transfer. This does NOT
 * activate anything — an admin still verifies the money and approves.
 */
export async function submitPaymentProofAction(input: {
  paymentId: string;
  senderPhone: string;
  reference?: string;
}): Promise<ActionResult> {
  const user = await requireUser();
  const verdict = await rateLimit("admin", `proof:${user.id}`);
  if (!verdict.ok) return { error: "طلبات كثيرة. حاول لاحقًا." };

  if (!isEgyptianMobile(input.senderPhone)) {
    return { error: "أدخل رقم المحفظة التي حوّلت منها (مثال: 01012345678)." };
  }
  const senderPhone = toWaNumber(input.senderPhone).slice(0, 20);
  const reference = input.reference?.trim().slice(0, 90) || null;

  const rows = await db
    .select({ id: payments.id, amount: payments.amount, currency: payments.currency })
    .from(payments)
    .where(
      and(
        eq(payments.id, input.paymentId),
        eq(payments.userId, user.id),
        eq(payments.status, "pending")
      )
    )
    .limit(1);
  const p = rows[0];
  if (!p) return { error: "طلب الدفع غير موجود أو تمت معالجته." };

  await db
    .update(payments)
    .set({ senderPhone, providerRef: reference, proofSubmittedAt: new Date() })
    .where(eq(payments.id, p.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "billing.payment.proof",
    targetType: "payment",
    targetId: p.id,
  });
  await notify({
    userId: user.id,
    category: "plan",
    title: "استلمنا تأكيد التحويل",
    body: "سنراجع التحويل ونفعّل اشتراكك فور التأكد، وغالبًا خلال ساعات.",
    href: "/dashboard/billing",
    dedupeKey: `proof:${p.id}`,
  });
  await alertAdmins(
    `✅ تأكيد تحويل فودافون كاش\n@${user.username}\n${p.amount} ${p.currency}\nمن المحفظة: ${senderPhone}${reference ? `\nمرجع: ${reference}` : ""}`
  );

  revalidatePath("/dashboard/billing");
  return ok("وصلنا تأكيد التحويل. سيتم تفعيل اشتراكك بعد المراجعة.");
}

export async function cancelSubscriptionAction(): Promise<ActionResult> {
  const user = await requireUser();
  await db
    .update(subscriptions)
    .set({ status: "canceled", canceledAt: new Date() })
    .where(eq(subscriptions.userId, user.id));

  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "billing.subscription.cancel",
    targetType: "user",
    targetId: user.id,
  });
  // Data is kept: only the plan limits change at the end of the period.
  return ok("تم إلغاء التجديد التلقائي. بياناتك وصفحاتك تبقى كما هي.");
}

/* ==================== misc helpers used by UI =================== */

export async function getActivationStatusAction(): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { error: "غير مسجل الدخول." };
  const rows = await db
    .select({
      id: verificationRequests.id,
      code: verificationRequests.code,
      method: verificationRequests.method,
      status: verificationRequests.status,
      createdAt: verificationRequests.createdAt,
      decisionNote: verificationRequests.decisionNote,
    })
    .from(verificationRequests)
    .where(eq(verificationRequests.userId, user.id))
    .orderBy(desc(verificationRequests.createdAt))
    .limit(5);

  return ok(undefined, { status: user.status, requests: rows });
}

void setSetting;
void z;
