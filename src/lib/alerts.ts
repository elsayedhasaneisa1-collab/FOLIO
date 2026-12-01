import "server-only";

/**
 * Best-effort alert to the admin's Telegram chat.
 *
 * Needs TELEGRAM_BOT_TOKEN and TELEGRAM_ADMIN_CHAT_ID. When either is
 * missing this silently does nothing — alerts must never break a request.
 * Never put passwords, tokens or full phone numbers in `text`.
 */
export async function alertAdmins(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 900),
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch (err) {
    console.error("[alert] telegram failed", err);
  }
}
