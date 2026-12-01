import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Icon, type IconName } from "@/components/icons";
import { TourButton } from "@/components/dashboard/guide-tour";
import { GUIDE_SECTIONS } from "@/lib/guide-content";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "شرح النظام" };

export default async function GuidePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "user") redirect("/dashboard");

  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-10">
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-accent" />
        <span className="label text-accent">دليل المستخدم</span>
      </div>
      <h1 className="display mt-4 text-[2.1rem] font-bold leading-tight">شرح النظام</h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-8 text-ink-2">
        اختر الطريقة التي تناسبك: جولة تفاعلية تشرح لك النظام وأنت داخله، أو اقرأ
        الشرح الكامل هنا، أو نزّله كملف واحتفظ به.
      </p>

      <div className="mt-7 flex flex-wrap gap-3">
        <TourButton />
        <a href="/dashboard/guide/download" className="btn btn-ghost" download>
          <Icon name="download" size={16} />
          تنزيل الشرح (HTML / PDF)
        </a>
        <a href="/dashboard/guide/download?format=md" className="btn btn-ghost" download>
          <Icon name="download" size={16} />
          نسخة نصية (MD)
        </a>
      </div>

      <hr className="rule-double my-9" />

      <ol className="space-y-px bg-rule">
        {GUIDE_SECTIONS.map((s, i) => (
          <li key={s.id} className="bg-surface p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <span className="num flex h-8 w-8 shrink-0 items-center justify-center bg-ink text-[13px] font-bold text-surface">
                {i + 1}
              </span>
              <Icon name={s.icon as IconName} size={18} className="text-accent" />
              <h2 className="text-[17px] font-bold">{s.title}</h2>
            </div>
            <p className="mt-3 text-[14px] leading-8 text-ink-2">{s.summary}</p>
            <ul className="mt-3 space-y-2">
              {s.points.map((p) => (
                <li key={p} className="flex items-start gap-2.5 text-[13.5px] leading-7 text-ink-2">
                  <Icon name="check" size={14} className="mt-1.5 shrink-0 text-accent" />
                  {p}
                </li>
              ))}
            </ul>
            {s.href && (
              <a href={s.href} className="link-ink mt-4 inline-block text-[12.5px]">
                افتح هذا القسم ←
              </a>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
