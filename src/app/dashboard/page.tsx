import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  analyticsCounters,
  analyticsDaily,
  badges,
  messages,
  pages,
  subscriptions,
  plans,
} from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getSiteUrl } from "@/lib/site";
import { BADGES } from "@/lib/constants";
import { Icon } from "@/components/icons";
import { CopyButton } from "@/components/dashboard/misc";
import { ActivationPanel } from "@/components/dashboard/activation";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const pageRows = await db
    .select()
    .from(pages)
    .where(eq(pages.userId, user.id))
    .limit(1);
  const page = pageRows[0];

  const siteUrl = await getSiteUrl();
  const url = page ? `${siteUrl}/@${page.slug}` : "";

  /* ---- aggregated stats (no per-visit rows are ever read) ---- */
  let visits = 0;
  let uniques = 0;
  let newMessages = 0;

  if (page) {
    const v = await db.execute<{ v: string; u: string }>(
      sql`SELECT coalesce(sum(visits),0)::text AS v, coalesce(sum(uniques),0)::text AS u
          FROM analytics_daily WHERE page_id = ${page.id}`
    );
    visits = Number(v.rows?.[0]?.v ?? 0);
    uniques = Number(v.rows?.[0]?.u ?? 0);

    const m = await db.execute<{ n: string }>(
      sql`SELECT count(*)::text AS n FROM messages
          WHERE page_id = ${page.id} AND status = 'new'`
    );
    newMessages = Number(m.rows?.[0]?.n ?? 0);
  }

  const topLinks = page
    ? await db
        .select({
          label: analyticsCounters.label,
          count: sql<number>`coalesce(sum(${analyticsCounters.count}),0)`,
        })
        .from(analyticsCounters)
        .where(eq(analyticsCounters.pageId, page.id))
        .groupBy(analyticsCounters.label)
        .orderBy(desc(sql`coalesce(sum(${analyticsCounters.count}),0)`))
        .limit(5)
    : [];

  const recentMessages = page
    ? await db
        .select({
          id: messages.id,
          body: messages.body,
          senderName: messages.senderName,
          isAnonymous: messages.isAnonymous,
          status: messages.status,
          createdAt: messages.createdAt,
        })
        .from(messages)
        .where(eq(messages.pageId, page.id))
        .orderBy(desc(messages.createdAt))
        .limit(4)
    : [];

  const badgeRows = await db
    .select({ code: badges.code, awardedAt: badges.awardedAt })
    .from(badges)
    .where(eq(badges.userId, user.id))
    .limit(12);

  const subRows = await db
    .select({ name: plans.nameAr, status: subscriptions.status, expiresAt: subscriptions.expiresAt })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.id, subscriptions.planId))
    .where(eq(subscriptions.userId, user.id))
    .limit(1);

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-10">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-accent" />
            <span className="label text-accent">لوحة التحكم</span>
          </div>
          <h1 className="display mt-4 text-[2.2rem] font-bold leading-tight">
            مرحبًا، {user.name.split(" ")[0]}
          </h1>
          <p className="mt-2 text-[15px] leading-8 text-ink-2">
            {page
              ? "هذه نظرة سريعة على صفحتك ورسائلك وإحصائياتك."
              : "لم تنشئ صفحتك بعد. ابدأ من محرر الصفحات."}
          </p>
        </div>
        <Link href="/studio" className="btn btn-primary">
          <Icon name="layers" size={17} />
          فتح محرر الصفحات
        </Link>
      </div>

      <Link
        href="/dashboard/telegram"
        className="mt-7 flex flex-wrap items-center gap-4 border border-rule bg-surface-2 p-5 transition-colors hover:border-accent"
      >
        <span className="flex h-11 w-11 items-center justify-center border border-rule bg-surface text-accent">
          <Icon name="telegram" size={23} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-bold">جرّبت بوت التحكم بتاع FOLIO؟</span>
          <span className="mt-1 block text-[12px] leading-6 text-ink-2">اربط تيليجرام واعرف إزاي تتابع صفحتك وتتحكم فيها من البوت.</span>
        </span>
        <span className="btn btn-ghost">اعرف الطريقة <Icon name="arrow" size={14} /></span>
      </Link>

      {page?.suspendedAt && (
        <div role="alert" className="mt-8 flex items-start gap-3 border border-accent bg-accent/8 p-5">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-accent" />
          <div>
            <p className="text-[13.5px] font-bold text-accent">صفحتك موقوفة من الإدارة</p>
            <p className="mt-1.5 text-[12.5px] leading-7 text-ink-2">
              السبب: {page.suspendedReason ?? "مخالفة شروط الاستخدام"}. تواصل مع الإدارة
              لمراجعة القرار.
            </p>
          </div>
        </div>
      )}

      <hr className="rule-double my-9" />

      {/* stats */}
      <div className="grid grid-cols-1 gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "الزيارات", value: visits, hint: "إجمالي تقديري" },
          { label: "الزوار الفريدون", value: uniques, hint: "تقديري ومجهّل الهوية" },
          { label: "رسائل جديدة", value: newMessages, hint: "بانتظار المراجعة" },
          {
            label: "الحالة",
            value:
              page?.visibility === "published"
                ? "منشورة"
                : page?.visibility === "maintenance"
                  ? "صيانة"
                  : page?.visibility === "private"
                    ? "خاصة"
                    : page?.visibility === "unlisted"
                      ? "غير مدرجة"
                      : "مسودة",
            hint: "حالة الصفحة الحالية",
            text: true,
          },
        ].map((s) => (
          <div key={s.label} className="bg-surface p-6">
            <p className="label text-ink-3">{s.label}</p>
            <p
              className={`mt-3 font-bold ${
                s.text ? "text-[22px]" : "num text-[2.2rem] leading-none"
              }`}
            >
              {s.value}
            </p>
            <p className="mt-2 text-[11.5px] text-ink-3">{s.hint}</p>
          </div>
        ))}
      </div>

      {/* page card + activation */}
      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[7fr_5fr]">
        <div>
          {page ? (
            <div className="border border-rule bg-surface">
              <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
                <Icon name="grid" size={18} className="text-accent" />
                <h2 className="text-[15px] font-bold">صفحتك</h2>
                <span className="label ms-auto text-ink-3">{page.templateSlug}</span>
              </div>
              <div className="p-6">
                <h3 className="text-[20px] font-bold">{page.title}</h3>
                {page.tagline && (
                  <p className="mt-1.5 text-[13.5px] text-ink-2">{page.tagline}</p>
                )}

                <div
                  data-tour="page-link"
                  className="mt-5 flex items-center gap-2 border border-rule bg-surface-2 px-4 py-3"
                >
                  <Icon name="link" size={15} className="text-ink-3" />
                  <span className="num flex-1 truncate text-[13px]" dir="ltr">
                    {url}
                  </span>
                  <CopyButton value={url} label="نسخ" className="!py-1.5 !text-[12px]" />
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href="/studio" className="btn btn-primary">
                    <Icon name="layers" size={16} />
                    تحرير التصميم
                  </Link>
                  <Link
                    href={`/preview/${page.id}`}
                    target="_blank"
                    className="btn btn-ghost"
                  >
                    <Icon name="eye" size={16} />
                    معاينة
                  </Link>
                  <Link href="/dashboard/inbox" className="btn btn-ghost">
                    <Icon name="mail" size={16} />
                    الرسائل ({newMessages})
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-rule bg-surface p-10 text-center">
              <Icon name="layers" size={30} className="mx-auto text-ink-3" />
              <h3 className="mt-5 text-[18px] font-bold">لا توجد صفحة بعد</h3>
              <p className="mx-auto mt-3 max-w-md text-[13.5px] leading-7 text-ink-2">
                أنشئ صفحتك واختر قالبًا، ثم أضف أقسامك. يمكنك الحفظ كمسودة والنشر
                متى ما كنت جاهزًا.
              </p>
              <Link href="/studio" className="btn btn-primary mt-6">
                إنشاء صفحتي الأولى
              </Link>
            </div>
          )}

          {/* recent messages */}
          <div className="mt-8 border border-rule bg-surface">
            <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
              <Icon name="mail" size={18} className="text-accent" />
              <h2 className="text-[15px] font-bold">أحدث الرسائل</h2>
              <Link
                href="/dashboard/inbox"
                className="label ms-auto text-accent"
              >
                عرض الكل
              </Link>
            </div>
            {recentMessages.length === 0 ? (
              <p className="p-6 text-[13px] text-ink-3">
                لا توجد رسائل بعد. ستظهر هنا رسائل الزوّار بعد نشر صفحتك.
              </p>
            ) : (
              <ul className="divide-y divide-rule">
                {recentMessages.map((m) => (
                  <li key={m.id} className="flex items-start gap-4 px-6 py-4">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
                    <div className="min-w-0">
                      <p className="text-[12px] text-ink-3">
                        {m.isAnonymous ? "رسالة مجهولة" : m.senderName ?? "زائر"} ·{" "}
                        {new Date(m.createdAt).toLocaleDateString("ar-EG")}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[13.5px] leading-7">
                        {m.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div>
          <ActivationPanel status={user.status} initialNote={user.statusNote} />

          {/* plan */}
          <div className="mt-8 border border-rule bg-surface p-6">
            <p className="label text-ink-3">الباقة الحالية</p>
            <h3 className="mt-2 text-[19px] font-bold">
              {subRows[0]?.name ?? "المجانية"}
            </h3>
            <p className="mt-2 text-[12.5px] leading-7 text-ink-2">
              {subRows[0]?.expiresAt
                ? `تتجدد / تنتهي في ${new Date(subRows[0].expiresAt).toLocaleDateString("ar-EG")}`
                : "باقة أساسية بدون اشتراك مدفوع."}
            </p>
            <Link href="/dashboard/billing" className="btn btn-ghost mt-5 w-full">
              إدارة الاشتراك
            </Link>
          </div>

          {/* badges */}
          <div className="mt-8 border border-rule bg-surface p-6">
            <p className="label text-ink-3">الشارات</p>
            {badgeRows.length === 0 ? (
              <p className="mt-3 text-[12.5px] leading-7 text-ink-2">
                لا توجد شارات بعد. أول شارة تُمنح عند نشر صفحتك الأولى.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {badgeRows.map((b) => (
                  <li key={b.code} className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center border border-brass text-brass">
                      <Icon name="award" size={17} />
                    </span>
                    <div>
                      <p className="text-[13px] font-bold">
                        {BADGES[b.code]?.title ?? b.code}
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-6 text-ink-3">
                        {BADGES[b.code]?.note}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 text-[11px] leading-6 text-ink-3">
              الشارات لتوثيق إنجازاتك الشخصية فقط، وليست ترتيبًا اجتماعيًا أو
              منافسة.
            </p>
          </div>

          {/* top links */}
          {topLinks.length > 0 && (
            <div className="mt-8 border border-rule bg-surface p-6">
              <p className="label text-ink-3">أكثر الروابط ضغطًا</p>
              <ul className="mt-4 space-y-3">
                {topLinks.map((l, i) => (
                  <li key={l.label} className="flex items-center gap-3">
                    <span className="num text-[11px] text-ink-3">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="flex-1 truncate text-[12.5px]">{l.label}</span>
                    <span className="num text-[12px] text-accent">{l.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
