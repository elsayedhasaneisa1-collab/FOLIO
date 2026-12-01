import { desc, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  adminSettings,
  announcements,
  auditLogs,
  avatarLibrary,
  badges,
  blockedSenders,
  coupons,
  messages,
  pages,
  payments,
  plans,
  reports,
  templateSubmissions,
  templates,
  users,
  verificationRequests,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import {
  getActivationContact,
  getMaintenance,
  getVodafoneSettings,
} from "@/lib/ops";
import { AdminPanel } from "@/components/dashboard/admin-panel";
import { BUILTIN_AVATARS } from "@/lib/avatars";

export const dynamic = "force-dynamic";

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export default async function AdminPage() {
  const me = await getSessionUser();
  if (!me) redirect("/login");
  if (me.role !== "admin" && me.role !== "moderator") redirect("/dashboard");
  const isAdmin = me.role === "admin";

  /* ---------- shared by admin + moderator ---------- */
  const userRows = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      role: users.role,
      status: users.status,
      statusNote: users.statusNote,
      governorate: users.governorate,
      phoneCountry: users.phoneCountry,
      phone: users.phone,
      loginAttempts: users.loginAttempts,
      lockedUntil: users.lockedUntil,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(500);

  const msgCountSq = sql<number>`(SELECT count(*)::int FROM messages m WHERE m.page_id = ${pages.id} AND m.status <> 'deleted')`;
  const pageRows = await db
    .select({
      id: pages.id,
      slug: pages.slug,
      title: pages.title,
      templateSlug: pages.templateSlug,
      visibility: pages.visibility,
      suspendedAt: pages.suspendedAt,
      suspendedReason: pages.suspendedReason,
      updatedAt: pages.updatedAt,
      ownerName: users.name,
      ownerUsername: users.username,
      messageCount: msgCountSq,
    })
    .from(pages)
    .innerJoin(users, eq(users.id, pages.userId))
    .orderBy(desc(pages.updatedAt))
    .limit(400);

  const reportRows = await db
    .select({
      id: reports.id,
      pageId: reports.pageId,
      reason: reports.reason,
      details: reports.details,
      status: reports.status,
      decisionNote: reports.decisionNote,
      createdAt: reports.createdAt,
      slug: pages.slug,
      suspendedAt: pages.suspendedAt,
      ownerName: users.name,
    })
    .from(reports)
    .innerJoin(pages, eq(pages.id, reports.pageId))
    .innerJoin(users, eq(users.id, pages.userId))
    .orderBy(sql`(${reports.status} = 'open') DESC`, desc(reports.createdAt))
    .limit(120);

  const messageRows = await db
    .select({
      id: messages.id,
      body: messages.body,
      senderName: messages.senderName,
      isAnonymous: messages.isAnonymous,
      status: messages.status,
      hasFingerprint: sql<boolean>`${messages.ipHash} IS NOT NULL`,
      createdAt: messages.createdAt,
      slug: pages.slug,
    })
    .from(messages)
    .innerJoin(pages, eq(pages.id, messages.pageId))
    .where(sql`${messages.status} <> 'deleted'`)
    .orderBy(sql`(${messages.status} = 'reported') DESC`, desc(messages.createdAt))
    .limit(100);

  const blockedRows = await db
    .select()
    .from(blockedSenders)
    .orderBy(desc(blockedSenders.createdAt))
    .limit(100);

  const badgeRows = isAdmin
    ? await db.select({ userId: badges.userId, code: badges.code, awardedAt: badges.awardedAt, userName: users.name, username: users.username })
        .from(badges).innerJoin(users, eq(users.id, badges.userId)).orderBy(desc(badges.awardedAt)).limit(300)
    : [];

  /* ---------- stats ---------- */
  const [u, p, m, a, signups, govs, pub, ver, openReports, pendPay, pendVer, rev, revMonths] =
    await Promise.all([
      db.execute<{ n: string }>(sql`SELECT count(*)::text AS n FROM users`),
      db.execute<{ n: string }>(sql`SELECT count(*)::text AS n FROM pages`),
      db.execute<{ n: string }>(sql`SELECT count(*)::text AS n FROM messages`),
      db.execute<{ n: string }>(
        sql`SELECT coalesce(sum(bytes),0)::text AS n FROM assets WHERE deleted_at IS NULL`
      ),
      db.execute<{ d: string; n: string }>(sql`
        SELECT to_char(g.d, 'YYYY-MM-DD') AS d, count(u.id)::text AS n
        FROM generate_series(current_date - 29, current_date, interval '1 day') AS g(d)
        LEFT JOIN users u ON u.created_at::date = g.d::date
        GROUP BY g.d ORDER BY g.d`),
      db.execute<{ g: string; n: string }>(sql`
        SELECT coalesce(governorate, 'غير محدد') AS g, count(*)::text AS n
        FROM users GROUP BY 1 ORDER BY count(*) DESC LIMIT 8`),
      db.execute<{ n: string }>(
        sql`SELECT count(*)::text AS n FROM pages WHERE visibility = 'published'`
      ),
      db.execute<{ n: string }>(
        sql`SELECT count(*)::text AS n FROM users WHERE status = 'verified'`
      ),
      db.execute<{ n: string }>(
        sql`SELECT count(*)::text AS n FROM reports WHERE status = 'open'`
      ),
      db.execute<{ n: string }>(
        sql`SELECT count(*)::text AS n FROM payments WHERE status = 'pending'`
      ),
      db.execute<{ n: string }>(
        sql`SELECT count(*)::text AS n FROM verification_requests WHERE status = 'pending'`
      ),
      db.execute<{ month: string; total: string }>(sql`
        SELECT 'month' AS month, coalesce(sum(amount),0)::text AS total
        FROM payments
        WHERE status = 'paid' AND date_trunc('month', coalesce(decided_at, created_at)) = date_trunc('month', now())
        UNION ALL
        SELECT 'all', coalesce(sum(amount),0)::text FROM payments WHERE status = 'paid'`),
      db.execute<{ m: string; total: string }>(sql`
        SELECT to_char(g.m, 'YYYY-MM') AS m, coalesce(sum(p.amount),0)::text AS total
        FROM generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') AS g(m)
        LEFT JOIN payments p ON p.status = 'paid'
          AND date_trunc('month', coalesce(p.decided_at, p.created_at)) = g.m
        GROUP BY g.m ORDER BY g.m`),
    ]);

  const num = (r: { rows?: { n: string }[] }) => Number(r.rows?.[0]?.n ?? 0);

  const stats = {
    users: num(u),
    pages: num(p),
    messages: num(m),
    storageBytes: num(a),
    publishedPages: num(pub),
    verifiedUsers: num(ver),
    openReports: num(openReports),
    pendingPayments: isAdmin ? num(pendPay) : 0,
    pendingVerifications: num(pendVer),
    revenueMonth: isAdmin ? Number(rev.rows?.find((r) => r.month === "month")?.total ?? 0) : 0,
    revenueAll: isAdmin ? Number(rev.rows?.find((r) => r.month === "all")?.total ?? 0) : 0,
    signups: (signups.rows ?? []).map((r) => ({ d: r.d, n: Number(r.n) })),
    governorates: (govs.rows ?? []).map((r) => ({ g: r.g, n: Number(r.n) })),
    revenueMonths: isAdmin
      ? (revMonths.rows ?? []).map((r) => ({ m: r.m, total: Number(r.total) }))
      : [],
  };

  const requestRows = await db
    .select({
      id: verificationRequests.id,
      code: verificationRequests.code,
      method: verificationRequests.method,
      status: verificationRequests.status,
      message: verificationRequests.message,
      createdAt: verificationRequests.createdAt,
      decidedAt: verificationRequests.decidedAt,
      userName: users.name,
      userUsername: users.username,
    })
    .from(verificationRequests)
    .innerJoin(users, eq(users.id, verificationRequests.userId))
    .orderBy(desc(verificationRequests.createdAt))
    .limit(80);

  /* ---------- admin only ---------- */
  const planRows = isAdmin
    ? await db.select().from(plans).orderBy(plans.sortOrder).limit(30)
    : [];

  const paymentRows = isAdmin
    ? await db
        .select({
          id: payments.id,
          amount: payments.amount,
          currency: payments.currency,
          priceSnapshot: payments.priceSnapshot,
          period: payments.period,
          status: payments.status,
          method: payments.method,
          couponCode: payments.couponCode,
          senderPhone: payments.senderPhone,
          reference: payments.providerRef,
          proofSubmittedAt: payments.proofSubmittedAt,
          note: payments.note,
          createdAt: payments.createdAt,
          userName: users.name,
          userUsername: users.username,
          userPhoneCountry: users.phoneCountry,
          userPhone: users.phone,
          planName: plans.nameAr,
        })
        .from(payments)
        .innerJoin(users, eq(users.id, payments.userId))
        .leftJoin(plans, eq(plans.id, payments.planId))
        .orderBy(sql`(${payments.status} = 'pending') DESC`, desc(payments.createdAt))
        .limit(100)
    : [];

  const couponRows = isAdmin
    ? await db.select().from(coupons).orderBy(desc(coupons.createdAt)).limit(40)
    : [];

  const submissionRows = isAdmin
    ? await db
        .select({
          id: templateSubmissions.id,
          name: templateSubmissions.name,
          category: templateSubmissions.category,
          note: templateSubmissions.note,
          status: templateSubmissions.status,
          createdAt: templateSubmissions.createdAt,
          userName: users.name,
        })
        .from(templateSubmissions)
        .innerJoin(users, eq(users.id, templateSubmissions.userId))
        .orderBy(desc(templateSubmissions.createdAt))
        .limit(40)
    : [];

  const templateRows = isAdmin
    ? await db
        .select({
          id: templates.id,
          slug: templates.slug,
          nameAr: templates.nameAr,
          category: templates.category,
          status: templates.status,
        })
        .from(templates)
        .limit(40)
    : [];

  const avatarRows = isAdmin
    ? await db.select().from(avatarLibrary).orderBy(avatarLibrary.sortOrder).limit(60)
    : [];

  const settingsRows = isAdmin
    ? await db
        .select({ key: adminSettings.key, value: adminSettings.value })
        .from(adminSettings)
        .limit(30)
    : [];

  const auditRows = isAdmin
    ? await db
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
        .limit(100)
    : [];

  const announcementRows = isAdmin
    ? await db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(20)
    : [];

  const [vodafone, activation, maintenance] = isAdmin
    ? await Promise.all([getVodafoneSettings(), getActivationContact(), getMaintenance()])
    : [null, null, null];

  const telegramAlertsReady = Boolean(
    process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_ADMIN_CHAT_ID
  );

  // Expose presence only; never pass environment variable values to the client.
  const envStatus = {
    DATABASE_URL: Boolean(process.env.DATABASE_URL?.trim()),
    SESSION_SECRET: Boolean(process.env.SESSION_SECRET?.trim()),
    NEXT_PUBLIC_SITE_URL: Boolean(process.env.NEXT_PUBLIC_SITE_URL?.trim()),
    SUPABASE_URL: Boolean(process.env.SUPABASE_URL?.trim()),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
    SUPABASE_STORAGE_BUCKET: Boolean(process.env.SUPABASE_STORAGE_BUCKET?.trim()),
    DB_POOL_MAX: Boolean(process.env.DB_POOL_MAX?.trim()),
    TELEGRAM_BOT_TOKEN: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    TELEGRAM_BOT_USERNAME: Boolean(process.env.TELEGRAM_BOT_USERNAME?.trim()),
    TELEGRAM_WEBHOOK_SECRET: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
    TELEGRAM_ADMIN_CHAT_ID: Boolean(process.env.TELEGRAM_ADMIN_CHAT_ID?.trim()),
  };

  return (
    <AdminPanel
      role={me.role as "admin" | "moderator"}
      stats={stats}
      users={userRows.map((x) => ({
        ...x,
        // Moderators never see phone numbers.
        phone: isAdmin ? x.phone : null,
        phoneCountry: isAdmin ? x.phoneCountry : null,
        lockedUntil: iso(x.lockedUntil),
        createdAt: x.createdAt.toISOString(),
      }))}
      pagesList={pageRows.map((x) => ({
        ...x,
        suspendedAt: iso(x.suspendedAt),
        updatedAt: x.updatedAt.toISOString(),
        messageCount: Number(x.messageCount ?? 0),
      }))}
      reports={reportRows.map((x) => ({
        ...x,
        suspendedAt: iso(x.suspendedAt),
        createdAt: x.createdAt.toISOString(),
      }))}
      messagesList={messageRows.map((x) => ({
        ...x,
        hasFingerprint: Boolean(x.hasFingerprint),
        createdAt: x.createdAt.toISOString(),
      }))}
      achievements={badgeRows.map((x) => ({ ...x, awardedAt: x.awardedAt.toISOString() }))}
      blocked={blockedRows.map((x) => ({
        ipHash: x.ipHash,
        reason: x.reason,
        expiresAt: iso(x.expiresAt),
        createdAt: x.createdAt.toISOString(),
      }))}
      requests={(isAdmin ? requestRows : []).map((x) => ({
        ...x,
        createdAt: x.createdAt.toISOString(),
        decidedAt: x.decidedAt ? x.decidedAt.toISOString() : null,
      }))}
      plans={planRows.map((x) => ({
        ...x,
        limits: (x.limits ?? {}) as Record<string, number>,
        features: (x.features ?? {}) as Record<string, boolean>,
      }))}
      payments={paymentRows.map((x) => ({
        ...x,
        proofSubmittedAt: iso(x.proofSubmittedAt),
        createdAt: x.createdAt.toISOString(),
      }))}
      coupons={couponRows.map((x) => ({
        ...x,
        expiresAt: iso(x.expiresAt),
        createdAt: x.createdAt.toISOString(),
      }))}
      submissions={submissionRows.map((x) => ({
        ...x,
        createdAt: x.createdAt.toISOString(),
      }))}
      templates={templateRows}
      avatars={[
        ...BUILTIN_AVATARS.map((x) => ({
          id: x.id,
          label: x.label,
          group: x.group,
          url: x.url,
          active: true,
          source: "builtin" as const,
        })),
        ...avatarRows.map((x) => ({
          id: x.id,
          label: x.label,
          group: x.group,
          url: x.url,
          active: x.active,
          source: "custom" as const,
        })),
      ]}
      settings={settingsRows.map((x) => ({
        key: x.key,
        value: x.value as Record<string, unknown>,
      }))}
      audit={auditRows.map((x) => ({
        ...x,
        createdAt: x.createdAt.toISOString(),
        meta: x.meta as Record<string, unknown>,
      }))}
      announcements={announcementRows.map((x) => ({
        id: x.id,
        title: x.title,
        audience: x.audience,
        recipients: x.recipients,
        createdAt: x.createdAt.toISOString(),
      }))}
      vodafone={vodafone}
      activation={activation}
      maintenance={maintenance}
      telegramAlertsReady={telegramAlertsReady}
      envStatus={envStatus}
    />
  );
}
