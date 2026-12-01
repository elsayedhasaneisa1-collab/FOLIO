import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Icon, FolioMark } from "@/components/icons";
import { LogoutButton, ThemeToggle } from "@/components/dashboard/misc";

export const dynamic = "force-dynamic";

/** Admin chrome. Access is decided by the database role on every request. */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin" && user.role !== "moderator") redirect("/dashboard");

  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-40 border-b border-rule bg-surface-2">
        <div className="mx-auto flex w-full max-w-7xl items-center gap-5 px-6 py-4">
          <Link href="/admin" className="flex items-center gap-3">
            <FolioMark size={30} />
            <div>
              <p className="display text-[17px] font-bold leading-none">
                FOLIO Admin
              </p>
              <p className="label mt-1 text-ink-3">{user.role === "moderator" ? "لوحة المشرف" : "لوحة الإدارة"}</p>
            </div>
          </Link>

          <nav className="ms-auto flex items-center gap-2">
            <Link href="/dashboard" className="btn btn-ghost !py-2 text-[12.5px]">
              <Icon name="grid" size={15} />
              لوحة التحكم
            </Link>
            <ThemeToggle />
            <LogoutButton />
          </nav>
        </div>
        <div
          aria-hidden="true"
          className="h-[3px] w-full"
          style={{
            background:
              "linear-gradient(90deg, var(--accent) 0 22%, var(--brass) 22% 26%, var(--accent) 26% 100%)",
          }}
        />
      </header>

      <main className="mx-auto w-full max-w-7xl px-6 py-10">{children}</main>
    </div>
  );
}
