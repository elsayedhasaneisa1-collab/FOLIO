import Link from "next/link";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { notifications, pages, verificationRequests } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { Icon, FolioMark, type IconName } from "@/components/icons";
import { LogoutButton, ThemeToggle } from "@/components/dashboard/misc";
import { GuideTour } from "@/components/dashboard/guide-tour";

export const dynamic = "force-dynamic";

type NavItem = { href: string; label: string; icon: IconName; tour: string };

const NAV: NavItem[] = [
  { href: "/dashboard", label: "نظرة عامة", icon: "grid", tour: "nav-overview" },
  { href: "/studio", label: "محرر الصفحات", icon: "layers", tour: "nav-studio" },
  { href: "/dashboard/inbox", label: "الرسائل والأسئلة", icon: "mail", tour: "nav-inbox" },
  { href: "/dashboard/account", label: "الحساب والتفعيل", icon: "user", tour: "nav-account" },
  { href: "/dashboard/billing", label: "الباقات والدفع", icon: "chart", tour: "nav-billing" },
  { href: "/dashboard/telegram", label: "بوت التحكم", icon: "telegram", tour: "nav-telegram" },
];

/** "شرح النظام" — regular users only. */
const GUIDE_NAV: NavItem = {
  href: "/dashboard/guide",
  label: "شرح النظام",
  icon: "info",
  tour: "nav-guide",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const pageRows = await db
    .select({ id: pages.id, slug: pages.slug, visibility: pages.visibility })
    .from(pages)
    .where(eq(pages.userId, user.id))
    .limit(1);
  const page = pageRows[0];

  const unreadRows = await db.execute<{ n: string }>(
    sql`SELECT count(*)::text AS n FROM notifications
        WHERE user_id = ${user.id} AND read_at IS NULL AND dismissed_at IS NULL`
  );
  const unread = Number(unreadRows.rows?.[0]?.n ?? 0);

  const reqRows = await db
    .select({ status: verificationRequests.status, method: verificationRequests.method })
    .from(verificationRequests)
    .where(eq(verificationRequests.userId, user.id))
    .limit(1);

  const statusLabel: Record<string, { text: string; tone: string }> = {
    unverified: { text: "غير مفعّل", tone: "var(--accent)" },
    pending: { text: "قيد المراجعة", tone: "var(--brass)" },
    verified: { text: "مفعّل", tone: "var(--accent)" },
    rejected: { text: "مرفوض", tone: "var(--accent-deep)" },
  };
  const st = statusLabel[user.status] ?? statusLabel.unverified;
  const isRegularUser = user.role === "user";
  const navItems = isRegularUser ? [...NAV, GUIDE_NAV] : NAV;

  return (
    <div className="flex min-h-dvh bg-surface">
      {/* side rail */}
      <aside className="sticky top-0 hidden h-dvh w-[268px] shrink-0 flex-col border-s border-rule bg-surface-2 lg:flex">
        <div className="flex items-center gap-3 px-6 py-6">
          <FolioMark size={32} />
          <div>
            <p className="display text-lg font-bold leading-none">FOLIO</p>
            <p className="label mt-1 text-ink-3">لوحة التحكم</p>
          </div>
        </div>

        <nav className="flex-1 px-3">
          <ul className="space-y-1">
            {navItems.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  data-tour={n.tour}
                  className="flex items-center gap-3 px-3 py-2.5 text-[14px] text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                >
                  <Icon name={n.icon} size={17} />
                  {n.label}
                  {n.href === "/dashboard/inbox" && unread > 0 && (
                    <span className="num ms-auto bg-accent px-1.5 py-0.5 text-[10px] text-accent-ink">
                      {unread}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>

          {(user.role === "admin" || user.role === "moderator") && (
            <>
              <hr className="rule my-5" />
              <Link
                href="/admin"
                className="flex items-center gap-3 px-3 py-2.5 text-[14px] text-accent"
              >
                <Icon name="shield" size={17} />
                لوحة الإدارة
              </Link>
            </>
          )}
        </nav>

        <div className="border-t border-rule p-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center border border-rule text-[14px] font-bold"
              aria-hidden="true"
            >
              {user.name.slice(0, 1)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold">{user.name}</p>
              <p className="num truncate text-[11px] text-ink-3" dir="ltr">
                @{user.username}
              </p>
            </div>
            <ThemeToggle />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <span
              className="flex items-center gap-1.5 text-[11px] font-semibold"
              style={{ color: st.tone }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: st.tone }}
              />
              {st.text}
            </span>
            <LogoutButton />
          </div>
        </div>
      </aside>

      {/* mobile top bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 lg:hidden">
        <header className="flex items-center gap-3 border-b border-rule bg-surface-2 px-5 py-3">
          <Link href="/" className="flex items-center gap-2">
            <FolioMark size={26} />
            <span className="display font-bold">FOLIO</span>
          </Link>
          <div className="ms-auto flex items-center gap-2">
            <span
              className="flex items-center gap-1.5 text-[11px] font-semibold"
              style={{ color: st.tone }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: st.tone }}
              />
              {st.text}
            </span>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </header>

        <nav className="no-bar flex gap-1 overflow-x-auto border-b border-rule bg-surface-2 px-4 py-2">
          {navItems.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              data-tour={n.tour}
              className="flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2 text-[12.5px] text-ink-2"
            >
              <Icon name={n.icon} size={15} />
              {n.label}
            </Link>
          ))}
          {(user.role === "admin" || user.role === "moderator") && (
            <Link
              href="/admin"
              className="flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2 text-[12.5px] text-accent"
            >
              <Icon name="shield" size={15} />
              الإدارة
            </Link>
          )}
        </nav>
        </div>

        <main className="min-w-0 flex-1">{children}</main>
        {isRegularUser && <GuideTour userId={user.id} />}
      </div>
    </div>
  );
}
