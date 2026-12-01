import Link from "next/link";
import { FolioMark, Icon, IconName } from "./icons";

/**
 * Shared shell for signup / login: an asymmetric split with the
 * letterpress still-life on one side and the form on warm paper.
 */
export function AuthShell({
  eyebrow,
  title,
  lead,
  children,
  aside,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  children: React.ReactNode;
  aside?: { title: string; items: { icon: IconName; text: string }[] };
}) {
  return (
    <div className="min-h-dvh bg-surface">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 lg:grid-cols-[5fr_7fr]">
        {/* form column */}
        <div className="flex min-h-dvh min-w-0 flex-col px-6 py-8 sm:px-12">
          <header className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-3">
              <FolioMark size={32} />
              <span className="display text-xl font-bold">FOLIO</span>
            </Link>
            <Link href="/" className="link-ink text-[13px]">
              العودة للرئيسية
            </Link>
          </header>

          {/* mobile / tablet banner — the side image is desktop-only */}
          <div className="relative mt-6 h-36 w-full overflow-hidden border border-rule sm:h-44 lg:hidden">
            <img
              src="/images/hero.jpg"
              alt=""
              loading="eager"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ filter: "saturate(0.9)" }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(22,19,17,0.15), rgba(22,19,17,0.82))",
              }}
            />
            <p className="display absolute bottom-4 start-5 text-[1.6rem] font-bold leading-[1.1] text-white">
              صفحة واحدة تكفيك.
            </p>
          </div>

          <div className="flex flex-1 items-center py-8 sm:py-12">
            <div className="w-full max-w-[440px]">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-accent" />
                <span className="label text-accent">{eyebrow}</span>
              </div>
              <h1 className="display mt-5 text-[2.35rem] font-bold leading-[1.06]">
                {title}
              </h1>
              <p className="mt-4 text-[15.5px] leading-8 text-ink-2">{lead}</p>
              <hr className="rule my-8" />
              {children}
            </div>
          </div>
        </div>

        {/* material column */}
        <aside className="relative hidden overflow-hidden border-s border-rule lg:block">
          <img
            src="/images/hero.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ filter: "saturate(0.9)" }}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(22,19,17,0.35), rgba(22,19,17,0.88))",
            }}
          />
          <div className="relative flex h-full flex-col justify-end p-12">
            <p className="label text-white/70">لماذا FOLIO</p>
            <p className="display mt-5 text-[2.4rem] font-bold leading-[1.1] text-white">
              صفحة واحدة
              <br />
              تكفيك.
            </p>
            <hr className="my-8 border-white/25" />
            <ul className="space-y-5">
              {(aside?.items ?? [
                { icon: "layers", text: "قوالب حقيقية بتخطيطات مختلفة، لا ألوان متكررة." },
                { icon: "shield", text: "خصوصيتك تحت سيطرتك: لا يُنشر شيء دون اختيارك." },
                { icon: "chart", text: "إحصائيات مجمّعة تحترم بيانات زوّارك." },
              ]).map((it) => (
                <li key={it.text} className="flex items-start gap-4">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border border-white/30 text-white">
                    <Icon name={it.icon} size={17} />
                  </span>
                  <p className="text-[14.5px] leading-8 text-white/85">{it.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
