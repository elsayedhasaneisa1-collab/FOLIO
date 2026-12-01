import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { adminSettings, auditLogs, notifications } from "@/db/schema";

/* ------------------------- settings cache ----------------------- */

const cache = new Map<string, { at: number; value: unknown }>();
const TTL = 30_000;

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as T;
  try {
    const rows = await db
      .select()
      .from(adminSettings)
      .where(sql`key = ${key}`)
      .limit(1);
    const value = (rows[0]?.value ?? fallback) as T;
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch {
    return fallback;
  }
}

export async function setSetting(
  key: string,
  value: unknown,
  actorId?: string | null
) {
  await db
    .insert(adminSettings)
    .values({ key, value: value as never, updatedBy: actorId ?? null })
    .onConflictDoUpdate({
      target: adminSettings.key,
      set: { value: value as never, updatedAt: new Date(), updatedBy: actorId ?? null },
    });
  cache.set(key, { at: Date.now(), value });
}

export const DEFAULT_SETTINGS = {
  manual_activation: {
    contact: "",
    channel: "whatsapp",
    message:
      "مرحبًا فريق FOLIO، أطلب تفعيل حسابي.\nاسم المستخدم: {USERNAME}\nرقم طلب التفعيل: {REQUEST_ID}",
    enabled: true,
  },
  telegram: {
    botUsername: "",
    configured: false,
    instructions:
      "أضف TELEGRAM_BOT_USERNAME و TELEGRAM_BOT_TOKEN و TELEGRAM_WEBHOOK_SECRET في متغيّرات البيئة، ثم فعّل البوت من هنا.",
  },
  upload: {
    maxBytes: 2_500_000,
    allowedMime: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"],
  },
  payment: {
    gateway: "manual",
    configured: false,
    instructions:
      "بوابة الدفع غير مهيأة بعد. تُدار طلبات الدفع يدويًا حتى إضافة مفاتيح المزوّد في متغيّرات البيئة.",
  },
  retention: { analyticsDays: 90, unusedAssetDays: 30, versionLimit: 20 },
  vodafone_cash: {
    enabled: false,
    number: "",
    holderName: "",
    whatsapp: "",
    instructions:
      "حوّل المبلغ المطلوب إلى الرقم أعلاه عبر فودافون كاش، ثم أدخل رقم المحفظة التي حوّلت منها واضغط «تأكيد التحويل». يمكنك أيضًا إرسال صورة الإيصال على واتساب.",
  },
  maintenance: {
    enabled: false,
    message: "المنصة تحت الصيانة حاليًا. نعود قريبًا.",
  },
} as const;

/* ------------------------ typed settings ------------------------ */

export type VodafoneSettings = {
  enabled: boolean;
  number: string;
  holderName: string;
  whatsapp: string;
  instructions: string;
};

/** Vodafone Cash receiving details, as configured by the admin. */
export async function getVodafoneSettings(): Promise<VodafoneSettings> {
  const v = await getSetting<Partial<VodafoneSettings>>("vodafone_cash", {});
  return {
    enabled: Boolean(v.enabled),
    number: String(v.number ?? "").trim(),
    holderName: String(v.holderName ?? "").trim(),
    whatsapp: String(v.whatsapp ?? "").trim(),
    instructions:
      String(v.instructions ?? "").trim() ||
      DEFAULT_SETTINGS.vodafone_cash.instructions,
  };
}

export type ActivationContact = {
  contact: string;
  channel: string;
  message: string;
  enabled: boolean;
};

/** WhatsApp contact used for manual activation. */
export async function getActivationContact(): Promise<ActivationContact> {
  const v = await getSetting<Partial<ActivationContact>>("manual_activation", {});
  return {
    contact: String(v.contact ?? "").trim(),
    channel: String(v.channel ?? "whatsapp"),
    message:
      String(v.message ?? "").trim() || DEFAULT_SETTINGS.manual_activation.message,
    enabled: v.enabled === undefined ? true : Boolean(v.enabled),
  };
}

export async function getMaintenance(): Promise<{ enabled: boolean; message: string }> {
  const v = await getSetting<{ enabled?: boolean; message?: string }>("maintenance", {});
  return {
    enabled: Boolean(v.enabled),
    message: String(v.message ?? "").trim() || DEFAULT_SETTINGS.maintenance.message,
  };
}

/* --------------------------- audit log -------------------------- */

export async function writeAudit(entry: {
  actorId?: string | null;
  actorLabel?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  meta?: Record<string, unknown>;
}) {
  try {
    await db.insert(auditLogs).values({
      actorId: entry.actorId ?? null,
      actorLabel: entry.actorLabel?.slice(0, 90),
      action: entry.action.slice(0, 60),
      targetType: entry.targetType?.slice(0, 32),
      targetId: entry.targetId?.slice(0, 64),
      meta: (entry.meta ?? {}) as never,
    });
  } catch (err) {
    console.error("[audit] failed to write entry", err);
  }
}

/* -------------------------- notifications ----------------------- */

export async function notify(input: {
  userId: string;
  category:
    | "messages"
    | "account"
    | "plan"
    | "security"
    | "platform"
    | "marketing";
  title: string;
  body?: string;
  href?: string;
  /** Repeated events with the same key collapse into one notification. */
  dedupeKey?: string;
}) {
  if (input.category === "marketing") return; // opt-in handled by caller
  try {
    await db
      .insert(notifications)
      .values({
        userId: input.userId,
        category: input.category,
        title: input.title.slice(0, 120),
        body: input.body?.slice(0, 600),
        href: input.href,
        dedupeKey: input.dedupeKey ?? null,
      })
      .onConflictDoNothing({ target: notifications.dedupeKey });
  } catch (err) {
    console.error("[notify] failed", err);
  }
}

export const NOTIF_CATEGORY_LABEL: Record<string, string> = {
  messages: "رسائل",
  account: "الحساب",
  plan: "الباقة والدفع",
  security: "الأمان",
  platform: "تحديثات المنصة",
  marketing: "تسويقية",
};
