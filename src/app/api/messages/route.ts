import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { customAnswers, customQuestions, messages, pages, users } from "@/db/schema";
import { ipHash } from "@/lib/auth";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { notify } from "@/lib/ops";
import { isSenderBlocked } from "@/lib/blocklist";
import { MAX_ANSWER_LENGTH, MAX_MESSAGE_LENGTH } from "@/lib/constants";

export const dynamic = "force-dynamic";

const messageSchema = z.object({
  slug: z.string().min(1).max(32),
  senderName: z.string().max(60).optional(),
  body: z.string().min(1).max(MAX_MESSAGE_LENGTH),
  anonymous: z.boolean().default(true),
});

/** Blocks like `javascript:`, `data:` and floods of outbound links. */
function isSafeBody(body: string): { ok: boolean; reason?: string } {
  if (/<\s*script|javascript:|data:text\/html|onerror\s*=/i.test(body)) {
    return { ok: false, reason: "الرسالة تحتوي على محتوى غير مسموح." };
  }
  const links = body.match(/https?:\/\//gi)?.length ?? 0;
  if (links > 5) {
    return { ok: false, reason: "الرسالة تحتوي على روابط كثيرة جدًا." };
  }
  return { ok: true };
}

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "0.0.0.0").split(",")[0].trim();
  const verdict = await rateLimit("message-send", ip);
  if (!verdict.ok) return tooMany(verdict.retryAfter);
  if (await isSenderBlocked(ip)) {
    return NextResponse.json(
      { error: "تعذّر إرسال الرسالة. حاول لاحقًا." },
      { status: 403 }
    );
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const parsed = messageSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "راجع الرسالة وحاول مرة أخرى.",
      },
      { status: 422 }
    );
  }

  const d = parsed.data;
  const safety = isSafeBody(d.body);
  if (!safety.ok) {
    return NextResponse.json({ error: safety.reason }, { status: 422 });
  }

  const rows = await db
    .select({
      id: pages.id,
      userId: pages.userId,
      messagesEnabled: pages.messagesEnabled,
      anonymousMessages: pages.anonymousMessages,
    })
    .from(pages)
    .where(
      and(
        eq(pages.slug, d.slug.toLowerCase()),
        eq(pages.visibility, "published")
      )
    )
    .limit(1);

  const page = rows[0];
  if (!page) {
    return NextResponse.json(
      { error: "الصفحة غير موجودة أو غير منشورة." },
      { status: 404 }
    );
  }
  if (!page.messagesEnabled) {
    return NextResponse.json(
      { error: "الرسائل مغلقة في هذه الصفحة حاليًا." },
      { status: 403 }
    );
  }
  const anonymous = d.anonymous;
  if (anonymous && !page.anonymousMessages) {
    return NextResponse.json(
      { error: "الرسائل المجهولة موقوفة في هذه الصفحة. اكتب اسمك للمتابعة." },
      { status: 403 }
    );
  }

  const senderName = anonymous
    ? null
    : (d.senderName?.trim().slice(0, 60) || null);

  await db.insert(messages).values({
    pageId: page.id,
    senderName,
    body: d.body.trim().slice(0, MAX_MESSAGE_LENGTH),
    isAnonymous: anonymous,
    status: "new",
    ipHash: ipHash(ip),
  });

  await notify({
    userId: page.userId,
    category: "messages",
    title: anonymous ? "رسالة جديدة مجهولة" : `رسالة جديدة من ${senderName ?? "زائر"}`,
    body: d.body.trim().slice(0, 120),
    href: "/dashboard/inbox",
  });

  // Optional control-bot notification. This uses a separate bot token and
  // the verified Telegram chat id; failure never blocks message delivery.
  const controlToken = process.env.TELEGRAM_CONTROL_BOT_TOKEN?.trim();
  if (controlToken) {
    try {
      const recipient = await db.select({ chatId: users.telegramChatId })
        .from(users).where(eq(users.id, page.userId)).limit(1);
      const chatId = recipient[0]?.chatId;
      if (chatId) {
        await fetch(`https://api.telegram.org/bot${controlToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: chatId,
            text: `🔔 رسالة جديدة على FOLIO\nمن: ${anonymous ? "زائر مجهول" : senderName || "زائر"}\n\n${d.body.trim().slice(0, 700)}\n\nافتح صندوق الوارد: /dashboard/inbox`,
          }),
          signal: AbortSignal.timeout(3500),
        });
      }
    } catch {
      /* Telegram is best-effort; never fail the contact form. */
    }
  }

  return NextResponse.json({
    ok: true,
    message: "تم إرسال رسالتك. ستظهر لصاحب الصفحة بعد مراجعته.",
  });
}

/* ------------------- custom question answers -------------------- */

const answerSchema = z.object({
  q: z.string().min(1).max(24),
  senderName: z.string().max(60).optional(),
  answer: z.string().min(1).max(MAX_ANSWER_LENGTH),
});

export async function PUT(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "0.0.0.0").split(",")[0].trim();
  const verdict = await rateLimit("answer-send", ip);
  if (!verdict.ok) return tooMany(verdict.retryAfter);
  if (await isSenderBlocked(ip)) {
    return NextResponse.json(
      { error: "تعذّر إرسال الإجابة. حاول لاحقًا." },
      { status: 403 }
    );
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 });
  }

  const parsed = answerSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "راجع إجابتك وحاول مرة أخرى." }, { status: 422 });
  }
  const d = parsed.data;
  const safety = isSafeBody(d.answer);
  if (!safety.ok) {
    return NextResponse.json({ error: safety.reason }, { status: 422 });
  }

  const rows = await db
    .select({
      id: customQuestions.id,
      pageId: customQuestions.pageId,
      userId: pages.userId,
    })
    .from(customQuestions)
    .innerJoin(pages, eq(pages.id, customQuestions.pageId))
    .where(
      and(
        eq(customQuestions.slug, d.q.toLowerCase()),
        eq(customQuestions.enabled, true),
        eq(pages.visibility, "published")
      )
    )
    .limit(1);

  const q = rows[0];
  if (!q) {
    return NextResponse.json({ error: "السؤال غير موجود." }, { status: 404 });
  }

  await db.insert(customAnswers).values({
    questionId: q.id,
    pageId: q.pageId,
    senderName: d.senderName?.trim().slice(0, 60) || null,
    answer: d.answer.trim().slice(0, MAX_ANSWER_LENGTH),
  });

  await notify({
    userId: q.userId,
    category: "messages",
    title: "إجابة جديدة على سؤالك",
    body: d.answer.trim().slice(0, 120),
    href: "/dashboard/inbox",
    dedupeKey: `answer:${q.id}:${Date.now()}`,
  });

  return NextResponse.json({ ok: true, message: "تم إرسال إجابتك." });
}


