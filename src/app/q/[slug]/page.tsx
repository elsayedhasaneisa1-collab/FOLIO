import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { customQuestions, pages } from "@/db/schema";
import { AnswerForm } from "@/components/page-share";
import { FolioFooter } from "@/components/site-footer";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: "سؤال مخصص · FOLIO",
    description: "أرسل إجابتك على سؤال مخصص من صفحة شخصية على FOLIO.",
    robots: { index: false },
  };
  void slug;
}

export default async function QuestionPage({ params }: Params) {
  const { slug } = await params;
  const rows = await db
    .select({
      question: customQuestions.question,
      enabled: customQuestions.enabled,
      pageId: customQuestions.pageId,
      ownerName: pages.title,
      visibility: pages.visibility,
    })
    .from(customQuestions)
    .innerJoin(pages, eq(pages.id, customQuestions.pageId))
    .where(eq(customQuestions.slug, slug.toLowerCase()))
    .limit(1);

  const q = rows[0];
  if (!q || !q.enabled || q.visibility !== "published") notFound();

  const published = await db
    .select({ id: pages.id })
    .from(pages)
    .where(and(eq(pages.id, q.pageId), eq(pages.visibility, "published")))
    .limit(1);
  if (!published[0]) notFound();

  return (
    <main className="min-h-dvh bg-surface">
      <div className="mx-auto w-full max-w-2xl px-6 py-20">
        <div className="flex items-center gap-3">
          <span className="h-px w-10 bg-accent" />
          <span className="label text-accent">سؤال من صفحة شخصية</span>
        </div>

        <h1 className="display mt-7 text-[2.3rem] font-bold leading-[1.12]">
          {q.question}
        </h1>
        <p className="mt-5 text-[16px] leading-9 text-ink-2">
          إجابتك تصل إلى صاحب الصفحة فقط، ولا تُنشر إلا بموافقته الصريحة.
        </p>

        <hr className="rule my-10" />

        <AnswerForm slug={slug.toLowerCase()} />

        <p className="mt-8 text-[12px] leading-7 text-ink-3">
          لا تكتب بيانات حسّاسة مثل كلمات السر أو أرقام البطاقات. لمزيد من التفاصيل
          راجع{" "}
          <a href="/privacy" className="link-ink">
            سياسة الخصوصية
          </a>
          .
        </p>

        <div className="mt-12 flex items-start gap-3 border border-rule p-5">
          <Icon name="shield" size={18} className="mt-1 text-accent" />
          <p className="text-[13px] leading-7 text-ink-2">
            هذه الصفحة محمية بحدود إرسال وفلترة للمحتوى الضار. أي إساءة يمكن
            الإبلاغ عنها من لوحة صاحب الصفحة.
          </p>
        </div>
      </div>
      <FolioFooter />
    </main>
  );
}
