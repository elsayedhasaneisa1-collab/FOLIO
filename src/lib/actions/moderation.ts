"use server";

import crypto from "node:crypto";
import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  announcements,
  blockedSenders,
  messages,
  pages,
  payments,
  reports,
  subscriptions,
  users,
  verificationRequests,
} from "@/db/schema";
import { hashPassword, requireStaff } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { notify, writeAudit } from "@/lib/ops";

export type ModResult = {
  ok?: boolean;
  error?: string;
  message?: string;
  data?: unknown;
};

/**
 * Role is read from the database on every call.
 *  - staff-level tools: admin OR moderator
 *  - adminOnly tools:   admin only
 */
async function guard(action: string, adminOnly = false) {
  const staff = await requireStaff();
  if (adminOnly && staff.role !== "admin") throw new Error("FORBIDDEN");
  const verdict = await rateLimit("admin", `${staff.id}:${action}`);
  if (!verdict.ok) throw new Error("RATE_LIMITED");
  return staff;
}

const clip = (v: string | undefined | null, n: number) =>
  (v ?? "").trim().slice(0, n);

/* ============================ pages ============================ */

export async function suspendPageAction(input: {
  pageId: string;
  suspend: boolean;
  reason?: string;
}): Promise<ModResult> {
  const staff = await guard("page-suspend");

  const rows = await db
    .select({ id: pages.id, userId: pages.userId, slug: pages.slug })
    .from(pages)
    .where(eq(pages.id, input.pageId))
    .limit(1);
  const page = rows[0];
  if (!page) return { error: "الصفحة غير موجودة." };

  if (input.suspend) {
    const reason = clip(input.reason, 400) || "مخالفة شروط الاستخدام";
    // Suspension also takes the page offline (private), so every public
    // query that only lists published pages stops returning it.
    await db
      .update(pages)
      .set({
        visibility: "private",
        suspendedAt: new Date(),
        suspendedReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(pages.id, page.id));

    await notify({
      userId: page.userId,
      category: "security",
      title: "تم إيقاف صفحتك",
      body: `تم إيقاف صفحتك لسبب: ${reason}. تواصل مع الإدارة لمراجعة القرار.`,
      href: "/dashboard",
      dedupeKey: `suspend:${page.id}:${Date.now()}`,
    });
  } else {
    await db
      .update(pages)
      .set({
        visibility: "draft",
        suspendedAt: null,
        suspendedReason: null,
        updatedAt: new Date(),
      })
      .where(eq(pages.id, page.id));

    await notify({
      userId: page.userId,
      category: "account",
      title: "تم رفع الإيقاف عن صفحتك",
      body: "صفحتك الآن مسودة. يمكنك مراجعتها ونشرها من جديد.",
      href: "/dashboard",
      dedupeKey: `unsuspend:${page.id}:${Date.now()}`,
    });
  }

  await writeAudit({
    actorId: staff.id,
    actorLabel: staff.username,
    action: input.suspend ? "mod.page.suspend" : "mod.page.unsuspend",
    targetType: "page",
    targetId: page.id,
    meta: { reason: clip(input.reason, 200) },
  });

  revalidatePath("/admin");
  revalidatePath(`/@${page.slug}`);
  return {
    ok: true,
    message: input.suspend ? "تم إيقاف الصفحة." : "تم رفع الإيقاف (الصفحة الآن مسودة).",
  };
}

/* =========================== reports =========================== */

export async function decideReportAction(input: {
  reportId: string;
  decision: "dismissed" | "warned" | "suspended";
  note?: string;
}): Promise<ModResult> {
  const staff = await guard("report-decide");

  const rows = await db
    .select({
      id: reports.id,
      pageId: reports.pageId,
      status: reports.status,
      userId: pages.userId,
      slug: pages.slug,
    })
    .from(reports)
    .innerJoin(pages, eq(pages.id, reports.pageId))
    .where(eq(reports.id, input.reportId))
    .limit(1);
  const r = rows[0];
  if (!r) return { error: "البلاغ غير موجود." };
  if (r.status !== "open") return { error: "تمت معالجة هذا البلاغ بالفعل." };

  const note = clip(input.note, 400);

  // Every open report on the same page gets the same outcome.
  await db
    .update(reports)
    .set({
      status: input.decision,
      decisionNote: note || null,
      decidedBy: staff.id,
      decidedAt: new Date(),
    })
    .where(and(eq(reports.pageId, r.pageId), eq(reports.status, "open")));

  if (input.decision === "warned") {
    await notify({
      userId: r.userId,
      category: "security",
      title: "تنبيه بخصوص صفحتك",
      body:
        note ||
        "وصلنا بلاغ عن محتوى صفحتك. يرجى مراجعة شروط الاستخدام وتعديل المحتوى.",
      href: "/dashboard",
      dedupeKey: `warn:${r.pageId}:${Date.now()}`,
    });
  }

  if (input.decision === "suspended") {
    await db
      .update(pages)
      .set({
        visibility: "private",
        suspendedAt: new Date(),
        suspendedReason: note || "مخالفة شروط الاستخدام (بلاغ)",
        updatedAt: new Date(),
      })
      .where(eq(pages.id, r.pageId));
    await notify({
      userId: r.userId,
      category: "security",
      title: "تم إيقاف صفحتك",
      body: `بعد مراجعة بلاغ، تم إيقاف صفحتك. ${note}`.trim(),
      href: "/dashboard",
      dedupeKey: `suspend:${r.pageId}:${Date.now()}`,
    });
    revalidatePath(`/@${r.slug}`);
  }

  await writeAudit({
    actorId: staff.id,
    actorLabel: staff.username,
    action: `mod.report.${input.decision}`,
    targetType: "report",
    targetId: r.id,
    meta: { pageId: r.pageId },
  });

  revalidatePath("/admin");
  return { ok: true, message: "تم تسجيل القرار." };
}

/* ========================== messages =========================== */

export async function deleteMessageAction(messageId: string): Promise<ModResult> {
  const staff = await guard("msg-delete");
  const res = await db
    .update(messages)
    .set({ status: "deleted" })
    .where(eq(messages.id, messageId))
    .returning({ id: messages.id });
  if (!res[0]) return { error: "الرسالة غير موجودة." };

  await writeAudit({
    actorId: staff.id,
    actorLabel: staff.username,
    action: "mod.message.delete",
    targetType: "message",
    targetId: messageId,
  });
  revalidatePath("/admin");
  return { ok: true, message: "تم حذف الرسالة." };
}

export async function blockSenderAction(input: {
  messageId: string;
  days: number;
  reason?: string;
}): Promise<ModResult> {
  const staff = await guard("sender-block");

  const rows = await db
    .select({ id: messages.id, ipHash: messages.ipHash })
    .from(messages)
    .where(eq(messages.id, input.messageId))
    .limit(1);
  const m = rows[0];
  if (!m) return { error: "الرسالة غير موجودة." };
  if (!m.ipHash) return { error: "لا توجد بصمة للمرسل لهذه الرسالة." };

  const days = Math.min(365, Math.max(0, Math.floor(input.days || 0)));
  // days = 0 → permanent
  const expiresAt = days > 0 ? new Date(Date.now() + days * 86_400_000) : null;

  await db
    .insert(blockedSenders)
    .values({
      ipHash: m.ipHash,
      reason: clip(input.reason, 300) || null,
      blockedBy: staff.id,
      expiresAt,
    })
    .onConflictDoUpdate({
      target: blockedSenders.ipHash,
      set: { reason: clip(input.reason, 300) || null, blockedBy: staff.id, expiresAt },
    });

  await db.update(messages).set({ status: "deleted" }).where(eq(messages.id, m.id));

  await writeAudit({
    actorId: staff.id,
    actorLabel: staff.username,
    action: "mod.sender.block",
    targetType: "message",
    targetId: m.id,
    meta: { days },
  });
  revalidatePath("/admin");
  return {
    ok: true,
    message: days > 0 ? `تم حظر المرسل ${days} يومًا وحذف الرسالة.` : "تم حظر المرسل نهائيًا وحذف الرسالة.",
  };
}

export async function unblockSenderAction(ipHash: string): Promise<ModResult> {
  const staff = await guard("sender-unblock");
  await db.delete(blockedSenders).where(eq(blockedSenders.ipHash, ipHash));
  await writeAudit({
    actorId: staff.id,
    actorLabel: staff.username,
    action: "mod.sender.unblock",
    targetType: "sender",
    targetId: ipHash.slice(0, 12),
  });
  revalidatePath("/admin");
  return { ok: true, message: "تم رفع الحظر." };
}

/* ============================ users ============================ */

/** Clears the 15-minute login lock and the failed-attempt counter. */
export async function unlockUserAction(userId: string): Promise<ModResult> {
  const staff = await guard("user-unlock");
  const res = await db
    .update(users)
    .set({ loginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ id: users.id, username: users.username });
  if (!res[0]) return { error: "المستخدم غير موجود." };

  await writeAudit({
    actorId: staff.id,
    actorLabel: staff.username,
    action: "mod.user.unlock",
    targetType: "user",
    targetId: userId,
  });
  revalidatePath("/admin");
  return { ok: true, message: "تم فك قفل الحساب." };
}

const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function tempPassword(len = 10): string {
  const bytes = crypto.randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += TEMP_ALPHABET[bytes[i] % TEMP_ALPHABET.length];
  return out;
}

/**
 * There is no e-mail on the platform, so password recovery is manual:
 * the admin generates a temporary password, sends it to the (already
 * identified) user, and every old session is signed out. The temporary
 * password is returned ONCE and is never stored or logged in plaintext.
 */
export async function resetUserPasswordAction(userId: string): Promise<ModResult> {
  const admin = await guard("user-reset-password", true);

  const rows = await db
    .select({ id: users.id, username: users.username, phone: users.phone, phoneCountry: users.phoneCountry })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const u = rows[0];
  if (!u) return { error: "المستخدم غير موجود." };

  const password = tempPassword();
  await db
    .update(users)
    .set({
      passwordHash: hashPassword(password),
      sessionVersion: sql`${users.sessionVersion} + 1`,
      loginAttempts: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, u.id));

  await notify({
    userId: u.id,
    category: "security",
    title: "تمت إعادة تعيين كلمة السر",
    body: "أعادت الإدارة تعيين كلمة سرك. غيّرها من صفحة الحساب بعد الدخول.",
    href: "/dashboard/account",
    dedupeKey: `pwreset:${u.id}:${Date.now()}`,
  });
  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.user.reset_password",
    targetType: "user",
    targetId: u.id,
  });

  revalidatePath("/admin");
  return {
    ok: true,
    message: "تم تعيين كلمة سر مؤقتة. أرسلها للمستخدم الآن — لن تظهر مرة أخرى.",
    data: {
      username: u.username,
      password,
      phone: u.phone ? `${(u.phoneCountry ?? "").replace(/\D/g, "")}${u.phone.replace(/^0/, "")}` : null,
    },
  };
}

/** Privacy request: everything the platform holds about one user, as JSON. */
export async function exportUserDataAction(userId: string): Promise<ModResult> {
  const admin = await guard("user-export", true);

  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const u = userRows[0];
  if (!u) return { error: "المستخدم غير موجود." };

  const [pageRows, msgRows, payRows, subRows, verRows] = await Promise.all([
    db.select().from(pages).where(eq(pages.userId, u.id)).limit(10),
    db
      .select({
        body: messages.body,
        senderName: messages.senderName,
        isAnonymous: messages.isAnonymous,
        status: messages.status,
        createdAt: messages.createdAt,
        pageId: messages.pageId,
      })
      .from(messages)
      .innerJoin(pages, eq(pages.id, messages.pageId))
      .where(eq(pages.userId, u.id))
      .orderBy(desc(messages.createdAt))
      .limit(1000),
    db.select().from(payments).where(eq(payments.userId, u.id)).limit(200),
    db.select().from(subscriptions).where(eq(subscriptions.userId, u.id)).limit(50),
    db.select().from(verificationRequests).where(eq(verificationRequests.userId, u.id)).limit(50),
  ]);

  // Secrets never leave the database.
  const { passwordHash: _ph, telegramChatId: _tg, ...profile } = u;
  void _ph;
  void _tg;

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.user.export",
    targetType: "user",
    targetId: u.id,
  });

  return {
    ok: true,
    message: "تم تجهيز ملف البيانات.",
    data: {
      exportedAt: new Date().toISOString(),
      profile,
      pages: pageRows,
      messagesReceived: msgRows,
      payments: payRows,
      subscriptions: subRows,
      verificationRequests: verRows,
    },
  };
}

/* ======================== announcements ======================== */

export async function sendAnnouncementAction(input: {
  title: string;
  body?: string;
  audience: string; // all | verified | unverified | plan:<slug>
  href?: string;
}): Promise<ModResult> {
  const admin = await guard("announce", true);

  const title = clip(input.title, 120);
  const body = clip(input.body, 600);
  if (title.length < 3) return { error: "اكتب عنوانًا للإعلان (٣ أحرف على الأقل)." };

  const href = input.href?.trim();
  if (href && !/^\/[^\s]*$/.test(href) && !/^https:\/\/[^\s]+$/.test(href)) {
    return { error: "الرابط يجب أن يبدأ بـ / أو https://" };
  }

  let audienceWhere: SQL;
  let audience = input.audience;
  if (audience === "all") {
    audienceWhere = sql`TRUE`;
  } else if (audience === "verified") {
    audienceWhere = sql`u.status = 'verified'`;
  } else if (audience === "unverified") {
    audienceWhere = sql`u.status <> 'verified'`;
  } else if (/^plan:[a-z0-9_-]{1,32}$/.test(audience)) {
    const slug = audience.slice(5);
    audienceWhere = sql`EXISTS (
      SELECT 1 FROM subscriptions s JOIN plans p ON p.id = s.plan_id
      WHERE s.user_id = u.id AND s.status = 'active' AND p.slug = ${slug}
    )`;
  } else {
    audience = "all";
    audienceWhere = sql`TRUE`;
  }

  const created = await db
    .insert(announcements)
    .values({
      title,
      body: body || null,
      audience,
      href: href || null,
      createdBy: admin.id,
    })
    .returning({ id: announcements.id });
  const annId = created[0].id;

  const result = await db.execute<{ id: string }>(sql`
    INSERT INTO notifications (user_id, category, title, body, href, dedupe_key)
    SELECT u.id, 'platform'::notif_category, ${title}::text, ${body || null}::text,
           ${href || null}::text, 'ann:' || ${annId}::text || ':' || u.id::text
    FROM users u
    WHERE ${audienceWhere}
    ON CONFLICT (dedupe_key) DO NOTHING
    RETURNING id
  `);
  const count = result.rows?.length ?? 0;

  await db.update(announcements).set({ recipients: count }).where(eq(announcements.id, annId));

  await writeAudit({
    actorId: admin.id,
    actorLabel: admin.username,
    action: "admin.announcement.send",
    targetType: "announcement",
    targetId: annId,
    meta: { audience, recipients: count },
  });

  revalidatePath("/admin");
  return { ok: true, message: `تم إرسال الإعلان إلى ${count} مستخدم.` };
}
