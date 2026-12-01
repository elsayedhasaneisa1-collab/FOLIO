import { desc, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { customAnswers, customQuestions, messages, notifications, pages } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { getSiteUrl } from "@/lib/site";
import { Inbox } from "@/components/dashboard/inbox";

export const dynamic = "force-dynamic";

export default async function InboxPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const pageRows = await db
    .select()
    .from(pages)
    .where(eq(pages.userId, user.id))
    .limit(1);
  const page = pageRows[0];

  const siteUrl = await getSiteUrl();

  const msgRows = page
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
        .limit(120)
    : [];

  const qRows = page
    ? await db
        .select({
          id: customQuestions.id,
          slug: customQuestions.slug,
          question: customQuestions.question,
          enabled: customQuestions.enabled,
        })
        .from(customQuestions)
        .where(eq(customQuestions.pageId, page.id))
        .orderBy(desc(customQuestions.createdAt))
        .limit(30)
    : [];

  const aRows = qRows.length
    ? await db
        .select({
          id: customAnswers.id,
          questionId: customAnswers.questionId,
          answer: customAnswers.answer,
          senderName: customAnswers.senderName,
          status: customAnswers.status,
          createdAt: customAnswers.createdAt,
        })
        .from(customAnswers)
        .where(inArray(customAnswers.questionId, qRows.map((q) => q.id)))
        .orderBy(desc(customAnswers.createdAt))
        .limit(150)
    : [];

  const notifRows = await db
    .select({
      id: notifications.id,
      category: notifications.category,
      title: notifications.title,
      body: notifications.body,
      href: notifications.href,
      readAt: notifications.readAt,
      createdAt: notifications.createdAt,
    })
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(60);

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-accent" />
        <span className="label text-accent">صندوق الرسائل</span>
      </div>
      <h1 className="display mt-4 text-[2.1rem] font-bold leading-tight">
        الرسائل والأسئلة
      </h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-8 text-ink-2">
        الرسائل لا تُنشر تلقائيًا. تقرر أنت ما يظهر في صفحتك وما يبقى خاصًا،
        ويمكنك حذف أي رسالة نهائيًا. رابط صفحتك العام:{" "}
        <span className="num text-ink" dir="ltr">
          {siteUrl}/@{page?.slug ?? ""}
        </span>
      </p>

      <hr className="rule-double my-9" />

      <Inbox
        pageId={page?.id ?? ""}
        messages={msgRows.map((m) => ({
          ...m,
          createdAt: m.createdAt.toISOString(),
        }))}
        questions={qRows.map((q) => ({
          ...q,
          answers: aRows
            .filter((a) => a.questionId === q.id)
            .map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
        }))}
        notifs={notifRows.map((n) => ({
          ...n,
          createdAt: n.createdAt.toISOString(),
          readAt: n.readAt ? n.readAt.toISOString() : null,
        }))}
        settings={{
          messagesEnabled: page?.messagesEnabled ?? true,
          anonymousMessages: page?.anonymousMessages ?? true,
        }}
      />
    </div>
  );
}
