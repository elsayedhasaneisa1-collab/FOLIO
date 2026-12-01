import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { analyticsCounters, analyticsDaily, messages, pages, users, verificationRequests } from "@/db/schema";
import { notify, writeAudit } from "@/lib/ops";
import { alertAdmins } from "@/lib/alerts";
import { TEMPLATE_PRESETS } from "@/lib/templates";
import { designSchema, emptyDesign, type Design } from "@/lib/design";

export const dynamic = "force-dynamic";

/**
 * Telegram bot webhook.
 *
 * Design notes (security):
 * - Requests are accepted only when the secret token header matches
 *   TELEGRAM_WEBHOOK_SECRET. Without it the route returns 401.
 * - A /start message activates an account ONLY when the payload carries a
 *   single-use code that exists, belongs to a pending request, and has not
 *   expired or been used before.
 * - Any other message is ignored. We never treat an arbitrary inbound
 *   message as proof of identity.
 * - No bot token, phone number or password is ever echoed or logged.
 */
export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const provided = req.headers.get("x-telegram-bot-api-secret-token");
  const controlSecret = process.env.TELEGRAM_CONTROL_WEBHOOK_SECRET?.trim();
  if (controlSecret && provided === controlSecret) {
    const controlToken = process.env.TELEGRAM_CONTROL_BOT_TOKEN?.trim();
    if (!controlToken) return NextResponse.json({ ok: false }, { status: 503 });
    let controlUpdate: { message?: { chat?: { id?: number }; text?: string } };
    try { controlUpdate = await req.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
    const chatId = controlUpdate.message?.chat?.id;
    const text = controlUpdate.message?.text?.trim() ?? "";
    if (!chatId) return NextResponse.json({ ok: true, ignored: true });
    const owner = await db.select({ id: users.id, name: users.name, username: users.username })
      .from(users).where(and(eq(users.telegramChatId, chatId), eq(users.status, "verified"))).limit(1);
    const send = async (message: string, extra?: Record<string, unknown>) => {
      try { await fetch(`https://api.telegram.org/bot${controlToken}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: chatId, text: message, ...extra }), signal: AbortSignal.timeout(4000) }); } catch { /* best effort */ }
    };
    if (!owner[0]) {
      await send("أهلًا بك في بوت FOLIO للتحكم والإشعارات. لربط الحساب، سجّل الدخول إلى FOLIO وفعّل حسابك من خلال بوت التحقق أولًا، ثم ابدأ هذا البوت بنفس حساب تليجرام.");
      return NextResponse.json({ ok: true, unlinked: true });
    }
    const command = text.split(/\s+/)[0]?.replace(/@\w+$/, "")?.toLowerCase() ?? "";
    const argument = text.includes(" ") ? text.slice(text.indexOf(" ") + 1).trim() : "";
    const ownedPages = await db.select({ id: pages.id, slug: pages.slug, title: pages.title, tagline: pages.tagline, visibility: pages.visibility, design: pages.design })
      .from(pages).where(eq(pages.userId, owner[0].id)).limit(10);
    const firstPage = ownedPages[0];
    const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://folio-space-kohl.vercel.app";
    const help = "أوامر بوت FOLIO:\n/page — رابط صفحاتك\n/stats — إحصائيات آخر 7 أيام\n/messages — آخر الرسائل الواردة\n/name اسم جديد — تعديل عنوان أول صفحة\n/bio نبذة جديدة — تعديل نبذة أول صفحة\n/templates — عرض القوالب المتاحة\n/template slug — تغيير قالب أول صفحة\n/menu — القائمة";
    if (["/start", "/menu"].includes(command)) {
      await send(`أهلًا ${owner[0].name} 👋\nحسابك @${owner[0].username} مرتبط بـ FOLIO.\n\n${help}`);
    } else if (command === "/page") {
      await send(ownedPages.length ? ownedPages.map(p => `${p.title}: ${base}/@${p.slug} (${p.visibility === "published" ? "منشورة" : "مسودة"})`).join("\n") : "لا توجد صفحات مرتبطة بحسابك بعد.");
    } else if (command === "/name" || command === "/bio") {
      if (!argument) {
        await send(command === "/name" ? "اكتب الاسم بعد الأمر، مثل: /name أحمد حسن" : "اكتب النبذة بعد الأمر، مثل: /bio مصمم جرافيك ومطور واجهات");
      } else if (!firstPage) {
        await send("لا توجد صفحة مرتبطة بحسابك لتعديلها.");
      } else {
        const value = argument.slice(0, command === "/name" ? 90 : 140);
        await db.update(pages).set(command === "/name" ? { title: value, updatedAt: new Date() } : { tagline: value, updatedAt: new Date() }).where(and(eq(pages.id, firstPage.id), eq(pages.userId, owner[0].id)));
        await send(command === "/name" ? `تم تحديث عنوان صفحتك إلى: ${value}` : `تم تحديث نبذة صفحتك.\n${value}`);
      }
    } else if (command === "/templates") {
      const list = TEMPLATE_PRESETS.map((preset) => `• ${preset.nameAr} — ${preset.slug}`).join("\n");
      await send(`القوالب المتاحة (استخدم /template ثم اسم القالب):\n\n${list}`);
    } else if (command === "/template") {
      const preset = TEMPLATE_PRESETS.find((item) => item.slug === argument.toLowerCase());
      if (!argument) {
        await send("اكتب اسم القالب بعد الأمر. أرسل /templates لعرض القوالب المتاحة.");
      } else if (!preset) {
        await send("اسم القالب غير صحيح. أرسل /templates لعرض القوالب المتاحة.");
      } else if (!firstPage) {
        await send("لا توجد صفحة مرتبطة بحسابك لتعديلها.");
      } else {
        const parsedDesign = designSchema.safeParse(firstPage.design ?? {});
        const currentDesign: Design = parsedDesign.success ? parsedDesign.data : emptyDesign();
        const merged: Design = {
          ...currentDesign,
          theme: { ...currentDesign.theme, ...preset.design.theme },
          intro: { ...currentDesign.intro, ...preset.design.intro },
        };
        await db.update(pages).set({
          templateSlug: preset.slug,
          design: merged as never,
          version: sql`${pages.version} + 1`,
          updatedAt: new Date(),
        }).where(and(eq(pages.id, firstPage.id), eq(pages.userId, owner[0].id)));
        await send(`تم تغيير قالب صفحتك إلى «${preset.nameAr}». تم الحفاظ على محتوى الأقسام.\n${base}/@${firstPage.slug}`);
      }
    } else if (command === "/stats") {
      if (!ownedPages.length) { await send("لا توجد صفحات لعرض إحصائياتها."); return NextResponse.json({ ok: true }); }
      const since = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
      const rows = await db.select({ day: analyticsDaily.day, visits: analyticsDaily.visits }).from(analyticsDaily).where(and(eq(analyticsDaily.pageId, ownedPages[0].id), sql`${analyticsDaily.day} >= ${since}`)).orderBy(analyticsDaily.day);
      const counters = await db.select({ kind: analyticsCounters.kind, label: analyticsCounters.label, count: analyticsCounters.count }).from(analyticsCounters).where(and(eq(analyticsCounters.pageId, ownedPages[0].id), sql`${analyticsCounters.day} >= ${since}`)).limit(200);
      const visits = rows.reduce((sum, row) => sum + row.visits, 0);
      const clicks = counters.filter((item) => item.kind === "click").reduce((sum, item) => sum + item.count, 0);
      const sources = counters.filter((item) => item.kind === "ref").sort((a, b) => b.count - a.count).slice(0, 5);
      const sourceText = sources.length ? `\nمصادر الزيارة: ${sources.map((item) => `${item.label} (${item.count})`).join("، ")}` : "";
      await send(`إحصائيات @${ownedPages[0].slug} خلال 7 أيام:\nالزيارات: ${visits}\nضغطات الروابط: ${clicks}${sourceText}`);
    } else if (command === "/messages") {
      const pageIds = ownedPages.map(p => p.id);
      if (!pageIds.length) { await send("لا توجد صفحات مرتبطة بحسابك."); return NextResponse.json({ ok: true }); }
      const latest = await db.select({ senderName: messages.senderName, body: messages.body, createdAt: messages.createdAt, slug: pages.slug }).from(messages).innerJoin(pages, eq(messages.pageId, pages.id)).where(and(eq(pages.userId, owner[0].id), eq(messages.status, "new"))).orderBy(desc(messages.createdAt)).limit(5);
      await send(latest.length ? "آخر الرسائل الجديدة:\n\n" + latest.map(m => `@${m.slug} — ${m.senderName || "زائر مجهول"}: ${m.body.slice(0, 220)}`).join("\n\n") : "لا توجد رسائل جديدة.");
    } else {
      await send(help);
    }
    return NextResponse.json({ ok: true, controlBot: true });
  }
  if (!secret || !token) {
    return NextResponse.json(
      { ok: false, reason: "telegram-not-configured" },
      { status: 503 }
    );
  }
  if (provided !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: {
    message?: {
      chat?: { id?: number };
      text?: string;
      from?: { id?: number };
    };
  };
  try {
    update = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const text = update.message?.text?.trim() ?? "";
  const chatId = update.message?.chat?.id;

  // Admin-only command: /activated → latest accounts activated via the bot.
  // Works only from the chat id set in TELEGRAM_ADMIN_CHAT_ID.
  const adminChat = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim();
  if (
    chatId &&
    adminChat &&
    String(chatId) === adminChat &&
    /^\/activated(?:@\w+)?$/i.test(text)
  ) {
    const rows = await db
      .select({
        name: users.name,
        username: users.username,
        at: users.updatedAt,
      })
      .from(users)
      .where(and(eq(users.status, "verified"), isNotNull(users.telegramChatId)))
      .orderBy(desc(users.updatedAt))
      .limit(10);
    const total = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.status, "verified"), isNotNull(users.telegramChatId)));

    const lines = rows.map(
      (r, i) =>
        `${i + 1}. ${r.name} (@${r.username}) — ${new Date(r.at).toLocaleString("ar-EG", { timeZone: "Africa/Cairo" })}`
    );
    const reply = lines.length
      ? `✅ الحسابات المفعّلة عبر البوت: ${total[0]?.n ?? lines.length}\n\nآخر ${lines.length}:\n${lines.join("\n")}`
      : "لا توجد حسابات مفعّلة عبر البوت بعد.";
    try {
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: reply.slice(0, 3900) }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      /* best-effort */
    }
    return NextResponse.json({ ok: true, command: "activated" });
  }
  const match = text.match(/^\/start(?:@\w+)?\s+([A-Za-z0-9]{4,20})$/);
  if (!match || !chatId) {
    // Not an activation payload — acknowledge and ignore.
    return NextResponse.json({ ok: true, ignored: true });
  }

  const code = match[1].toUpperCase();

  const rows = await db
    .select()
    .from(verificationRequests)
    .where(
      and(
        eq(verificationRequests.code, code),
        eq(verificationRequests.method, "telegram"),
        eq(verificationRequests.status, "pending"),
        isNull(verificationRequests.codeUsedAt)
      )
    )
    .limit(1);

  const req0 = rows[0];
  if (!req0) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  if (
    req0.codeExpiresAt &&
    new Date(req0.codeExpiresAt).getTime() < Date.now()
  ) {
    await db
      .update(verificationRequests)
      .set({ status: "expired" })
      .where(eq(verificationRequests.id, req0.id));
    return NextResponse.json({ ok: true, ignored: true });
  }

  // Single-use: flip the marker first so a replay cannot double-activate.
  const claimed = await db
    .update(verificationRequests)
    .set({ codeUsedAt: new Date(), status: "approved", decidedAt: new Date() })
    .where(
      and(
        eq(verificationRequests.id, req0.id),
        isNull(verificationRequests.codeUsedAt)
      )
    )
    .returning({ id: verificationRequests.id });

  if (!claimed.length) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  await db
    .update(users)
    .set({
      status: "verified",
      telegramChatId: chatId,
      statusNote: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, req0.userId));

  await notify({
    userId: req0.userId,
    category: "account",
    title: "تم تفعيل حسابك عبر تيليجرام",
    body: "يمكنك الآن نشر صفحتك ومشاركتها برابطها الخاص.",
    href: "/dashboard",
    dedupeKey: `tg:${req0.id}`,
  });

  await writeAudit({
    actorId: req0.userId,
    actorLabel: "telegram-bot",
    action: "verify.telegram.approved",
    targetType: "verification_request",
    targetId: req0.id,
    meta: { via: "webhook" },
  });

  // Notify the admin in the bot (best-effort; never breaks activation).
  try {
    const u = await db
      .select({ name: users.name, username: users.username })
      .from(users)
      .where(eq(users.id, req0.userId))
      .limit(1);
    const who = u[0];
    await alertAdmins(
      `✅ تم تفعيل حساب جديد عبر البوت\nالاسم: ${who?.name ?? "—"}\nالمستخدم: @${who?.username ?? "—"}\nالوقت: ${new Date().toLocaleString("ar-EG", { timeZone: "Africa/Cairo" })}\n\nلعرض آخر الحسابات أرسل /activated`
    );
  } catch {
    /* ignore */
  }

  // Best-effort confirmation to the user (never blocks the response).
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: "تم تفعيل حسابك في FOLIO بنجاح. يمكنك العودة إلى الموقع الآن.",
      }),
    });
  } catch {
    /* the account is already activated; delivery is best-effort */
  }

  return NextResponse.json({ ok: true, activated: true });
}
