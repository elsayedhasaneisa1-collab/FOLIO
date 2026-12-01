"use client";

import { useState, useTransition } from "react";
import {
  cancelSubscriptionAction,
  requestSubscriptionAction,
  submitPaymentProofAction,
} from "@/lib/actions/account";
import { Icon } from "@/components/icons";
import { CopyButton } from "./misc";
import { waLink } from "@/lib/contact";

type Vodafone = {
  enabled: boolean;
  number: string;
  holderName: string;
  whatsapp: string;
  instructions: string;
};

type Checkout = {
  paymentId: string;
  amount: number;
  currency: string;
  planName: string;
  username: string;
};

type Plan = {
  id: string;
  slug: string;
  name: string;
  nameAr: string;
  description: string | null;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  limits: Record<string, number>;
  features: Record<string, boolean>;
};

export function BillingPanel({
  plans,
  currentSlug,
  payments,
  gateway,
  vodafone,
  username,
}: {
  vodafone: Vodafone;
  username: string;
  plans: Plan[];
  currentSlug: string;
  payments: {
    id: string;
    amount: number;
    currency: string;
    priceSnapshot: number;
    period: string;
    status: string;
    method: string;
    couponCode: string | null;
    createdAt: string;
    senderPhone: string | null;
    proofSubmittedAt: string | null;
    planName: string | null;
  }[];
  gateway: { configured: boolean; instructions: string };
}) {
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const [coupon, setCoupon] = useState("");
  const [busy, startTransition] = useTransition();
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);
  const [checkout, setCheckout] = useState<Checkout | null>(null);

  return (
    <div className="space-y-10">
      {toast && (
        <div
          role={toast.ok ? "status" : "alert"}
          className={`flex items-center justify-between gap-4 border px-5 py-3.5 text-[13px] ${
            toast.ok
              ? "border-accent bg-accent/8"
              : "border-accent bg-accent text-accent-ink"
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} aria-label="إغلاق">
            <Icon name="x" size={15} />
          </button>
        </div>
      )}

      {checkout && vodafone.enabled && (
        <CheckoutCard
          checkout={checkout}
          vodafone={vodafone}
          onClose={() => setCheckout(null)}
          onDone={(text) => {
            setCheckout(null);
            setToast({ ok: true, text });
          }}
        />
      )}

      {vodafone.enabled ? (
        <div className="flex items-start gap-3 border border-rule bg-surface-2 p-5">
          <Icon name="check" size={18} className="mt-0.5 shrink-0 text-accent" />
          <div>
            <p className="text-[13px] font-bold">الدفع عبر فودافون كاش</p>
            <p className="mt-1.5 text-[12px] leading-7 text-ink-2">
              اختر الباقة، حوّل المبلغ على محفظة فودافون كاش، ثم أكّد التحويل. نفعّل
              اشتراكك بعد التأكد من وصول المبلغ.
            </p>
          </div>
        </div>
      ) : (
      /* gateway state — honest, never faked */
      <div className="flex items-start gap-3 border border-brass bg-brass/10 p-5">
        <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-brass" />
        <div>
          <p className="text-[13px] font-bold text-brass">
            {gateway.configured
              ? "بوابة الدفع متصلة"
              : "بوابة الدفع غير مهيأة بعد"}
          </p>
          <p className="mt-1.5 text-[12px] leading-7 text-ink-2">
            {gateway.instructions}
          </p>
        </div>
      </div>
      )}

      {/* period toggle */}
      <div className="flex items-center gap-3">
        <div className="flex border border-rule">
          {(
            [
              ["monthly", "شهري"],
              ["yearly", "سنوي"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setPeriod(k)}
              className={`px-5 py-2.5 text-[13px] font-semibold transition-colors ${
                period === k ? "tab-active" : "text-ink-3 hover:text-ink"
              }`}
              aria-pressed={period === k}
            >
              {l}
            </button>
          ))}
        </div>
        <span className="text-[12px] text-ink-3">
          الاشتراك السنوي يوفّر ما يعادل شهرين.
        </span>
      </div>

      {/* plans */}
      <div className="grid grid-cols-1 gap-px bg-rule md:grid-cols-3">
        {plans.map((p, i) => {
          const price = period === "yearly" ? p.priceYearly : p.priceMonthly;
          const isCurrent = p.slug === currentSlug;
          return (
            <div
              key={p.id}
              className={`relative bg-surface p-7 ${
                i === 1 ? "ring-2 ring-accent ring-inset" : ""
              }`}
            >
              {isCurrent && (
                <span className="label absolute top-0 right-0 bg-ink px-3 py-1.5 text-surface">
                  باقتك الحالية
                </span>
              )}
              <p className="label text-ink-3">{p.name}</p>
              <h3 className="display mt-2 text-[1.7rem] font-bold">{p.nameAr}</h3>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="num text-[2.4rem] font-bold leading-none">
                  {price}
                </span>
                <span className="text-[12px] text-ink-2">
                  {p.currency} / {period === "yearly" ? "سنويًا" : "شهريًا"}
                </span>
              </div>
              {p.description && (
                <p className="mt-3 text-[12.5px] leading-7 text-ink-2">
                  {p.description}
                </p>
              )}

              <hr className="rule my-6" />

              <ul className="space-y-2.5">
                {[
                  `${p.limits.pages ?? 1} صفحة`,
                  `${Math.round(((p.limits.storageMb ?? 200) / 1024) * 10) / 10} جيجابايت تخزين`,
                  `${p.limits.messagesPerMonth ?? 50} رسالة شهريًا`,
                  `${p.limits.questions ?? 1} سؤال مخصص`,
                  ...(p.features.customDomain ? ["دومين خاص"] : []),
                  ...(p.features.analytics ? ["إحصائيات متقدمة"] : []),
                  ...(p.features.allTemplates ? ["كل القوالب"] : []),
                ].map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-2.5 text-[13px] text-ink-2"
                  >
                    <Icon name="check" size={14} className="mt-1 shrink-0 text-accent" />
                    {f}
                  </li>
                ))}
              </ul>

              <button
                className={`btn mt-7 w-full ${
                  i === 1 ? "btn-primary" : "btn-ghost"
                }`}
                disabled={busy || isCurrent || price === 0}
                onClick={() =>
                  startTransition(async () => {
                    const res = await requestSubscriptionAction({
                      planSlug: p.slug,
                      period,
                      couponCode: coupon || undefined,
                    });
                    setToast({ ok: !res.error, text: res.error ?? res.message ?? "" });
                    const d = res.data as
                      | { paymentId?: string; amount?: number; currency?: string; planName?: string; vodafone?: unknown }
                      | undefined;
                    if (!res.error && d?.vodafone && d.paymentId) {
                      setCheckout({
                        paymentId: d.paymentId,
                        amount: d.amount ?? 0,
                        currency: d.currency ?? "EGP",
                        planName: d.planName ?? p.nameAr,
                        username,
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }
                  })
                }
              >
                {isCurrent
                  ? "باقتك الحالية"
                  : price === 0
                    ? "مجانية بالفعل"
                    : "اختيار الباقة"}
              </button>
            </div>
          );
        })}
      </div>

      {/* coupon */}
      <div className="border border-rule bg-surface p-6">
        <h3 className="text-[15px] font-bold">كوبون خصم</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            className="field max-w-xs"
            placeholder="أدخل الكود"
            dir="ltr"
            value={coupon}
            onChange={(e) => setCoupon(e.target.value.toUpperCase().slice(0, 32))}
          />
          <span className="flex items-center text-[11.5px] text-ink-3">
            يُطبَّق الكوبون عند إنشاء طلب الاشتراك.
          </span>
        </div>
      </div>

      {/* payment history */}
      <section className="border border-rule bg-surface">
        <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
          <Icon name="chart" size={18} className="text-accent" />
          <h2 className="text-[15px] font-bold">سجل الاشتراكات والمدفوعات</h2>
        </div>

        {payments.length === 0 ? (
          <p className="px-6 py-6 text-[12.5px] text-ink-3">
            لا توجد عمليات دفع بعد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-[12.5px]">
              <thead>
                <tr className="border-b border-rule">
                  {["التاريخ", "الباقة", "المبلغ", "المبلغ وقت الشراء", "الحالة", "الطريقة", ""].map(
                    (h) => (
                      <th
                        key={h}
                        className="label px-5 py-3 text-start text-ink-3"
                        scope="col"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-rule last:border-0">
                    <td className="px-5 py-4">
                      {new Date(p.createdAt).toLocaleDateString("ar-EG")}
                    </td>
                    <td className="px-5 py-4">
                      {p.period === "yearly" ? "سنوي" : "شهري"}
                    </td>
                    <td className="num px-5 py-4">
                      {p.amount} {p.currency}
                    </td>
                    <td className="num px-5 py-4 text-ink-3">
                      {p.priceSnapshot} {p.currency}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className="border px-2 py-1 text-[11px] font-semibold"
                        style={{
                          borderColor: "var(--line)",
                          color:
                            p.status === "paid"
                              ? "var(--accent)"
                              : p.status === "pending"
                                ? "var(--brass)"
                                : "var(--ink-3)",
                        }}
                      >
                        {p.status === "paid"
                          ? "مدفوع"
                          : p.status === "pending"
                            ? "قيد المراجعة"
                            : p.status === "refunded"
                              ? "مسترد"
                              : p.status === "failed"
                                ? "فشل"
                                : "ملغى"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-ink-3">
                      {p.method === "manual"
                        ? "يدوي"
                        : p.method === "vodafone_cash"
                          ? "فودافون كاش"
                          : p.method}
                    </td>
                    <td className="px-5 py-4">
                      {p.status === "pending" &&
                        p.method === "vodafone_cash" &&
                        vodafone.enabled &&
                        (p.proofSubmittedAt ? (
                          <span className="text-[11px] text-ink-3">بانتظار مراجعة الإدارة</span>
                        ) : (
                          <button
                            type="button"
                            className="link-ink text-[12px] text-accent"
                            onClick={() =>
                              setCheckout({
                                paymentId: p.id,
                                amount: p.amount,
                                currency: p.currency,
                                planName: p.planName ?? "الباقة",
                                username,
                              })
                            }
                          >
                            أكّد التحويل
                          </button>
                        ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-rule px-6 py-5">
          <p className="text-[11.5px] leading-7 text-ink-3">
            يُسجَّل سعر الباقة وقت الشراء في كل عملية، حتى لا تتغير العمليات
            السابقة عند تعديل الأسعار لاحقًا. عند انتهاء الاشتراك تبقى بياناتك
            وصفحاتك محفوظة، وتُطبَّق حدود الباقة الجديدة فقط.
          </p>
          <button
            className="btn btn-ghost mt-4 text-accent"
            disabled={busy}
            onClick={() => {
              if (!confirm("هل تريد إلغاء التجديد التلقائي؟")) return;
              startTransition(async () => {
                const res = await cancelSubscriptionAction();
                setToast({ ok: !res.error, text: res.error ?? res.message ?? "" });
              });
            }}
          >
            إلغاء التجديد التلقائي
          </button>
        </div>
      </section>
    </div>
  );
}


/* ----------------------- Vodafone Cash checkout ------------------ */

function CheckoutCard({
  checkout,
  vodafone,
  onClose,
  onDone,
}: {
  checkout: Checkout;
  vodafone: Vodafone;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const [phone, setPhone] = useState("");
  const [ref, setRef] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const waTarget = vodafone.whatsapp || vodafone.number;
  const waText = `مرحبًا FOLIO، حوّلت ${checkout.amount} ${checkout.currency} عبر فودافون كاش لاشتراك باقة ${checkout.planName}.\nاسم المستخدم: ${checkout.username}\nرقم العملية: ${checkout.paymentId.slice(0, 8).toUpperCase()}`;

  return (
    <section className="border-2 border-accent bg-surface p-6" aria-label="إتمام الدفع">
      <div className="flex items-center gap-3">
        <Icon name="shield" size={18} className="text-accent" />
        <h2 className="text-[16px] font-bold">إتمام الدفع عبر فودافون كاش</h2>
        <button
          type="button"
          onClick={onClose}
          className="ms-auto text-ink-3 hover:text-ink"
          aria-label="إغلاق"
        >
          <Icon name="x" size={16} />
        </button>
      </div>

      <p className="mt-4 text-[13px] leading-7 text-ink-2">
        باقة <strong>{checkout.planName}</strong> — المبلغ المطلوب:
      </p>
      <p className="num mt-1 text-[2rem] font-bold leading-none">
        {checkout.amount} <span className="text-[14px]">{checkout.currency}</span>
      </p>

      <div className="mt-5 border border-rule bg-surface-2 p-4">
        <p className="label text-ink-3">حوّل إلى رقم فودافون كاش</p>
        <p className="num mt-2 text-[1.5rem] font-bold tracking-wider" dir="ltr">
          {vodafone.number}
        </p>
        {vodafone.holderName && (
          <p className="mt-1 text-[12.5px] text-ink-2">باسم: {vodafone.holderName}</p>
        )}
        <div className="mt-3">
          <CopyButton value={vodafone.number.replace(/\s/g, "")} label="نسخ الرقم" />
        </div>
      </div>

      <p className="mt-4 text-[12.5px] leading-7 text-ink-2">{vodafone.instructions}</p>

      <form
        className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          setErr(null);
          startTransition(async () => {
            const res = await submitPaymentProofAction({
              paymentId: checkout.paymentId,
              senderPhone: phone,
              reference: ref,
            });
            if (res.error) setErr(res.error);
            else onDone(res.message ?? "تم.");
          });
        }}
      >
        <label className="block text-[12.5px] font-bold">
          رقم المحفظة التي حوّلت منها
          <input
            className="field mt-2"
            dir="ltr"
            inputMode="numeric"
            placeholder="01012345678"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, "").slice(0, 15))}
            required
          />
        </label>
        <label className="block text-[12.5px] font-bold">
          رقم العملية (اختياري)
          <input
            className="field mt-2"
            dir="ltr"
            placeholder="من رسالة التأكيد"
            value={ref}
            onChange={(e) => setRef(e.target.value.slice(0, 90))}
          />
        </label>

        {err && (
          <p role="alert" className="text-[12.5px] text-accent md:col-span-2">
            {err}
          </p>
        )}

        <div className="flex flex-wrap gap-2 md:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Icon name="check" size={16} />
            {busy ? "جارٍ الإرسال…" : "تأكيد التحويل"}
          </button>
          {waTarget && (
            <a
              href={waLink(waTarget, waText)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost"
            >
              <Icon name="send" size={15} />
              إرسال الإيصال على واتساب
            </a>
          )}
        </div>
      </form>
      <p className="mt-4 text-[11px] leading-6 text-ink-3">
        لا يتم تفعيل الاشتراك تلقائيًا: تتحقق الإدارة من وصول المبلغ أولًا. لا ترسل
        كلمة السر أو الرقم السري للمحفظة لأي شخص.
      </p>
    </section>
  );
}
