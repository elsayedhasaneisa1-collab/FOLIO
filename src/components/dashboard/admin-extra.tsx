"use client";

import { useMemo, useState } from "react";
import {
  blockSenderAction,
  decideReportAction,
  deleteMessageAction,
  exportUserDataAction,
  resetUserPasswordAction,
  sendAnnouncementAction,
  suspendPageAction,
  unblockSenderAction,
  unlockUserAction,
} from "@/lib/actions/moderation";
import {
  decidePaymentAction,
  savePlanAction,
  saveSettingsAction,
  setUserStatusAction,
} from "@/lib/actions/admin";
import { Icon } from "@/components/icons";
import { CopyButton } from "./misc";
import { toWaNumber, waLink } from "@/lib/contact";

/* ============================ shared ============================ */

type R = { error?: string; message?: string; data?: unknown };
export type Run = (fn: () => Promise<R>, onDone?: (r: R) => void) => void;

export type AdminStats = {
  users: number;
  pages: number;
  messages: number;
  storageBytes: number;
  publishedPages: number;
  verifiedUsers: number;
  openReports: number;
  pendingPayments: number;
  pendingVerifications: number;
  revenueMonth: number;
  revenueAll: number;
  signups: { d: string; n: number }[];
  governorates: { g: string; n: number }[];
  revenueMonths: { m: string; total: number }[];
};

export type AdminUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  status: string;
  statusNote: string | null;
  governorate: string | null;
  phoneCountry: string | null;
  phone: string | null;
  loginAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
};

export type AdminPage = {
  id: string;
  slug: string;
  title: string;
  templateSlug: string;
  visibility: string;
  suspendedAt: string | null;
  suspendedReason: string | null;
  updatedAt: string;
  ownerName: string;
  ownerUsername: string;
  messageCount: number;
};

export type AdminReport = {
  id: string;
  pageId: string;
  reason: string;
  details: string | null;
  status: string;
  decisionNote: string | null;
  createdAt: string;
  slug: string;
  suspendedAt: string | null;
  ownerName: string;
};

export type AdminMessage = {
  id: string;
  body: string;
  senderName: string | null;
  isAnonymous: boolean;
  status: string;
  hasFingerprint: boolean;
  createdAt: string;
  slug: string;
};

export type BlockedSender = {
  ipHash: string;
  reason: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type AdminPayment = {
  id: string;
  amount: number;
  currency: string;
  priceSnapshot: number;
  period: string;
  status: string;
  method: string;
  couponCode: string | null;
  senderPhone: string | null;
  reference: string | null;
  proofSubmittedAt: string | null;
  note: string | null;
  createdAt: string;
  userName: string;
  userUsername: string;
  userPhoneCountry: string | null;
  userPhone: string | null;
  planName: string | null;
};

export type AdminAnnouncement = {
  id: string;
  title: string;
  audience: string;
  recipients: number;
  createdAt: string;
};

const REASON_LABEL: Record<string, string> = {
  abuse: "محتوى مسيء أو مهين",
  impersonation: "انتحال شخصية",
  scam: "احتيال أو رابط مشبوه",
  privacy: "نشر بيانات شخصية",
  other: "سبب آخر",
};

const VISIBILITY_LABEL: Record<string, string> = {
  draft: "مسودة",
  published: "منشورة",
  unlisted: "غير مدرجة",
  private: "خاصة",
  maintenance: "صيانة",
};

const STATUS_LABEL: Record<string, string> = {
  unverified: "غير مفعّل",
  pending: "قيد المراجعة",
  verified: "مفعّل",
  rejected: "مرفوض",
};

const dateAr = (iso: string) => new Date(iso).toLocaleDateString("ar-EG");
const dateTimeAr = (iso: string) => new Date(iso).toLocaleString("ar-EG");

function EmptyBox({ text }: { text: string }) {
  return (
    <div className="border border-rule bg-surface px-6 py-8 text-center text-[13px] text-ink-3">
      {text}
    </div>
  );
}

function Pill({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "accent" | "brass" | "ink";
}) {
  const color =
    tone === "accent"
      ? "var(--accent)"
      : tone === "brass"
        ? "var(--brass)"
        : tone === "ink"
          ? "var(--ink)"
          : "var(--ink-3)";
  return (
    <span
      className="inline-flex items-center border px-2 py-0.5 text-[11px] font-semibold"
      style={{ borderColor: color, color }}
    >
      {children}
    </span>
  );
}

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative min-w-0 flex-1 basis-56">
      <Icon
        name="search"
        size={15}
        className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-ink-3"
      />
      <input
        className="field !ps-9"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={placeholder}
      />
    </div>
  );
}

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ============================ overview =========================== */

export function StatsOverview({
  stats,
  isAdmin,
  goTo,
}: {
  stats: AdminStats;
  isAdmin: boolean;
  goTo: (tab: string) => void;
}) {
  const maxSignup = Math.max(1, ...stats.signups.map((s) => s.n));
  const totalSignups = stats.signups.reduce((a, s) => a + s.n, 0);
  const maxGov = Math.max(1, ...stats.governorates.map((g) => g.n));
  const maxRev = Math.max(1, ...stats.revenueMonths.map((r) => r.total));
  const verifiedPct = stats.users ? Math.round((stats.verifiedUsers / stats.users) * 100) : 0;
  const publishedPct = stats.users ? Math.round((stats.publishedPages / stats.users) * 100) : 0;

  const top: { l: string; v: string | number; sub?: string }[] = [
    { l: "المستخدمون", v: stats.users, sub: `${verifiedPct}% مفعّلون` },
    { l: "الصفحات", v: stats.pages, sub: `${stats.publishedPages} منشورة` },
    { l: "الرسائل", v: stats.messages },
    { l: "التخزين", v: `${(stats.storageBytes / 1_000_000).toFixed(1)} م.ب` },
  ];

  const todo: { l: string; v: number; tab: string; show: boolean }[] = [
    { l: "طلبات تفعيل بانتظارك", v: stats.pendingVerifications, tab: "verification", show: isAdmin },
    { l: "بلاغات مفتوحة", v: stats.openReports, tab: "reports", show: true },
    { l: "مدفوعات قيد المراجعة", v: stats.pendingPayments, tab: "plans", show: isAdmin },
  ];

  return (
    <div className="mt-8 space-y-8">
      <div className="grid grid-cols-1 gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
        {top.map((s) => (
          <div key={s.l} className="bg-surface p-6 sm:p-7">
            <p className="label text-ink-3">{s.l}</p>
            <p className="num mt-3 text-[2.1rem] font-bold leading-none">{s.v}</p>
            {s.sub && <p className="mt-2 text-[12px] text-ink-3">{s.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
        {todo
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.l}
              type="button"
              onClick={() => goTo(t.tab)}
              className="bg-surface p-6 text-start transition-colors hover:bg-surface-2"
            >
              <p className="label text-ink-3">{t.l}</p>
              <p
                className="num mt-3 text-[2rem] font-bold leading-none"
                style={{ color: t.v > 0 ? "var(--accent)" : undefined }}
              >
                {t.v}
              </p>
            </button>
          ))}
        {isAdmin && (
          <div className="bg-surface p-6">
            <p className="label text-ink-3">إيرادات هذا الشهر</p>
            <p className="num mt-3 text-[2rem] font-bold leading-none">
              {stats.revenueMonth.toLocaleString("en-US")}{" "}
              <span className="text-[13px] font-normal text-ink-3">ج.م</span>
            </p>
            <p className="mt-2 text-[12px] text-ink-3">
              الإجمالي: {stats.revenueAll.toLocaleString("en-US")} ج.م
            </p>
          </div>
        )}
      </div>

      <section className="border border-rule bg-surface p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[14px] font-bold">التسجيلات اليومية (آخر 30 يومًا)</h3>
          <span className="num text-[12px] text-ink-3">{totalSignups} حساب جديد</span>
        </div>
        <div className="mt-5 flex h-32 items-end gap-[3px]" role="img" aria-label="رسم بياني للتسجيلات اليومية">
          {stats.signups.map((s) => (
            <div
              key={s.d}
              className="min-w-0 flex-1 bg-accent/80"
              style={{ height: `${Math.max(3, (s.n / maxSignup) * 100)}%`, opacity: s.n ? 1 : 0.25 }}
              title={`${s.d}: ${s.n}`}
            />
          ))}
        </div>
        <div className="num mt-2 flex justify-between text-[10.5px] text-ink-3" dir="ltr">
          <span>{stats.signups[0]?.d.slice(5)}</span>
          <span>{stats.signups[stats.signups.length - 1]?.d.slice(5)}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <section className="border border-rule bg-surface p-6">
          <h3 className="text-[14px] font-bold">المحافظات الأكثر نشاطًا</h3>
          {stats.governorates.length === 0 ? (
            <p className="mt-4 text-[12.5px] text-ink-3">لا توجد بيانات بعد.</p>
          ) : (
            <ul className="mt-5 space-y-3">
              {stats.governorates.map((g) => (
                <li key={g.g} className="text-[12.5px]">
                  <div className="flex justify-between gap-3">
                    <span className="truncate">{g.g}</span>
                    <span className="num text-ink-3">{g.n}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 bg-rule">
                    <div className="h-full bg-accent" style={{ width: `${(g.n / maxGov) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-5 text-[12px] text-ink-3">
            نسبة من نشر صفحته: <strong className="num">{publishedPct}%</strong> من إجمالي المستخدمين.
          </p>
        </section>

        {isAdmin && (
          <section className="border border-rule bg-surface p-6">
            <h3 className="text-[14px] font-bold">الإيرادات (آخر 6 شهور)</h3>
            <div className="mt-5 flex h-36 items-end gap-3" role="img" aria-label="رسم بياني للإيرادات الشهرية">
              {stats.revenueMonths.map((r) => (
                <div key={r.m} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="num text-[10.5px] text-ink-3">{r.total}</span>
                  <div
                    className="w-full bg-brass"
                    style={{ height: `${Math.max(3, (r.total / maxRev) * 100)}%`, opacity: r.total ? 1 : 0.25 }}
                  />
                  <span className="num text-[10.5px] text-ink-3" dir="ltr">
                    {r.m.slice(5)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

/* ============================== users ============================ */

export function UsersTab({
  users,
  role,
  run,
  busy,
}: {
  users: AdminUser[];
  role: "admin" | "moderator";
  run: Run;
  busy: boolean;
}) {
  const isAdmin = role === "admin";
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("all");
  const [govF, setGovF] = useState("all");
  const [secret, setSecret] = useState<{ username: string; password: string; phone: string | null } | null>(null);

  const govs = useMemo(
    () => Array.from(new Set(users.map((u) => u.governorate).filter(Boolean) as string[])).sort(),
    [users]
  );

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return users.filter((u) => {
      if (statusF !== "all" && u.status !== statusF) return false;
      if (govF !== "all" && u.governorate !== govF) return false;
      if (!s) return true;
      return (
        u.name.toLowerCase().includes(s) ||
        u.username.toLowerCase().includes(s) ||
        (isAdmin && (u.phone ?? "").includes(s))
      );
    });
  }, [users, q, statusF, govF, isAdmin]);

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["الاسم", "اسم المستخدم", "المحافظة", "الحالة", "الدور", ...(isAdmin ? ["الهاتف"] : []), "تاريخ التسجيل"];
    const rows = filtered.map((u) => [
      u.name,
      u.username,
      u.governorate ?? "",
      STATUS_LABEL[u.status] ?? u.status,
      u.role,
      ...(isAdmin ? [`${u.phoneCountry ?? ""}${u.phone ?? ""}`] : []),
      u.createdAt.slice(0, 10),
    ]);
    const csv = "\uFEFF" + [head, ...rows].map((r) => r.map(esc).join(",")).join("\n");
    download(`folio-users-${new Date().toISOString().slice(0, 10)}.csv`, csv, "text/csv");
  };

  const isLocked = (u: AdminUser) =>
    (u.lockedUntil && new Date(u.lockedUntil) > new Date()) || u.loginAttempts >= 3;

  return (
    <div className="mt-8 space-y-4">
      {secret && (
        <div role="alert" className="border-2 border-accent bg-surface p-5">
          <p className="flex items-center gap-2 text-[13.5px] font-bold text-accent">
            <Icon name="lock" size={16} />
            كلمة سر مؤقتة لـ @{secret.username} — تظهر مرة واحدة فقط
          </p>
          <p className="num mt-3 select-all text-[1.6rem] font-bold tracking-wider" dir="ltr">
            {secret.password}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton value={secret.password} label="نسخ كلمة السر" />
            {secret.phone && (
              <a
                className="btn btn-ghost"
                target="_blank"
                rel="noopener noreferrer"
                href={waLink(
                  secret.phone,
                  `مرحبًا من فريق FOLIO. كلمة السر المؤقتة لحسابك (${secret.username}) هي: ${secret.password}\nسجّل الدخول ثم غيّرها فورًا من صفحة الحساب.`
                )}
              >
                <Icon name="send" size={15} />
                إرسالها عبر واتساب
              </a>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => setSecret(null)}>
              إغلاق
            </button>
          </div>
          <p className="mt-3 text-[11.5px] leading-6 text-ink-3">
            تأكد من هوية صاحب الحساب قبل إرسالها. تم تسجيل خروجه من كل الأجهزة.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder={isAdmin ? "ابحث بالاسم أو المعرّف أو الهاتف" : "ابحث بالاسم أو المعرّف"} />
        <select className="field !w-auto" value={statusF} onChange={(e) => setStatusF(e.target.value)} aria-label="تصفية بالحالة">
          <option value="all">كل الحالات</option>
          {Object.entries(STATUS_LABEL).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <select className="field !w-auto" value={govF} onChange={(e) => setGovF(e.target.value)} aria-label="تصفية بالمحافظة">
          <option value="all">كل المحافظات</option>
          {govs.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-ghost" onClick={exportCsv} disabled={filtered.length === 0}>
          <Icon name="download" size={15} />
          تصدير CSV
        </button>
      </div>
      <p className="text-[12px] text-ink-3">
        {filtered.length} من {users.length} مستخدم
      </p>

      {filtered.length === 0 ? (
        <EmptyBox text="لا يوجد مستخدمون مطابقون." />
      ) : (
        <div className="grid grid-cols-1 gap-px border border-rule bg-rule">
          {filtered.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 bg-surface p-4">
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate text-[14px] font-bold">{u.name}</p>
                <p className="num truncate text-[12px] text-ink-3" dir="ltr">
                  @{u.username}
                </p>
                <p className="mt-1 text-[11.5px] text-ink-3">
                  {u.governorate ?? "—"} · {dateAr(u.createdAt)}
                </p>
              </div>

              {isAdmin ? (
                <>
                  <select
                    className="field !w-auto !py-1.5 text-[12px]"
                    defaultValue={u.status}
                    disabled={busy}
                    onChange={(e) =>
                      run(() => setUserStatusAction({ userId: u.id, status: e.target.value as never }))
                    }
                    aria-label={`حالة ${u.name}`}
                  >
                    {Object.entries(STATUS_LABEL).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <select
                    className="field !w-auto !py-1.5 text-[12px]"
                    defaultValue={u.role}
                    disabled={busy}
                    onChange={(e) =>
                      run(() =>
                        setUserStatusAction({
                          userId: u.id,
                          status: u.status as never,
                          role: e.target.value as never,
                        })
                      )
                    }
                    aria-label={`دور ${u.name}`}
                  >
                    <option value="user">مستخدم</option>
                    <option value="moderator">مشرف</option>
                    <option value="admin">مدير</option>
                  </select>
                </>
              ) : (
                <Pill tone={u.status === "verified" ? "accent" : "muted"}>{STATUS_LABEL[u.status] ?? u.status}</Pill>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px]">
                <a href={`/preview/${u.id}`} target="_blank" rel="noopener noreferrer" className="link-ink">
                  معاينة
                </a>
                {isLocked(u) && (
                  <button
                    type="button"
                    className="link-ink text-accent"
                    disabled={busy}
                    onClick={() => run(() => unlockUserAction(u.id))}
                  >
                    فك القفل
                  </button>
                )}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      className="link-ink"
                      disabled={busy}
                      onClick={() => {
                        if (!confirm(`تعيين كلمة سر مؤقتة لـ @${u.username}؟ سيتم تسجيل خروجه من كل الأجهزة.`)) return;
                        run(
                          () => resetUserPasswordAction(u.id),
                          (res) => {
                            const d = res.data as { username: string; password: string; phone: string | null } | undefined;
                            if (d) {
                              setSecret(d);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }
                          }
                        );
                      }}
                    >
                      كلمة سر مؤقتة
                    </button>
                    <button
                      type="button"
                      className="link-ink"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () => exportUserDataAction(u.id),
                          (res) => {
                            if (res.data) {
                              download(
                                `folio-user-${u.username}.json`,
                                JSON.stringify(res.data, null, 2),
                                "application/json"
                              );
                            }
                          }
                        )
                      }
                    >
                      تصدير بياناته
                    </button>
                    {u.phone && (
                      <a
                        href={waLink(`${u.phoneCountry ?? ""}${u.phone.replace(/^0/, "")}`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="link-ink"
                      >
                        واتساب
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================== pages ============================ */

export function PagesTab({
  pagesList,
  run,
  busy,
}: {
  pagesList: AdminPage[];
  run: Run;
  busy: boolean;
}) {
  const [q, setQ] = useState("");
  const [f, setF] = useState("all");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return pagesList.filter((p) => {
      if (f === "suspended" && !p.suspendedAt) return false;
      if (f !== "all" && f !== "suspended" && p.visibility !== f) return false;
      if (!s) return true;
      return (
        p.slug.toLowerCase().includes(s) ||
        p.title.toLowerCase().includes(s) ||
        p.ownerUsername.toLowerCase().includes(s) ||
        p.ownerName.toLowerCase().includes(s)
      );
    });
  }, [pagesList, q, f]);

  return (
    <div className="mt-8 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="ابحث بالرابط أو العنوان أو صاحب الصفحة" />
        <select className="field !w-auto" value={f} onChange={(e) => setF(e.target.value)} aria-label="تصفية الصفحات">
          <option value="all">كل الصفحات</option>
          <option value="published">المنشورة</option>
          <option value="draft">المسودات</option>
          <option value="suspended">الموقوفة</option>
        </select>
      </div>
      <p className="text-[12px] text-ink-3">
        {filtered.length} من {pagesList.length} صفحة
      </p>

      {filtered.length === 0 ? (
        <EmptyBox text="لا توجد صفحات مطابقة." />
      ) : (
        <div className="grid grid-cols-1 gap-px border border-rule bg-rule">
          {filtered.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 bg-surface p-4">
              <div className="min-w-0 flex-1 basis-52">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`/@${p.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="num link-ink text-[14px] font-bold"
                    dir="ltr"
                  >
                    @{p.slug}
                  </a>
                  {p.suspendedAt ? (
                    <Pill tone="accent">موقوفة</Pill>
                  ) : (
                    <Pill tone={p.visibility === "published" ? "ink" : "muted"}>
                      {VISIBILITY_LABEL[p.visibility] ?? p.visibility}
                    </Pill>
                  )}
                </div>
                <p className="mt-1 truncate text-[12px] text-ink-2">{p.title}</p>
                <p className="mt-1 text-[11.5px] text-ink-3">
                  {p.ownerName} · {p.messageCount} رسالة · {dateAr(p.updatedAt)}
                </p>
                {p.suspendedAt && p.suspendedReason && (
                  <p className="mt-1 text-[11.5px] text-accent">السبب: {p.suspendedReason}</p>
                )}
              </div>

              {p.suspendedAt ? (
                <button
                  type="button"
                  className="btn btn-ghost !py-2 text-[12px]"
                  disabled={busy}
                  onClick={() => run(() => suspendPageAction({ pageId: p.id, suspend: false }))}
                >
                  رفع الإيقاف
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost !py-2 text-[12px] text-accent"
                  disabled={busy}
                  onClick={() => {
                    const reason = prompt("سبب إيقاف الصفحة (يظهر لصاحبها):", "مخالفة شروط الاستخدام");
                    if (reason === null) return;
                    run(() => suspendPageAction({ pageId: p.id, suspend: true, reason }));
                  }}
                >
                  <Icon name="lock" size={14} />
                  إيقاف الصفحة
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================= reports =========================== */

export function ReportsTab({
  reports,
  run,
  busy,
}: {
  reports: AdminReport[];
  run: Run;
  busy: boolean;
}) {
  const [onlyOpen, setOnlyOpen] = useState(true);
  const list = onlyOpen ? reports.filter((r) => r.status === "open") : reports;

  const statusLabel = (s: string) =>
    s === "open" ? "مفتوح" : s === "dismissed" ? "تم تجاهله" : s === "warned" ? "تم تحذير صاحب الصفحة" : "تم إيقاف الصفحة";

  return (
    <div className="mt-8 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex border border-rule">
          {(
            [
              [true, "المفتوحة"],
              [false, "الكل"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={String(k)}
              type="button"
              onClick={() => setOnlyOpen(k)}
              className={`px-4 py-2 text-[12.5px] font-semibold ${onlyOpen === k ? "tab-active" : "text-ink-3"}`}
              aria-pressed={onlyOpen === k}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyBox text={onlyOpen ? "لا توجد بلاغات مفتوحة. 🎉" : "لا توجد بلاغات."} />
      ) : (
        <div className="space-y-3">
          {list.map((r) => (
            <div key={r.id} className="border border-rule bg-surface p-5">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={`/@${r.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="num link-ink text-[14px] font-bold"
                  dir="ltr"
                >
                  @{r.slug}
                </a>
                <Pill tone="brass">{REASON_LABEL[r.reason] ?? r.reason}</Pill>
                <span className="text-[11.5px] text-ink-3">{dateTimeAr(r.createdAt)}</span>
                <span className="ms-auto">
                  <Pill tone={r.status === "open" ? "accent" : "muted"}>{statusLabel(r.status)}</Pill>
                </span>
              </div>
              <p className="mt-2 text-[12px] text-ink-3">صاحب الصفحة: {r.ownerName}</p>
              {r.details && <p className="mt-3 border-s-2 border-rule ps-3 text-[12.5px] leading-7 text-ink-2">{r.details}</p>}
              {r.decisionNote && <p className="mt-2 text-[11.5px] text-ink-3">ملاحظة القرار: {r.decisionNote}</p>}

              {r.status === "open" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost !py-2 text-[12px]"
                    disabled={busy}
                    onClick={() => run(() => decideReportAction({ reportId: r.id, decision: "dismissed" }))}
                  >
                    تجاهل
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost !py-2 text-[12px]"
                    disabled={busy}
                    onClick={() => {
                      const note = prompt("نص التحذير الذي سيصل لصاحب الصفحة:", "") ?? null;
                      if (note === null) return;
                      run(() => decideReportAction({ reportId: r.id, decision: "warned", note }));
                    }}
                  >
                    تحذير صاحب الصفحة
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost !py-2 text-[12px] text-accent"
                    disabled={busy}
                    onClick={() => {
                      const note = prompt("سبب الإيقاف (يظهر لصاحب الصفحة):", "") ?? null;
                      if (note === null) return;
                      run(() => decideReportAction({ reportId: r.id, decision: "suspended", note }));
                    }}
                  >
                    <Icon name="lock" size={14} />
                    إيقاف الصفحة
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================ messages =========================== */

export function MessagesTab({
  messages,
  blocked,
  run,
  busy,
}: {
  messages: AdminMessage[];
  blocked: BlockedSender[];
  run: Run;
  busy: boolean;
}) {
  const [onlyReported, setOnlyReported] = useState(false);
  const list = onlyReported ? messages.filter((m) => m.status === "reported") : messages;

  return (
    <div className="mt-8 space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-rule">
            {(
              [
                [false, "أحدث الرسائل"],
                [true, "المُبلَّغ عنها"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={String(k)}
                type="button"
                onClick={() => setOnlyReported(k)}
                className={`px-4 py-2 text-[12.5px] font-semibold ${onlyReported === k ? "tab-active" : "text-ink-3"}`}
                aria-pressed={onlyReported === k}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {list.length === 0 ? (
          <EmptyBox text="لا توجد رسائل." />
        ) : (
          <div className="grid grid-cols-1 gap-px border border-rule bg-rule">
            {list.map((m) => (
              <div key={m.id} className="bg-surface p-4">
                <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-ink-3">
                  <span className="num font-bold text-ink" dir="ltr">
                    @{m.slug}
                  </span>
                  <span>{m.isAnonymous ? "مجهول" : (m.senderName ?? "بدون اسم")}</span>
                  <span>{dateTimeAr(m.createdAt)}</span>
                  {m.status === "reported" && <Pill tone="accent">مُبلَّغ عنها</Pill>}
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-7">{m.body}</p>
                <div className="mt-3 flex flex-wrap gap-4 text-[12px]">
                  <button
                    type="button"
                    className="link-ink"
                    disabled={busy}
                    onClick={() => {
                      if (!confirm("حذف هذه الرسالة؟")) return;
                      run(() => deleteMessageAction(m.id));
                    }}
                  >
                    حذف
                  </button>
                  {m.hasFingerprint && (
                    <button
                      type="button"
                      className="link-ink text-accent"
                      disabled={busy}
                      onClick={() => {
                        const v = prompt("مدة حظر المرسل بالأيام (0 = نهائي):", "7");
                        if (v === null) return;
                        const days = Number(v);
                        if (!Number.isFinite(days) || days < 0) return;
                        run(() => blockSenderAction({ messageId: m.id, days, reason: "رسالة مسيئة" }));
                      }}
                    >
                      حذف + حظر المرسل
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <section className="border border-rule bg-surface">
        <div className="border-b border-rule px-5 py-4">
          <h3 className="text-[14px] font-bold">المرسلون المحظورون ({blocked.length})</h3>
          <p className="mt-1 text-[11.5px] text-ink-3">
            الحظر يعتمد على بصمة مجزّأة للمرسل، ولا يُخزَّن عنوان الـ IP نفسه.
          </p>
        </div>
        {blocked.length === 0 ? (
          <p className="px-5 py-5 text-[12.5px] text-ink-3">لا يوجد محظورون.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {blocked.map((b) => (
              <li key={b.ipHash} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 text-[12.5px]">
                <span className="num text-ink-3" dir="ltr">
                  {b.ipHash.slice(0, 8)}…
                </span>
                <span className="min-w-0 flex-1 basis-40 truncate">{b.reason ?? "—"}</span>
                <span className="text-ink-3">
                  {b.expiresAt ? `حتى ${dateAr(b.expiresAt)}` : "نهائي"}
                </span>
                <button
                  type="button"
                  className="link-ink"
                  disabled={busy}
                  onClick={() => run(() => unblockSenderAction(b.ipHash))}
                >
                  رفع الحظر
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ============================ payments =========================== */

export function PaymentsTab({
  payments,
  run,
  busy,
}: {
  payments: AdminPayment[];
  run: Run;
  busy: boolean;
}) {
  const [onlyPending, setOnlyPending] = useState(true);
  const list = onlyPending ? payments.filter((p) => p.status === "pending") : payments;

  const statusLabel: Record<string, string> = {
    pending: "قيد المراجعة",
    paid: "مدفوع",
    failed: "مرفوض",
    refunded: "مسترد",
    canceled: "ملغى",
  };

  return (
    <section className="border border-rule">
      <div className="flex flex-wrap items-center gap-3 border-b border-rule px-5 py-4">
        <h3 className="text-[14px] font-bold">المدفوعات</h3>
        <div className="ms-auto flex border border-rule">
          {(
            [
              [true, "قيد المراجعة"],
              [false, "الكل"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={String(k)}
              type="button"
              onClick={() => setOnlyPending(k)}
              className={`px-3.5 py-1.5 text-[12px] font-semibold ${onlyPending === k ? "tab-active" : "text-ink-3"}`}
              aria-pressed={onlyPending === k}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <p className="px-5 py-6 text-[12.5px] text-ink-3">لا توجد مدفوعات في هذا العرض.</p>
      ) : (
        <div className="grid grid-cols-1 gap-px bg-rule">
          {list.map((p) => {
            const userWa = p.userPhone ? `${p.userPhoneCountry ?? ""}${p.userPhone.replace(/^0/, "")}` : "";
            return (
              <div key={p.id} className="bg-surface p-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="num text-[14px] font-bold" dir="ltr">
                    @{p.userUsername}
                  </span>
                  <span className="text-[12px] text-ink-3">{p.userName}</span>
                  <span className="text-[12px] text-ink-3">{dateTimeAr(p.createdAt)}</span>
                  <span className="ms-auto">
                    <Pill tone={p.status === "paid" ? "accent" : p.status === "pending" ? "brass" : "muted"}>
                      {statusLabel[p.status] ?? p.status}
                    </Pill>
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1 text-[13px]">
                  <span>
                    باقة <strong>{p.planName ?? "—"}</strong> ({p.period === "yearly" ? "سنوي" : "شهري"})
                  </span>
                  <span className="num">
                    المطلوب: <strong>{p.amount}</strong> {p.currency}
                    {p.amount !== p.priceSnapshot && (
                      <span className="text-ink-3">
                        {" "}
                        (السعر الأصلي {p.priceSnapshot}
                        {p.couponCode ? ` — كوبون ${p.couponCode}` : ""})
                      </span>
                    )}
                  </span>
                  <span className="text-ink-3">
                    {p.method === "vodafone_cash" ? "فودافون كاش" : p.method === "manual" ? "يدوي" : p.method}
                  </span>
                </div>

                {p.method === "vodafone_cash" && (
                  <div className="mt-3 border border-rule bg-surface-2 p-3 text-[12.5px] leading-7">
                    {p.proofSubmittedAt ? (
                      <>
                        <p>
                          حوّل من المحفظة:{" "}
                          <strong className="num" dir="ltr">
                            {p.senderPhone ?? "—"}
                          </strong>
                        </p>
                        {p.reference && (
                          <p>
                            رقم العملية:{" "}
                            <strong className="num" dir="ltr">
                              {p.reference}
                            </strong>
                          </p>
                        )}
                        <p className="text-ink-3">أكّد المستخدم التحويل في {dateTimeAr(p.proofSubmittedAt)}</p>
                      </>
                    ) : (
                      <p className="text-ink-3">لم يؤكد المستخدم التحويل بعد.</p>
                    )}
                  </div>
                )}
                {p.note && <p className="mt-2 text-[11.5px] text-ink-3">ملاحظة: {p.note}</p>}

                <div className="mt-4 flex flex-wrap gap-2">
                  {p.status === "pending" && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary !py-2 text-[12px]"
                        disabled={busy}
                        onClick={() => {
                          if (!confirm(`تأكيد وصول ${p.amount} ${p.currency} وتفعيل الاشتراك؟`)) return;
                          run(() => decidePaymentAction({ paymentId: p.id, decision: "paid" }));
                        }}
                      >
                        <Icon name="check" size={14} />
                        تأكيد الدفع وتفعيل الاشتراك
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost !py-2 text-[12px] text-accent"
                        disabled={busy}
                        onClick={() => {
                          const note = prompt("سبب الرفض (يصل للمستخدم):", "لم يصلنا التحويل") ?? null;
                          if (note === null) return;
                          run(() => decidePaymentAction({ paymentId: p.id, decision: "failed", note }));
                        }}
                      >
                        رفض
                      </button>
                    </>
                  )}
                  {p.status === "paid" && (
                    <button
                      type="button"
                      className="btn btn-ghost !py-2 text-[12px]"
                      disabled={busy}
                      onClick={() => {
                        if (!confirm("استرداد الدفعة سيُنهي الاشتراك المرتبط بها. متأكد؟")) return;
                        run(() => decidePaymentAction({ paymentId: p.id, decision: "refunded" }));
                      }}
                    >
                      استرداد
                    </button>
                  )}
                  {p.status !== "pending" && p.status !== "paid" && (
                    <button
                      type="button"
                      className="btn btn-ghost !py-2 text-[12px]"
                      disabled={busy}
                      onClick={() => run(() => decidePaymentAction({ paymentId: p.id, decision: "pending" }))}
                    >
                      إعادة للمراجعة
                    </button>
                  )}
                  {userWa && (
                    <a
                      className="btn btn-ghost !py-2 text-[12px]"
                      href={waLink(
                        userWa,
                        `مرحبًا ${p.userName}، بخصوص طلب اشتراكك في FOLIO (${p.amount} ${p.currency}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Icon name="whatsapp" size={14} />
                      مراسلة على واتساب
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ============================ new plan =========================== */

export function NewPlanForm({ run, busy }: { run: Run; busy: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-rule bg-surface">
      <button
        type="button"
        className="flex w-full items-center gap-3 px-5 py-4 text-start"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Icon name="plus" size={16} className="text-accent" />
        <span className="text-[14px] font-bold">إضافة باقة جديدة</span>
        <span className="ms-auto text-[12px] text-ink-3">{open ? "إخفاء" : "إظهار"}</span>
      </button>

      {open && (
        <form
          className="grid grid-cols-1 gap-4 border-t border-rule p-5 sm:grid-cols-2 lg:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const n = (k: string, d = 0) => Number(fd.get(k) || d);
            run(
              () =>
                savePlanAction({
                  slug: String(fd.get("slug") ?? "").trim().toLowerCase(),
                  name: String(fd.get("name") ?? ""),
                  nameAr: String(fd.get("nameAr") ?? ""),
                  description: String(fd.get("description") ?? ""),
                  priceMonthly: n("priceMonthly"),
                  priceYearly: n("priceYearly"),
                  limits: {
                    pages: n("pages", 1),
                    storageMb: n("storageMb", 200),
                    messagesPerMonth: n("messagesPerMonth", 50),
                    questions: n("questions", 1),
                  },
                  features: {
                    customDomain: fd.get("customDomain") === "on",
                    analytics: fd.get("analytics") === "on",
                    allTemplates: fd.get("allTemplates") === "on",
                    searchIndexing: fd.get("searchIndexing") === "on",
                  },
                  status: "active",
                  sortOrder: n("sortOrder", 10),
                }),
              (res) => {
                if (!res.error) form.reset();
              }
            );
          }}
        >
          <label className="block text-[12px] font-bold">
            المعرّف (إنجليزي)
            <input name="slug" className="field mt-1.5" dir="ltr" placeholder="pro" required pattern="[a-z0-9_-]{2,32}" />
          </label>
          <label className="block text-[12px] font-bold">
            الاسم بالإنجليزية
            <input name="name" className="field mt-1.5" dir="ltr" placeholder="Pro" required />
          </label>
          <label className="block text-[12px] font-bold">
            الاسم بالعربية
            <input name="nameAr" className="field mt-1.5" placeholder="احترافي" required />
          </label>
          <label className="block text-[12px] font-bold">
            السعر الشهري (ج.م)
            <input name="priceMonthly" type="number" min={0} className="field mt-1.5" defaultValue={0} />
          </label>
          <label className="block text-[12px] font-bold">
            السعر السنوي (ج.م)
            <input name="priceYearly" type="number" min={0} className="field mt-1.5" defaultValue={0} />
          </label>
          <label className="block text-[12px] font-bold">
            ترتيب العرض
            <input name="sortOrder" type="number" className="field mt-1.5" defaultValue={10} />
          </label>
          <label className="block text-[12px] font-bold">
            عدد الصفحات
            <input name="pages" type="number" min={1} className="field mt-1.5" defaultValue={1} />
          </label>
          <label className="block text-[12px] font-bold">
            التخزين (م.ب)
            <input name="storageMb" type="number" min={10} className="field mt-1.5" defaultValue={200} />
          </label>
          <label className="block text-[12px] font-bold">
            رسائل شهريًا
            <input name="messagesPerMonth" type="number" min={1} className="field mt-1.5" defaultValue={50} />
          </label>
          <label className="block text-[12px] font-bold">
            أسئلة مخصصة
            <input name="questions" type="number" min={0} className="field mt-1.5" defaultValue={1} />
          </label>
          <label className="block text-[12px] font-bold sm:col-span-2">
            وصف قصير
            <input name="description" className="field mt-1.5" maxLength={300} />
          </label>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] sm:col-span-2 lg:col-span-3">
            {(
              [
                ["customDomain", "دومين خاص"],
                ["analytics", "إحصائيات متقدمة"],
                ["allTemplates", "كل القوالب"],
                ["searchIndexing", "ظهور الصفحات في بحث جوجل"],
              ] as const
            ).map(([k, l]) => (
              <label key={k} className="flex items-center gap-2">
                <input type="checkbox" name={k} />
                {l}
              </label>
            ))}
          </div>
          <button className="btn btn-primary sm:col-span-2 lg:col-span-3" disabled={busy}>
            <Icon name="plus" size={15} />
            إضافة الباقة
          </button>
        </form>
      )}
    </div>
  );
}

/* ====================== payment & contact settings ================ */

export function PaymentContactSettings({
  vodafone,
  activation,
  maintenance,
  telegramAlertsReady,
  run,
  busy,
}: {
  vodafone: { enabled: boolean; number: string; holderName: string; whatsapp: string; instructions: string };
  activation: { contact: string; enabled: boolean; message: string };
  maintenance: { enabled: boolean; message: string };
  telegramAlertsReady: boolean;
  run: Run;
  busy: boolean;
}) {
  const [vf, setVf] = useState(vodafone);
  const [act, setAct] = useState(activation);
  const [mt, setMt] = useState(maintenance);

  const waPreview = act.contact ? toWaNumber(act.contact) : "";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* vodafone cash */}
      <section className="border border-rule bg-surface p-5">
        <div className="flex items-center gap-3">
          <Icon name="phone" size={16} className="text-accent" />
          <h3 className="text-[14px] font-bold">الدفع عبر فودافون كاش</h3>
        </div>
        <label className="mt-4 flex items-center gap-2 text-[13px] font-semibold">
          <input
            type="checkbox"
            checked={vf.enabled}
            onChange={(e) => setVf({ ...vf, enabled: e.target.checked })}
          />
          تفعيل الدفع عبر فودافون كاش للمستخدمين
        </label>
        <div className="mt-4 space-y-3">
          <label className="block text-[12px] font-bold">
            رقم المحفظة (يستقبل التحويلات)
            <input
              className="field mt-1.5"
              dir="ltr"
              inputMode="numeric"
              placeholder="01012345678"
              value={vf.number}
              onChange={(e) => setVf({ ...vf, number: e.target.value.replace(/[^\d+]/g, "").slice(0, 15) })}
            />
          </label>
          <label className="block text-[12px] font-bold">
            اسم صاحب المحفظة (اختياري)
            <input
              className="field mt-1.5"
              value={vf.holderName}
              maxLength={80}
              onChange={(e) => setVf({ ...vf, holderName: e.target.value })}
            />
          </label>
          <label className="block text-[12px] font-bold">
            رقم واتساب لاستلام الإيصالات (اختياري — الافتراضي رقم المحفظة)
            <input
              className="field mt-1.5"
              dir="ltr"
              inputMode="numeric"
              value={vf.whatsapp}
              onChange={(e) => setVf({ ...vf, whatsapp: e.target.value.replace(/[^\d+]/g, "").slice(0, 15) })}
            />
          </label>
          <label className="block text-[12px] font-bold">
            تعليمات تظهر للمستخدم
            <textarea
              className="field mt-1.5"
              rows={4}
              maxLength={600}
              value={vf.instructions}
              onChange={(e) => setVf({ ...vf, instructions: e.target.value })}
            />
          </label>
        </div>
        <button
          type="button"
          className="btn btn-primary mt-4 !py-2 text-[12px]"
          disabled={busy}
          onClick={() => run(() => saveSettingsAction({ key: "vodafone_cash", value: vf }))}
        >
          حفظ إعدادات فودافون كاش
        </button>
      </section>

      {/* whatsapp activation */}
      <section className="border border-rule bg-surface p-5">
        <div className="flex items-center gap-3">
          <Icon name="whatsapp" size={16} className="text-accent" />
          <h3 className="text-[14px] font-bold">التواصل والتفعيل عبر واتساب</h3>
        </div>
        <div className="mt-4 space-y-3">
          <label className="block text-[12px] font-bold">
            رقم واتساب الإدارة
            <input
              className="field mt-1.5"
              dir="ltr"
              inputMode="numeric"
              placeholder="01012345678"
              value={act.contact}
              onChange={(e) => setAct({ ...act, contact: e.target.value.replace(/[^\d+]/g, "").slice(0, 15) })}
            />
          </label>
          <label className="block text-[12px] font-bold">
            نص الرسالة الجاهزة
            <textarea
              className="field mt-1.5"
              rows={4}
              maxLength={500}
              value={act.message}
              onChange={(e) => setAct({ ...act, message: e.target.value })}
            />
          </label>
          <p className="text-[11.5px] leading-6 text-ink-3">
            استخدم <code dir="ltr">{"{REQUEST_ID}"}</code> لرقم الطلب و<code dir="ltr">{"{USERNAME}"}</code> لاسم المستخدم.
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary !py-2 text-[12px]"
            disabled={busy}
            onClick={() =>
              run(() =>
                saveSettingsAction({
                  key: "manual_activation",
                  value: { enabled: true, channel: "whatsapp", contact: act.contact, message: act.message },
                })
              )
            }
          >
            حفظ إعدادات واتساب
          </button>
          {waPreview && (
            <a className="btn btn-ghost !py-2 text-[12px]" href={waLink(waPreview, "تجربة")} target="_blank" rel="noopener noreferrer">
              تجربة الرابط
            </a>
          )}
        </div>
      </section>

      {/* maintenance */}
      <section className="border border-rule bg-surface p-5">
        <div className="flex items-center gap-3">
          <Icon name="alert" size={16} className="text-brass" />
          <h3 className="text-[14px] font-bold">وضع الصيانة</h3>
        </div>
        <p className="mt-3 text-[12px] leading-7 text-ink-2">
          عند التفعيل تُغلق الصفحات العامة للزوّار ويتوقف التسجيل الجديد. تسجيل الدخول ولوحة الإدارة
          يبقيان متاحين.
        </p>
        <label className="mt-4 flex items-center gap-2 text-[13px] font-semibold">
          <input type="checkbox" checked={mt.enabled} onChange={(e) => setMt({ ...mt, enabled: e.target.checked })} />
          تفعيل وضع الصيانة
        </label>
        <label className="mt-3 block text-[12px] font-bold">
          الرسالة المعروضة
          <input
            className="field mt-1.5"
            maxLength={300}
            value={mt.message}
            onChange={(e) => setMt({ ...mt, message: e.target.value })}
          />
        </label>
        <button
          type="button"
          className="btn btn-primary mt-4 !py-2 text-[12px]"
          disabled={busy}
          onClick={() => {
            if (mt.enabled && !confirm("سيتم إغلاق الصفحات العامة للزوّار الآن. متأكد؟")) return;
            run(() => saveSettingsAction({ key: "maintenance", value: mt }));
          }}
        >
          حفظ
        </button>
      </section>

      {/* telegram alerts */}
      <section className="border border-rule bg-surface p-5">
        <div className="flex items-center gap-3">
          <Icon name="telegram" size={16} className="text-accent" />
          <h3 className="text-[14px] font-bold">تنبيهات تيليجرام للإدارة</h3>
        </div>
        <p className="mt-3 flex items-center gap-2 text-[13px] font-semibold">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: telegramAlertsReady ? "var(--accent)" : "var(--ink-3)" }}
          />
          {telegramAlertsReady ? "مفعّلة" : "غير مفعّلة"}
        </p>
        <p className="mt-3 text-[12px] leading-7 text-ink-2">
          تصلك رسالة عند: طلب تفعيل جديد، طلب اشتراك، تأكيد تحويل فودافون كاش، أو بلاغ جديد.
          لتفعيلها أضف في متغيّرات البيئة (Vercel):
        </p>
        <ul className="mt-2 space-y-1 text-[12px] text-ink-2">
          <li>
            <code dir="ltr">TELEGRAM_BOT_TOKEN</code>
          </li>
          <li>
            <code dir="ltr">TELEGRAM_ADMIN_CHAT_ID</code> — رقم محادثتك مع البوت.
          </li>
        </ul>
      </section>
    </div>
  );
}

/* =========================== announcements ======================= */

export function AnnouncementsTab({
  announcements,
  planOptions,
  run,
  busy,
}: {
  announcements: AdminAnnouncement[];
  planOptions: { slug: string; nameAr: string }[];
  run: Run;
  busy: boolean;
}) {
  const audienceLabel = (a: string) =>
    a === "all"
      ? "كل المستخدمين"
      : a === "verified"
        ? "المفعّلون"
        : a === "unverified"
          ? "غير المفعّلين"
          : a.startsWith("plan:")
            ? `باقة ${planOptions.find((p) => p.slug === a.slice(5))?.nameAr ?? a.slice(5)}`
            : a;

  return (
    <div className="mt-8 space-y-8">
      <form
        className="space-y-4 border border-rule bg-surface p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          if (!confirm("إرسال الإعلان لجميع المستهدفين الآن؟")) return;
          run(
            () =>
              sendAnnouncementAction({
                title: String(fd.get("title") ?? ""),
                body: String(fd.get("body") ?? ""),
                audience: String(fd.get("audience") ?? "all"),
                href: String(fd.get("href") ?? "") || undefined,
              }),
            (res) => {
              if (!res.error) form.reset();
            }
          );
        }}
      >
        <div className="flex items-center gap-3">
          <Icon name="bell" size={16} className="text-accent" />
          <h3 className="text-[14px] font-bold">إعلان جديد</h3>
        </div>
        <label className="block text-[12px] font-bold">
          العنوان
          <input name="title" className="field mt-1.5" maxLength={120} required />
        </label>
        <label className="block text-[12px] font-bold">
          النص (اختياري)
          <textarea name="body" className="field mt-1.5" rows={3} maxLength={600} />
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-[12px] font-bold">
            الجمهور
            <select name="audience" className="field mt-1.5" defaultValue="all">
              <option value="all">كل المستخدمين</option>
              <option value="verified">المفعّلون فقط</option>
              <option value="unverified">غير المفعّلين</option>
              {planOptions.map((p) => (
                <option key={p.slug} value={`plan:${p.slug}`}>
                  مشتركو باقة {p.nameAr}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[12px] font-bold">
            رابط عند الضغط (اختياري)
            <input name="href" className="field mt-1.5" dir="ltr" placeholder="/dashboard/billing" />
          </label>
        </div>
        <button className="btn btn-primary" disabled={busy}>
          <Icon name="send" size={15} />
          إرسال الإعلان
        </button>
        <p className="text-[11.5px] leading-6 text-ink-3">
          يظهر الإعلان في إشعارات كل مستخدم مستهدف. لا يُرسل أي بريد أو رسالة خارج المنصة.
        </p>
      </form>

      <section className="border border-rule bg-surface">
        <div className="border-b border-rule px-5 py-4">
          <h3 className="text-[14px] font-bold">الإعلانات السابقة</h3>
        </div>
        {announcements.length === 0 ? (
          <p className="px-5 py-5 text-[12.5px] text-ink-3">لم يُرسل أي إعلان بعد.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {announcements.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3 text-[12.5px]">
                <span className="min-w-0 flex-1 basis-48 truncate font-semibold">{a.title}</span>
                <span className="text-ink-3">{audienceLabel(a.audience)}</span>
                <span className="num text-ink-3">{a.recipients} مستلم</span>
                <span className="text-ink-3">{dateAr(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
