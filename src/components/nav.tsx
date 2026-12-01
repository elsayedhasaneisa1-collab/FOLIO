"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useTheme } from "./theme-provider";
import { FolioMark, Icon } from "./icons";

export function Nav({
  user,
}: {
  user?: { name: string; username: string; role: string } | null;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { theme, toggle } = useTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const links = [
    { href: "/#templates", label: "القوالب" },
    { href: "/#blocks", label: "البلوكات" },
    { href: "/#how", label: "كيف تعمل" },
    { href: "/#pricing", label: "الباقات" },
    { href: "/#inspiration", label: "الإلهام" },
  ];

  return (
    <header
      className={`sticky top-0 z-50 transition-colors duration-300 ${
        scrolled
          ? "border-b border-rule bg-surface/92 backdrop-blur-md"
          : "border-b border-transparent"
      }`}
    >
      <div className="mx-auto flex h-[70px] w-full max-w-7xl items-center gap-6 px-6">
        <Link href="/" className="flex items-center gap-3">
          <FolioMark size={34} />
          <span className="display text-2xl font-bold tracking-tight">FOLIO</span>
        </Link>

        <nav className="mr-auto hidden items-center gap-8 lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="relative text-[15px] font-medium text-ink-2 transition-colors hover:text-ink"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="mr-auto flex items-center gap-2 lg:mr-0">
          <button
            onClick={toggle}
            className="flex h-10 w-10 items-center justify-center border border-rule text-ink-2 transition-colors hover:border-ink hover:text-ink"
            aria-label={theme === "dark" ? "الوضع الفاتح" : "الوضع الداكن"}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
          </button>

          {user ? (
            <Link href="/dashboard" className="btn btn-primary">
              لوحة التحكم
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="btn btn-ghost hidden sm:inline-flex"
              >
                دخول
              </Link>
              <Link href="/signup" className="btn btn-primary">
                ابدأ مجانًا
              </Link>
            </>
          )}

          <button
            className="flex h-10 w-10 items-center justify-center border border-rule lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="القائمة"
            aria-expanded={open}
          >
            <Icon name={open ? "x" : "menu"} size={18} />
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-rule bg-surface px-6 py-5 lg:hidden">
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block py-2.5 text-[16px] text-ink-2"
                >
                  {l.label}
                </Link>
              </li>
            ))}
            {!user && (
              <li className="pt-2">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="block py-2.5 text-[16px] text-ink-2"
                >
                  تسجيل الدخول
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}
    </header>
  );
}
