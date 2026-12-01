"use client";

import { useState, useTransition } from "react";
import {
  addAvatarAction,
  decideTemplateAction,
  decideVerificationAction,
  saveCouponAction,
  savePlanAction,
  saveSettingsAction,
  setAchievementAction,
  toggleAvatarAction,
} from "@/lib/actions/admin";
import { Icon } from "@/components/icons";
import { unblockSenderAction } from "@/lib/actions/moderation";
import {
  AnnouncementsTab,
  MessagesTab,
  NewPlanForm,
  PagesTab,
  PaymentContactSettings,
  PaymentsTab,
  ReportsTab,
  StatsOverview,
  UsersTab,
  type AdminAnnouncement,
  type AdminMessage,
  type AdminPage,
  type AdminPayment,
  type AdminReport,
  type AdminStats,
  type AdminUser,
  type BlockedSender,
  type Run,
} from "./admin-extra";

type Tab =
  | "overview"
  | "users"
  | "pages"
  | "reports"
  | "messages"
  | "verification"
  | "plans"
  | "templates"
  | "avatars"
  | "coupons"
  | "announcements"
  | "blocked"
  | "achievements"
  | "ads"
  | "settings"
  | "audit";

export function AdminPanel(props: {
  role: "admin" | "moderator";
  stats: AdminStats;
  users: AdminUser[];
  pagesList: AdminPage[];
  reports: AdminReport[];
  messagesList: AdminMessage[];
  blocked: BlockedSender[];
  achievements: { userId: string; code: string; awardedAt: string; userName: string; username: string }[];
  announcements: AdminAnnouncement[];
  vodafone: { enabled: boolean; number: string; holderName: string; whatsapp: string; instructions: string } | null;
  activation: { contact: string; channel: string; message: string; enabled: boolean } | null;
  maintenance: { enabled: boolean; message: string } | null;
  telegramAlertsReady: boolean;
  envStatus: Record<string, boolean>;
  requests: {
    id: string;
    code: string;
    method: string;
    status: string;
    message: string | null;
    createdAt: string;
    decidedAt: string | null;
    userName: string;
    userUsername: string;
  }[];
  plans: {
    id: string;
    slug: string;
    name: string;
    nameAr: string;
    description: string | null;
    priceMonthly: number;
    priceYearly: number;
    currency: string;
    limits: Record<string, number>;
    features: Record<string, boolean>;
    status: string;
    sortOrder: number;
  }[];
  payments: AdminPayment[];
  coupons: {
    id: string;
    code: string;
    percentOff: number | null;
    amountOff: number | null;
    maxUses: number | null;
    usedCount: number;
    expiresAt: string | null;
    active: boolean;
  }[];
  submissions: {
    id: string;
    name: string;
    category: string | null;
    note: string | null;
    status: string;
    createdAt: string;
    userName: string;
  }[];
  templates: {
    id: string;
    slug: string;
    nameAr: string;
    category: string;
    status: string;
  }[];
  avatars: { id: string; label: string; group: string; url: string; active: boolean; source: "builtin" | "custom" }[];
  settings: { key: string; value: Record<string, unknown> }[];
  audit: {
    id: string;
    actorLabel: string | null;
    action: string;
    targetType: string | null;
    targetId: string | null;
    meta: Record<string, unknown>;
    createdAt: string;
  }[];
}) {
  const isAdmin = props.role === "admin";
  const [tab, setTabState] = useState<Tab>("overview");
  const [busy, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);
  const [vFilter, setVFilter] = useState<"all" | "bot" | "manual">("all");

  const setTab = (t: Tab) => {
    setTabState(t);
    setToast(null);
  };

  const run: Run = (fn, onDone) =>
    startTransition(async () => {
      try {
        const res = await fn();
        setToast(res.error ?? res.message ?? "تم.");
        onDone?.(res);
      } catch (err) {
        const m = String((err as Error)?.message ?? err);
        setToast(
          m.includes("RATE_LIMITED")
            ? "عمليات كثيرة. انتظر قليلًا ثم حاول مجددًا."
            : m.includes("FORBIDDEN")
              ? "ليست لديك صلاحية لهذا الإجراء."
              : "حدث خطأ غير متوقع."
        );
      }
    });

  const pendingVerifications = props.requests.filter((r) => r.status === "pending").length;
  const isBotActivated = (r: { method: string; status: string }) =>
    r.method === "telegram" && r.status === "approved";
  const botActivatedCount = props.requests.filter(isBotActivated).length;
  const visibleRequests = props.requests.filter((r) =>
    vFilter === "bot" ? isBotActivated(r) : vFilter === "manual" ? r.method === "manual" : true
  );
  const pendingPayments = props.payments.filter((p) => p.status === "pending").length;
  const openReports = props.reports.filter((r) => r.status === "open").length;

  const tabs: [Tab, string, number?][] = isAdmin
    ? [
        ["overview", "نظرة عامة"],
        ["users", "المستخدمون"],
        ["pages", "الصفحات"],
        ["reports", "البلاغات", openReports],
        ["messages", "الرسائل"],
        ["verification", "طلبات التفعيل", pendingVerifications],
        ["plans", "الباقات والمدفوعات", pendingPayments],
        ["templates", "القوالب"],
        ["avatars", "مكتبة الصور"],
        ["coupons", "الكوبونات"],
        ["announcements", "إعلانات المنصة"],
        ["ads", "إدارة الإعلانات"],
        ["blocked", "المحظورون"],
        ["achievements", "الإنجازات والنقاط"],
        ["settings", "الإعدادات"],
        ["audit", "سجل التدقيق"],
      ]
    : [
        ["overview", "نظرة عامة"],
        ["users", "المستخدمون"],
        ["pages", "الصفحات"],
        ["reports", "البلاغات", openReports],
        ["messages", "الرسائل"],
      ];

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-accent" />
        <span className="label text-accent">الإدارة</span>
      </div>
      <h1 className="display mt-4 text-[2.2rem] font-bold leading-tight">
        {isAdmin ? "لوحة إدارة المنصة" : "لوحة الإشراف"}
      </h1>
      <p className="mt-3 max-w-2xl text-[14px] leading-8 text-ink-2">
        كل عملية حساسة تُتحقق منها على الخادم من دور المستخدم في قاعدة البيانات،
        وتُسجَّل في سجل التدقيق.
      </p>

      <hr className="rule-double my-8" />

      {toast && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-4 border border-rule bg-surface-2 px-5 py-3 text-[13px]"
        >
          <span>{toast}</span>
          <button onClick={() => setToast(null)} aria-label="إغلاق">
            <Icon name="x" size={15} />
          </button>
        </div>
      )}

      <div
        className="no-bar -mx-6 flex gap-1 overflow-x-auto border-b border-rule px-6 sm:mx-0 sm:px-0"
        role="tablist"
      >
        {tabs.map(([k, l, count]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap px-4 py-3 text-[13px] font-semibold transition-colors ${
              tab === k ? "border-b-2 border-accent text-ink" : "text-ink-3 hover:text-ink"
            }`}
          >
            {l}
            {count ? (
              <span className="num min-w-[18px] bg-accent px-1.5 text-center text-[10.5px] leading-[18px] text-accent-ink">
                {count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* ------------------------- overview ------------------------ */}
      {tab === "overview" && (
        <StatsOverview stats={props.stats} isAdmin={isAdmin} goTo={(t) => setTab(t as Tab)} />
      )}

      {/* -------------------------- users -------------------------- */}
      {tab === "users" && (
        <UsersTab users={props.users} role={props.role} run={run} busy={busy} />
      )}

      {/* -------------------------- pages -------------------------- */}
      {tab === "pages" && <PagesTab pagesList={props.pagesList} run={run} busy={busy} />}

      {/* ------------------------- reports ------------------------- */}
      {tab === "reports" && <ReportsTab reports={props.reports} run={run} busy={busy} />}

      {/* ------------------------- messages ------------------------ */}
      {tab === "messages" && (
        <MessagesTab messages={props.messagesList} blocked={props.blocked} run={run} busy={busy} />
      )}

      {tab === "blocked" && isAdmin && (
        <section className="mt-8 border border-rule bg-surface">
          <div className="border-b border-rule px-5 py-4"><h2 className="font-bold">الحسابات والمرسلون المحظورون</h2><p className="mt-1 text-xs text-ink-3">تقدر تراجع سبب الحظر ومدته وترفعه وقت ما تحتاج.</p></div>
          {props.blocked.length === 0 ? <p className="p-5 text-sm text-ink-3">مفيش أي حظر حاليًا.</p> : props.blocked.map((b) => <div key={b.ipHash} className="flex flex-wrap items-center gap-3 border-b border-rule p-4 text-sm"><span dir="ltr" className="num">{b.ipHash.slice(0, 10)}…</span><span className="min-w-32 flex-1">{b.reason || "بدون سبب محدد"}</span><span className="text-ink-3">{b.expiresAt ? `ينتهي ${new Date(b.expiresAt).toLocaleDateString("ar-EG")}` : "حظر دائم"}</span><button className="link-ink" disabled={busy} onClick={() => run(() => unblockSenderAction(b.ipHash))}>رفع الحظر</button></div>)}
        </section>
      )}
      {tab === "achievements" && isAdmin && (
        <section className="mt-8 space-y-4"><div className="border border-rule bg-surface p-5"><h2 className="font-bold">إنجازات المستخدمين ونقاطهم</h2><p className="mt-1 text-xs leading-6 text-ink-3">كل إنجاز له نقاط ثابتة. أضف الإنجاز للمستخدم أو اسحبه منه.</p></div>
          {props.users.map((u) => { const earned = props.achievements.filter((a) => a.userId === u.id); const points = earned.reduce((n,a) => n + (ACHIEVEMENT_POINTS[a.code] ?? 0), 0); return <div key={u.id} className="border border-rule bg-surface p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><b>{u.name}</b><span className="ms-2 text-xs text-ink-3" dir="ltr">@{u.username}</span></div><b className="num text-accent">{points} نقطة</b></div><div className="mt-3 flex flex-wrap gap-2">{Object.entries(ACHIEVEMENT_POINTS).map(([code, pts]) => { const has = earned.some((a) => a.code === code); return <button key={code} disabled={busy} onClick={() => run(() => setAchievementAction({ userId: u.id, code, award: !has }))} className={`border px-3 py-2 text-xs ${has ? "border-accent bg-accent/10" : "border-rule"}`}>{ACHIEVEMENT_LABELS[code]} · {pts} نقطة {has ? "✓" : "+"}</button>; })}</div></div>; })}
        </section>
      )}
      {tab === "ads" && isAdmin && <PlatformAdsTab settings={props.settings.find((x) => x.key === "platform_ads")?.value ?? { ads: [] }} indexingEnabled={(props.settings.find((x) => x.key === "search_indexing")?.value?.enabled as boolean | undefined) !== false} run={run} busy={busy} />}

      {/* ---------------------- announcements ---------------------- */}
      {tab === "announcements" && isAdmin && (
        <AnnouncementsTab
          announcements={props.announcements}
          planOptions={props.plans.map((p) => ({ slug: p.slug, nameAr: p.nameAr }))}
          run={run}
          busy={busy}
        />
      )}

      {/* ----------------------- verification ---------------------- */}
      {tab === "verification" && isAdmin && (
        <div className="mt-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", `الكل (${props.requests.length})`],
                ["bot", `مفعّلة عبر البوت (${botActivatedCount})`],
                ["manual", "مراجعة يدوية"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setVFilter(k)}
                className={`border px-3 py-1.5 text-[12px] font-semibold ${
                  vFilter === k ? "border-accent bg-accent text-accent-ink" : "border-rule text-ink-2"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {visibleRequests.length === 0 ? (
            <Empty text="لا توجد طلبات تفعيل." />
          ) : (
            visibleRequests.map((r) => (
              <div key={r.id} className="border border-rule bg-surface p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="num text-[13px] font-bold" dir="ltr">
                    {r.code}
                  </span>
                  <span className="text-[12px] text-ink-3">
                    {r.userName} · @{r.userUsername}
                  </span>
                  <span className="text-[11.5px] text-ink-3">
                    {r.method === "telegram" ? "تيليجرام" : "مراجعة يدوية"}
                  </span>
                  <span className="text-[11.5px] text-ink-3">
                    {new Date(r.createdAt).toLocaleString("ar-EG")}
                  </span>
                  {isBotActivated(r) && r.decidedAt && (
                    <span className="text-[11.5px] font-semibold text-accent">
                      فُعّل عبر البوت: {new Date(r.decidedAt).toLocaleString("ar-EG")}
                    </span>
                  )}
                  <span
                    className="ms-auto border px-2.5 py-1 text-[11px] font-semibold"
                    style={{ borderColor: "var(--line)" }}
                  >
                    {r.status === "approved"
                      ? "مقبول"
                      : r.status === "rejected"
                        ? "مرفوض"
                        : r.status === "expired"
                          ? "منتهي"
                          : "قيد المراجعة"}
                  </span>
                </div>
                {r.message && (
                  <p className="mt-3 text-[12px] leading-7 text-ink-2">{r.message}</p>
                )}
                {r.status === "pending" && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      className="btn btn-primary !py-2 text-[12px]"
                      disabled={busy}
                      onClick={() =>
                        run(() =>
                          decideVerificationAction({
                            requestId: r.id,
                            decision: "approved",
                          })
                        )
                      }
                    >
                      <Icon name="check" size={14} />
                      قبول وتفعيل الحساب
                    </button>
                    <button
                      className="btn btn-ghost !py-2 text-[12px] text-accent"
                      disabled={busy}
                      onClick={() => {
                        const note = prompt("سبب الرفض (اختياري):") ?? "";
                        run(() =>
                          decideVerificationAction({
                            requestId: r.id,
                            decision: "rejected",
                            note,
                          })
                        );
                      }}
                    >
                      رفض الطلب
                    </button>
                  </div>
                )}
                <p className="mt-3 text-[10.5px] leading-6 text-ink-3">
                  رقم الطلب وحده ليس دليل ملكية؛ يجب التحقق من صاحب الحساب قبل
                  الاعتماد. يُسجَّل القرار ومن نفّذه ووقته.
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* --------------------------- plans ------------------------- */}
      {tab === "plans" && isAdmin && (
        <div className="mt-8 space-y-8">
          <PaymentsTab payments={props.payments} run={run} busy={busy} />

          <NewPlanForm run={run} busy={busy} />

          <div className="grid grid-cols-1 gap-px bg-rule sm:grid-cols-2 lg:grid-cols-3">
            {props.plans.map((p) => (
              <div key={p.id} className="bg-surface p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="label text-ink-3">{p.name}</p>
                    <h3 className="mt-1.5 text-[17px] font-bold">{p.nameAr}</h3>
                  </div>
                  <span
                    className="border px-2 py-1 text-[10.5px]"
                    style={{ borderColor: "var(--line)" }}
                  >
                    {p.status === "active" ? "نشطة" : "مؤرشفة"}
                  </span>
                </div>
                <button
                  type="button"
                  className="link-ink mt-2 text-[11.5px]"
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      savePlanAction({
                        id: p.id,
                        slug: p.slug,
                        name: p.name,
                        nameAr: p.nameAr,
                        description: p.description ?? "",
                        priceMonthly: p.priceMonthly,
                        priceYearly: p.priceYearly,
                        limits: p.limits,
                        features: p.features,
                        status: p.status === "active" ? "archived" : "active",
                        sortOrder: p.sortOrder,
                      })
                    )
                  }
                >
                  {p.status === "active" ? "أرشفة الباقة" : "إعادة التفعيل"}
                </button>
                <label className="mt-4 flex items-center gap-2 border border-rule p-3 text-[11.5px]">
                  <input type="checkbox" checked={p.features.searchIndexing === true} disabled={busy} onChange={(e) => run(() => savePlanAction({ id: p.id, slug: p.slug, name: p.name, nameAr: p.nameAr, description: p.description ?? "", priceMonthly: p.priceMonthly, priceYearly: p.priceYearly, limits: p.limits, features: { ...p.features, searchIndexing: e.target.checked }, status: p.status as "active" | "archived", sortOrder: p.sortOrder }))} />
                  السماح لصفحات الباقة بالظهور في بحث جوجل
                </label>
                <div className="mt-4 space-y-2">
                  <label className="flex items-center gap-2 text-[11.5px]">
                    <span className="w-20 text-ink-3">شهري</span>
                    <input
                      type="number"
                      defaultValue={p.priceMonthly}
                      className="field !py-1.5 text-[12px]"
                      onBlur={(e) =>
                        run(() =>
                          savePlanAction({
                            id: p.id,
                            slug: p.slug,
                            name: p.name,
                            nameAr: p.nameAr,
                            description: p.description ?? "",
                            priceMonthly: Number(e.target.value),
                            priceYearly: p.priceYearly,
                            limits: p.limits,
                            features: p.features,
                            status: p.status as never,
                            sortOrder: p.sortOrder,
                          })
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11.5px]">
                    <span className="w-20 text-ink-3">سنوي</span>
                    <input
                      type="number"
                      defaultValue={p.priceYearly}
                      className="field !py-1.5 text-[12px]"
                      onBlur={(e) =>
                        run(() =>
                          savePlanAction({
                            id: p.id,
                            slug: p.slug,
                            name: p.name,
                            nameAr: p.nameAr,
                            description: p.description ?? "",
                            priceMonthly: p.priceMonthly,
                            priceYearly: Number(e.target.value),
                            limits: p.limits,
                            features: p.features,
                            status: p.status as never,
                            sortOrder: p.sortOrder,
                          })
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11.5px]">
                    <span className="w-20 text-ink-3">صفحات</span>
                    <input
                      type="number"
                      defaultValue={p.limits.pages ?? 1}
                      className="field !py-1.5 text-[12px]"
                      onBlur={(e) =>
                        run(() =>
                          savePlanAction({
                            id: p.id,
                            slug: p.slug,
                            name: p.name,
                            nameAr: p.nameAr,
                            description: p.description ?? "",
                            priceMonthly: p.priceMonthly,
                            priceYearly: p.priceYearly,
                            limits: { ...p.limits, pages: Number(e.target.value) },
                            features: p.features,
                            status: p.status as never,
                            sortOrder: p.sortOrder,
                          })
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11.5px]">
                    <span className="w-20 text-ink-3">تخزين م.ب</span>
                    <input
                      type="number"
                      defaultValue={p.limits.storageMb ?? 200}
                      className="field !py-1.5 text-[12px]"
                      onBlur={(e) =>
                        run(() =>
                          savePlanAction({
                            id: p.id,
                            slug: p.slug,
                            name: p.name,
                            nameAr: p.nameAr,
                            description: p.description ?? "",
                            priceMonthly: p.priceMonthly,
                            priceYearly: p.priceYearly,
                            limits: { ...p.limits, storageMb: Number(e.target.value) },
                            features: p.features,
                            status: p.status as never,
                            sortOrder: p.sortOrder,
                          })
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center gap-2 text-[11.5px]">
                    <span className="w-20 text-ink-3">رسائل/شهر</span>
                    <input
                      type="number"
                      defaultValue={p.limits.messagesPerMonth ?? 50}
                      className="field !py-1.5 text-[12px]"
                      onBlur={(e) =>
                        run(() =>
                          savePlanAction({
                            id: p.id,
                            slug: p.slug,
                            name: p.name,
                            nameAr: p.nameAr,
                            description: p.description ?? "",
                            priceMonthly: p.priceMonthly,
                            priceYearly: p.priceYearly,
                            limits: {
                              ...p.limits,
                              messagesPerMonth: Number(e.target.value),
                            },
                            features: p.features,
                            status: p.status as never,
                            sortOrder: p.sortOrder,
                          })
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* ------------------------- templates ----------------------- */}
      {tab === "templates" && isAdmin && (
        <div className="mt-8 space-y-8">
          <div>
            <h3 className="text-[14px] font-bold">طلبات القوالب</h3>
            <p className="mt-2 text-[12px] leading-7 text-ink-2">
              القوالب المرسلة من المصممين لا تُنشر إلا بعد المراجعة والموافقة.
            </p>
          </div>
          {props.submissions.length === 0 ? (
            <Empty text="لا توجد طلبات قوالب." />
          ) : (
            <div className="space-y-3">
              {props.submissions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 border border-rule p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold">{s.name}</p>
                    <p className="mt-1 text-[11px] text-ink-3">
                      {s.userName} · {s.category ?? "عام"} ·{" "}
                      {new Date(s.createdAt).toLocaleDateString("ar-EG")}
                    </p>
                  </div>
                  <span className="border px-2.5 py-1 text-[11px]" style={{ borderColor: "var(--line)" }}>
                    {s.status === "approved"
                      ? "مقبول"
                      : s.status === "rejected"
                        ? "مرفوض"
                        : "قيد المراجعة"}
                  </span>
                  {s.status === "pending" && (
                    <div className="flex gap-2">
                      <button
                        className="btn btn-primary !py-1.5 text-[11.5px]"
                        disabled={busy}
                        onClick={() =>
                          run(() =>
                            decideTemplateAction({ submissionId: s.id, decision: "approved" })
                          )
                        }
                      >
                        قبول
                      </button>
                      <button
                        className="btn btn-ghost !py-1.5 text-[11.5px]"
                        disabled={busy}
                        onClick={() =>
                          run(() =>
                            decideTemplateAction({ submissionId: s.id, decision: "rejected" })
                          )
                        }
                      >
                        رفض
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div>
            <h3 className="text-[14px] font-bold">القوالب المعتمدة</h3>
            <ul className="mt-4 grid grid-cols-1 gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
              {props.templates.map((t) => (
                <li key={t.id} className="bg-surface p-4">
                  <p className="text-[13px] font-bold">{t.nameAr}</p>
                  <p className="num mt-1 text-[11px] text-ink-3" dir="ltr">
                    {t.slug}
                  </p>
                  <p className="mt-2 text-[11px] text-ink-3">{t.category}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* -------------------------- avatars ------------------------ */}
      {tab === "avatars" && isAdmin && (
        <div className="mt-8 space-y-8">
          <div className="border border-rule p-5">
            <h3 className="text-[14px] font-bold">إضافة صورة جديدة</h3>
            <AddAvatarForm onAdd={(v) => run(() => addAvatarAction(v))} />
          </div>

          <div>
            <h3 className="text-[14px] font-bold">الصور المتاحة</h3>
            <div className="mt-4 grid grid-cols-5 gap-3 sm:grid-cols-10">
              {props.avatars.map((a) => (
                <div key={a.id} className="border border-rule p-1.5">
                  <div className="aspect-square w-full overflow-hidden bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={a.url}
                      alt={a.label}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  {a.source === "builtin" ? (
                    <p className="mt-1.5 w-full text-center text-[10px] text-ink-3">
                      صورة مدمجة
                    </p>
                  ) : (
                    <button
                      className="mt-1.5 w-full text-[10px] text-ink-3 hover:text-accent"
                      disabled={busy}
                      onClick={() => run(() => toggleAvatarAction(a.id, !a.active))}
                    >
                      {a.active ? "إيقاف" : "تفعيل"}
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-4 text-[11px] leading-6 text-ink-3">
              المجموعتان مخصّصتان لتسهيل الاختيار فقط، ولا تُستخدم لاستنتاج هوية
              المستخدم.
            </p>
          </div>
        </div>
      )}

      {/* -------------------------- coupons ------------------------ */}
      {tab === "coupons" && isAdmin && (
        <div className="mt-8 space-y-8">
          <div className="border border-rule p-5">
            <h3 className="text-[14px] font-bold">كوبون جديد</h3>
            <CouponForm onSave={(v) => run(() => saveCouponAction(v))} />
          </div>

          <div className="overflow-x-auto border border-rule">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-rule">
                  {["الكود", "النسبة", "المبلغ", "الحد", "الاستخدام", "الانتهاء", "الحالة"].map(
                    (h) => (
                      <th key={h} className="label px-4 py-3 text-start text-ink-3">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {props.coupons.map((c) => (
                  <tr key={c.id} className="border-b border-rule last:border-0">
                    <td className="num px-4 py-3 font-semibold" dir="ltr">
                      {c.code}
                    </td>
                    <td className="num px-4 py-3">{c.percentOff ?? "—"}%</td>
                    <td className="num px-4 py-3">{c.amountOff ?? "—"}</td>
                    <td className="num px-4 py-3">{c.maxUses ?? "∞"}</td>
                    <td className="num px-4 py-3">{c.usedCount}</td>
                    <td className="px-4 py-3 text-ink-3">
                      {c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("ar-EG") : "—"}
                    </td>
                    <td className="px-4 py-3">{c.active ? "نشط" : "موقوف"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* -------------------------- settings ----------------------- */}
      {tab === "settings" && isAdmin && props.vodafone && props.activation && props.maintenance && (
        <div className="mt-8 space-y-6">
          <PaymentContactSettings
            vodafone={props.vodafone}
            activation={props.activation}
            maintenance={props.maintenance}
            telegramAlertsReady={props.telegramAlertsReady}
            run={run}
            busy={busy}
          />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {props.settings
            .filter((x) => !["vodafone_cash", "manual_activation", "maintenance"].includes(x.key))
            .map((s) => (
            <div key={s.key} className="border border-rule p-5">
              <div className="flex items-center gap-3">
                <Icon name="settings" size={16} className="text-accent" />
                <h3 className="num text-[13px] font-bold" dir="ltr">
                  {s.key}
                </h3>
              </div>
              <textarea
                key={s.key}
                defaultValue={JSON.stringify(s.value, null, 2)}
                rows={10}
                dir="ltr"
                className="field mt-4 font-mono text-[11px]"
                id={`setting-${s.key}`}
              />
              <button
                className="btn btn-primary mt-3 !py-2 text-[12px]"
                disabled={busy}
                onClick={() => {
                  const el = document.getElementById(
                    `setting-${s.key}`
                  ) as HTMLTextAreaElement;
                  try {
                    const value = JSON.parse(el.value);
                    run(() =>
                      saveSettingsAction({
                        key: s.key as never,
                        value,
                      })
                    );
                  } catch {
                    setToast("صيغة JSON غير صالحة.");
                  }
                }}
              >
                حفظ الإعداد
              </button>
            </div>
          ))}

          <div className="border border-brass bg-brass/10 p-5 lg:col-span-2">
            <p className="flex items-center gap-2 text-[13px] font-bold text-brass">
              <Icon name="alert" size={16} />
              حالة متغيّرات البيئة على السيرفر
            </p>
            <p className="mt-2 text-[11.5px] leading-6 text-ink-2">
              نعرض حالة وجود المتغيّر فقط، ولا نعرض قيمته أو أي مفتاح سري.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {([
                ["DATABASE_URL", "مطلوب", "اتصال PostgreSQL"],
                ["SESSION_SECRET", "مطلوب", "مفتاح توقيع الجلسات"],
                ["NEXT_PUBLIC_SITE_URL", "مطلوب", "الرابط الأساسي للموقع"],
                ["SUPABASE_URL", "اختياري", "تخزين الصور"],
                ["SUPABASE_SERVICE_ROLE_KEY", "اختياري", "مفتاح تخزين الصور — سري"],
                ["SUPABASE_STORAGE_BUCKET", "اختياري", "اسم مساحة تخزين الصور"],
                ["DB_POOL_MAX", "اختياري", "حد اتصالات قاعدة البيانات"],
                ["TELEGRAM_BOT_TOKEN", "اختياري", "بوت تيليجرام"],
                ["TELEGRAM_BOT_USERNAME", "اختياري", "اسم مستخدم البوت"],
                ["TELEGRAM_WEBHOOK_SECRET", "اختياري", "حماية webhook البوت"],
                ["TELEGRAM_ADMIN_CHAT_ID", "اختياري", "تنبيهات الإدارة"],
              ] as const).map(([key, requirement, description]) => {
                const present = props.envStatus[key];
                return (
                  <div key={key} className="flex items-start justify-between gap-3 border border-rule bg-surface px-3 py-2.5">
                    <div className="min-w-0">
                      <code dir="ltr" className="break-all text-[11px]">{key}</code>
                      <p className="mt-1 text-[10.5px] text-ink-3">{description} · {requirement}</p>
                    </div>
                    <span className="shrink-0 text-[11px] font-bold" style={{ color: present ? "var(--success, #27845b)" : requirement === "مطلوب" ? "var(--accent)" : "var(--ink-3)" }}>
                      {present ? "موجود" : requirement === "مطلوب" ? "ناقص" : "غير مضبوط"}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] leading-6 text-ink-3">
              أضف أو عدّل القيم من إعدادات المشروع في Vercel، ثم أعد نشره. المتغيّرات الاختيارية قد تعطّل تكاملها فقط عند غيابها.
            </p>
          </div>
        </div>
        </div>
      )}

      {/* --------------------------- audit ------------------------- */}
      {tab === "audit" && isAdmin && (
        <div className="mt-8 overflow-x-auto border border-rule">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-rule">
                {["الوقت", "المنفّذ", "الإجراء", "الهدف"].map((h) => (
                  <th key={h} className="label px-4 py-3 text-start text-ink-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {props.audit.map((a) => (
                <tr key={a.id} className="border-b border-rule last:border-0">
                  <td className="num px-4 py-3 text-ink-3">
                    {new Date(a.createdAt).toLocaleString("ar-EG")}
                  </td>
                  <td className="px-4 py-3">{a.actorLabel ?? "النظام"}</td>
                  <td className="num px-4 py-3" dir="ltr">
                    {a.action}
                  </td>
                  <td className="num px-4 py-3 text-ink-3" dir="ltr">
                    {a.targetType ?? "—"} · {a.targetId ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-rule px-4 py-3 text-[11px] leading-6 text-ink-3">
            سجل التدقيق للقراءة فقط من الواجهة، ولا يحتوي كلمات سر أو رموزًا
            سرية.
          </p>
        </div>
      )}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="border border-dashed border-rule p-12 text-center">
      <Icon name="info" size={26} className="mx-auto text-ink-3" />
      <p className="mt-4 text-[13px] text-ink-3">{text}</p>
    </div>
  );
}

function AddAvatarForm({
  onAdd,
}: {
  onAdd: (v: { label: string; group: string; url: string }) => void;
}) {
  return (
    <form
      className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_140px_1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        onAdd({
          label: String(fd.get("label") ?? ""),
          group: String(fd.get("group") ?? "neutral"),
          url: String(fd.get("url") ?? ""),
        });
        (e.target as HTMLFormElement).reset();
      }}
    >
      <input name="label" className="field" placeholder="اسم الصورة" required />
      <select name="group" className="field" defaultValue="neutral">
        <option value="neutral">محايدة</option>
        <option value="youth">مجموعة أ</option>
        <option value="fem">مجموعة ب</option>
      </select>
      <input
        name="url"
        className="field"
        dir="ltr"
        placeholder="/images/… أو https://…"
        required
      />
      <button className="btn btn-primary">
        <Icon name="plus" size={15} />
        إضافة
      </button>
    </form>
  );
}

function CouponForm({
  onSave,
}: {
  onSave: (v: {
    code: string;
    percentOff?: number;
    amountOff?: number;
    maxUses?: number;
    expiresAt?: string;
  }) => void;
}) {
  return (
    <form
      className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        onSave({
          code: String(fd.get("code") ?? ""),
          percentOff: fd.get("percentOff")
            ? Number(fd.get("percentOff"))
            : undefined,
          amountOff: fd.get("amountOff") ? Number(fd.get("amountOff")) : undefined,
          maxUses: fd.get("maxUses") ? Number(fd.get("maxUses")) : undefined,
          expiresAt: fd.get("expiresAt") ? String(fd.get("expiresAt")) : undefined,
        });
        (e.target as HTMLFormElement).reset();
      }}
    >
      <input name="code" className="field" placeholder="الكود" dir="ltr" required />
      <input
        name="percentOff"
        type="number"
        className="field"
        placeholder="نسبة %"
      />
      <input name="amountOff" type="number" className="field" placeholder="مبلغ" />
      <input name="maxUses" type="number" className="field" placeholder="حد الاستخدام" />
      <input name="expiresAt" type="date" className="field" />
      <button className="btn btn-primary md:col-span-5">
        <Icon name="plus" size={15} />
        حفظ الكوبون
      </button>
    </form>
  );
}


const ACHIEVEMENT_POINTS: Record<string, number> = { early_creator: 10, profile_complete: 20, project_builder: 15, community_star: 25, verified: 30 };
const ACHIEVEMENT_LABELS: Record<string, string> = { early_creator: "من أوائل المنشئين", profile_complete: "ملف مكتمل", project_builder: "صاحب مشاريع", community_star: "نجم المجتمع", verified: "حساب موثّق" };
function PlatformAdsTab({ settings, indexingEnabled, run, busy }: { settings: Record<string, unknown>; indexingEnabled: boolean; run: (fn: () => Promise<{ error?: string; message?: string }>) => void; busy: boolean }) {
  const current = Array.isArray(settings.ads) ? settings.ads as Record<string, unknown>[] : [];
  const [ads, setAds] = useState(current);
  const update = (id: string, patch: Record<string, unknown>) => setAds((old) => old.map((a) => a.id === id ? { ...a, ...patch } : a));
  const add = () => setAds((old) => [...old, { id: crypto.randomUUID(), title: "", body: "", href: "", imageUrl: "", placement: "profile_bottom", active: false, startAt: "", endAt: "" }]);
  return <section className="mt-8 space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">إعلانات المنصة</h2><p className="mt-1 text-xs text-ink-3">أضف إعلانًا وحدد مكانه وموعد عرضه. الإعلان غير نشط افتراضيًا.</p></div><button className="btn btn-ghost" onClick={add}>إضافة إعلان</button></div>
    {ads.map((ad) => <div key={String(ad.id)} className="grid gap-3 border border-rule bg-surface p-4 sm:grid-cols-2"><input className="field" placeholder="عنوان الإعلان" value={String(ad.title ?? "")} onChange={(e) => update(String(ad.id), { title: e.target.value })}/><input className="field" placeholder="رابط الإعلان (اختياري)" value={String(ad.href ?? "")} onChange={(e) => update(String(ad.id), { href: e.target.value })}/><textarea className="field sm:col-span-2" placeholder="وصف الإعلان" value={String(ad.body ?? "")} onChange={(e) => update(String(ad.id), { body: e.target.value })}/><input className="field" placeholder="رابط الصورة https:// (اختياري)" value={String(ad.imageUrl ?? "")} onChange={(e) => update(String(ad.id), { imageUrl: e.target.value })}/><select className="field" value={String(ad.placement ?? "profile_bottom")} onChange={(e) => update(String(ad.id), { placement: e.target.value })}><option value="home">الصفحة الرئيسية</option><option value="profile_top">أعلى الصفحات الشخصية</option><option value="profile_bottom">أسفل الصفحات الشخصية</option></select><label className="text-xs">بداية العرض<input type="date" className="field mt-1" value={String(ad.startAt ?? "").slice(0,10)} onChange={(e) => update(String(ad.id), { startAt: e.target.value || null })}/></label><label className="text-xs">نهاية العرض<input type="date" className="field mt-1" value={String(ad.endAt ?? "").slice(0,10)} onChange={(e) => update(String(ad.id), { endAt: e.target.value || null })}/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(ad.active)} onChange={(e) => update(String(ad.id), { active: e.target.checked })}/> الإعلان نشط</label><div className="flex items-center justify-end"><button className="link-ink text-red-500" onClick={() => setAds((old) => old.filter((a) => a.id !== ad.id))}>حذف الإعلان</button></div></div>)}
    <button className="btn btn-primary" disabled={busy} onClick={() => run(() => saveSettingsAction({ key: "platform_ads", value: { ads } }))}>حفظ الإعلانات</button>
    <div className="border border-rule bg-surface p-4"><h3 className="font-bold">التحكم العام في فهرسة جوجل</h3><p className="my-2 text-xs leading-6 text-ink-3">عند إيقاف الخيار، صفحات المستخدمين كلها تتوقف عن طلب الفهرسة. السماح لكل باقة يتحدد من إعدادات الباقة.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={indexingEnabled} onChange={(e) => { const enabled = e.target.checked; run(() => saveSettingsAction({ key: "search_indexing", value: { enabled } })); }}/> السماح بفهرسة الصفحات المؤهلة</label></div>
  </section>;
}
