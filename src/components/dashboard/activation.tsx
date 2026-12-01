"use client";

import { useState } from "react";
import {
  requestManualActivation,
  requestTelegramActivation,
} from "@/lib/actions/account";
import { Icon as Ico } from "@/components/icons";
import { CopyButton } from "./misc";

type ManualResult = {
  requestId: string;
  contact: string;
  channel: string;
  message: string;
  status: string;
  whatsappUrl: string | null;
};

export function ActivationPanel({
  status,
  initialNote,
}: {
  status: string;
  initialNote?: string | null;
}) {
  const [busy, setBusy] = useState<"tg" | "manual" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tg, setTg] = useState<{
    configured: boolean;
    deepLink?: string;
    code?: string;
    expiresAt?: string;
    instructions?: string;
  } | null>(null);
  const [manual, setManual] = useState<ManualResult | null>(null);

  const runTg = async () => {
    setBusy("tg");
    setErr(null);
    const res = await requestTelegramActivation();
    setBusy(null);
    if (res.error) {
      setTg((res.data as never) ?? { configured: false });
      setErr(res.error);
      return;
    }
    setTg(res.data as never);
  };

  const runManual = async () => {
    setBusy("manual");
    setErr(null);
    const res = await requestManualActivation();
    setBusy(null);
    if (res.error) {
      setErr(res.error);
      return;
    }
    setManual(res.data as ManualResult);
  };

  return (
    <div className="border border-rule bg-surface">
      <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
        <Ico name="shield" size={18} className="text-accent" />
        <h2 className="text-[15px] font-bold">تفعيل الحساب</h2>
        <StatusPill status={status} />
      </div>

      <div className="grid grid-cols-1 gap-px bg-rule md:grid-cols-2">
        {/* telegram */}
        <div className="bg-surface p-6">
          <p className="label text-ink-3">المسار الأول</p>
          <h3 className="mt-2 text-[16px] font-bold">تفعيل الحساب عبر تيليجرام</h3>
          <p className="mt-3 text-[13px] leading-7 text-ink-2">
            يُنشئ الخادم رمزًا مؤقتًا أحادي الاستخدام مرتبطًا بحسابك، ويفتح البوت
            برسالة بدء تحتوي على الرمز فقط. لا يُرسل رقم هاتفك أو كلمة سرك عبر
            الرابط.
          </p>

          <button
            onClick={runTg}
            disabled={busy === "tg" || status === "verified"}
            className="btn btn-primary mt-5"
          >
            <Ico name="send" size={16} />
            {busy === "tg" ? "جارٍ إنشاء الرمز…" : "تفعيل الحساب عبر تيليجرام"}
          </button>

          {tg && !tg.configured && (
            <div className="mt-5 border border-brass bg-brass/10 p-4">
              <p className="flex items-center gap-2 text-[13px] font-bold text-brass">
                <Ico name="alert" size={16} />
                البوت غير مهيأ
              </p>
              <p className="mt-2 text-[12.5px] leading-7 text-ink-2">
                {tg.instructions}
              </p>
              <p className="mt-2 text-[11.5px] leading-6 text-ink-3">
                لم نُنشئ أي رمز ولم ندّعِ نجاح التفعيل، لأن الربط غير مكتمل.
              </p>
            </div>
          )}

          {tg?.configured && tg.deepLink && (
            <div className="mt-5 border border-rule p-4">
              <p className="label text-ink-3">الرمز المؤقت</p>
              <p className="num mt-2 text-[22px] font-bold tracking-widest" dir="ltr">
                {tg.code}
              </p>
              <p className="mt-2 text-[11.5px] text-ink-3">
                صالح حتى{" "}
                {tg.expiresAt ? new Date(tg.expiresAt).toLocaleTimeString("ar-EG") : "—"}
                ، ويُستخدم مرة واحدة فقط.
              </p>
              <a
                href={tg.deepLink}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-brass mt-4"
              >
                <Ico name="external" size={15} />
                فتح البوت في تيليجرام
              </a>
              <p className="mt-3 text-[11px] leading-6 text-ink-3">
                اضغط Start داخل البوت. لا تُفعَّل الحسابات برسائل غير موثوقة،
                ورمز التحقق يُخزَّن مجزّأ ويُلغى بعد الاستخدام.
              </p>
            </div>
          )}
        </div>

        {/* manual */}
        <div className="bg-surface p-6">
          <p className="label text-ink-3">المسار الثاني</p>
          <h3 className="mt-2 text-[16px] font-bold">التفعيل عبر واتساب (الإدارة)</h3>
          <p className="mt-3 text-[13px] leading-7 text-ink-2">
            يُسجَّل طلبك لدى فريق المراجعة، ثم تفتح محادثة واتساب جاهزة برقم الطلب
            واسم المستخدم فقط — لا كلمة السر ولا أي بيانات دخول.
          </p>

          <button
            onClick={runManual}
            disabled={busy === "manual" || status === "verified" || status === "pending"}
            className="btn btn-ghost mt-5"
          >
            <Ico name="mail" size={16} />
            {busy === "manual"
              ? "جارٍ إرسال الطلب…"
              : status === "pending"
                ? "الطلب قيد المراجعة"
                : "طلب التفعيل عبر واتساب"}
          </button>

          {manual && (
            <div className="mt-5 border border-rule p-4">
              <p className="label text-ink-3">رقم طلب التفعيل</p>
              <p className="num mt-2 text-[20px] font-bold tracking-widest" dir="ltr">
                {manual.requestId}
              </p>
              {manual.whatsappUrl ? (
                <p className="mt-3 text-[12px] leading-7 text-ink-2">
                  تواصل مع الإدارة عبر واتساب:{" "}
                  <span className="num font-semibold" dir="ltr">
                    {manual.contact}
                  </span>
                </p>
              ) : (
                <p className="mt-3 border border-brass bg-brass/10 p-3 text-[12px] leading-7 text-ink-2">
                  لم تُضف الإدارة رقم واتساب بعد. تم تسجيل طلبك، وسنراجعه من لوحة الإدارة.
                </p>
              )}
              <div className="mt-3 border border-rule bg-surface-2 p-3">
                <p className="label text-ink-3">نص الرسالة الجاهز</p>
                <p className="mt-2 text-[12.5px] leading-7">{manual.message}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton value={manual.message} label="نسخ نص الرسالة" />
                {manual.whatsappUrl && (
                  <a
                    href={manual.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <Ico name="send" size={15} />
                    فتح واتساب وإرسال الطلب
                  </a>
                )}
              </div>
              <p className="mt-3 text-[11px] leading-6 text-ink-3">
                رقم الطلب وحده ليس دليل ملكية للحساب؛ تتحقق الإدارة قبل اعتماد
                التفعيل، ويُسجَّل من نفّذ القرار ووقته.
              </p>
            </div>
          )}

          {status === "rejected" && (
            <div className="mt-5 border border-accent bg-accent/8 p-4">
              <p className="flex items-center gap-2 text-[13px] font-bold text-accent">
                <Ico name="alert" size={16} />
                تم رفض طلب التفعيل
              </p>
              {initialNote && (
                <p className="mt-2 text-[12.5px] leading-7">{initialNote}</p>
              )}
              <p className="mt-2 text-[11.5px] text-ink-3">
                يمكنك إرسال طلب جديد بعد تصحيح البيانات.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, { text: string; color: string }> = {
    unverified: { text: "غير مفعّل", color: "var(--accent)" },
    pending: { text: "قيد المراجعة", color: "var(--brass)" },
    verified: { text: "مفعّل", color: "var(--accent)" },
    rejected: { text: "مرفوض", color: "var(--accent-deep)" },
  };
  const s = map[status] ?? map.unverified;
  return (
    <span
      className="ms-auto flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-bold"
      style={{ color: s.color, borderColor: s.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {s.text}
    </span>
  );
}


