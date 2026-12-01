import Link from "next/link";
import { FolioMark } from "./icons";

/**
 * The FOLIO credit footer.
 * Rendered as real, safe HTML — never injected through an HTML string.
 * It appears at the bottom of every published page (and in preview),
 * and picks up the page's accent so it belongs to the chosen template.
 */
export function FolioFooter({
  accent = "#d2452b",
  tone = "light",
  compact = false,
}: {
  accent?: string;
  tone?: "light" | "dark";
  compact?: boolean;
}) {
  const dark = tone === "dark";
  const bg = dark ? "#12100d" : "#f4efe6";
  const fg = dark ? "#f4efe6" : "#161311";
  const muted = dark ? "#9a8b7b" : "#7a6c60";

  return (
    <footer
      className="w-full"
      style={{
        background: bg,
        color: fg,
        borderTop: `1px solid ${dark ? "#3b3129" : "#d9cebd"}`,
      }}
    >
      <div
        className={`mx-auto flex w-full max-w-6xl flex-col gap-3 px-5 ${
          compact ? "py-5" : "py-7"
        } sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="flex items-center gap-3">
          <FolioMark size={26} />
          <div className="leading-tight">
            <p className="text-[13px] font-bold" style={{ color: fg }}>
              Powered by FOLIO
            </p>
            <p className="text-[11px]" style={{ color: muted }}>
              مساحتك الرقمية، بطريقتك.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start gap-1 sm:items-end">
          <p className="text-[12px]" style={{ color: muted, direction: "ltr" }}>
            © {new Date().getFullYear()} FOLIO. All rights reserved.
          </p>
          <p
            className="text-[12.5px] font-semibold"
            style={{ direction: "ltr" }}
          >
            Developed by{" "}
            <span style={{ color: accent, fontWeight: 800 }}>EL-sayed Hasan</span>
            <sup style={{ fontSize: "0.62em", verticalAlign: "super" }}>™</sup>
          </p>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="h-[3px] w-full"
        style={{
          background: `linear-gradient(90deg, ${accent} 0 33%, var(--brass, #b8912f) 33% 40%, ${accent} 40% 100%)`,
        }}
      />
    </footer>
  );
}

/** Marketing chrome footer (dashboard + site shell). */
export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-surface">
      <div className="mx-auto grid grid-cols-1 w-full max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <FolioMark size={38} />
            <div>
              <p className="display text-2xl font-bold">FOLIO</p>
              <p className="label text-ink-3">Personal page platform</p>
            </div>
          </div>
          <p className="mt-5 max-w-xs text-[15px] leading-8 text-ink-2">
            مساحتك الرقمية، بطريقتك. أنشئ صفحة شخصية مستقلة، صمّمها كما تشاء،
            وانشرها برابط خاص بك — دون أي خبرة برمجية.
          </p>
        </div>

        <FooterCol
          title="المنصة"
          links={[
            { href: "/#templates", label: "القوالب" },
            { href: "/#blocks", label: "البلوكات" },
            { href: "/#pricing", label: "الباقات" },
            { href: "/#inspiration", label: "معرض الإلهام" },
          ]}
        />
        <FooterCol
          title="الحساب"
          links={[
            { href: "/signup", label: "إنشاء حساب" },
            { href: "/login", label: "تسجيل الدخول" },
            { href: "/dashboard", label: "لوحة التحكم" },
            { href: "/dashboard/billing", label: "الاشتراك والدفع" },
          ]}
        />
        <FooterCol
          title="قانوني"
          links={[
            { href: "/privacy", label: "سياسة الخصوصية" },
            { href: "/terms", label: "شروط الاستخدام" },
            { href: "/privacy#deletion", label: "سياسة حذف الحساب" },
          ]}
        />
      </div>

      <div className="border-t border-rule">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-6 py-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-ink-2" dir="ltr">
            © {new Date().getFullYear()} FOLIO — Powered by FOLIO. All rights
            reserved.
          </p>
          <p className="text-[13px] text-ink-2" dir="ltr">
            Developed by{" "}
            <strong className="text-accent">EL-sayed Hasan</strong>
            <sup>™</sup>
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div>
      <p className="label mb-4 text-ink-3">{title}</p>
      <ul className="space-y-2.5">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="text-[15px] text-ink-2 transition-colors hover:text-accent"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
