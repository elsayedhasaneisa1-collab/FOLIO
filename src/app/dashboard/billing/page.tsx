import { desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { payments, plans, subscriptions } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { DEFAULT_SETTINGS, getSetting, getVodafoneSettings } from "@/lib/ops";
import { isUsablePhone } from "@/lib/contact";
import { BillingPanel } from "@/components/dashboard/billing-panel";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const planRows = await db
    .select()
    .from(plans)
    .where(eq(plans.status, "active"))
    .orderBy(plans.sortOrder)
    .limit(6);

  const subRows = await db
    .select({ planId: subscriptions.planId })
    .from(subscriptions)
    .where(eq(subscriptions.userId, user.id))
    .limit(1);

  const current = subRows[0]
    ? planRows.find((p) => p.id === subRows[0].planId)
    : planRows.find((p) => p.slug === "free");

  const paymentRows = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      currency: payments.currency,
      priceSnapshot: payments.priceSnapshot,
      period: payments.period,
      status: payments.status,
      method: payments.method,
      couponCode: payments.couponCode,
      createdAt: payments.createdAt,
      senderPhone: payments.senderPhone,
      proofSubmittedAt: payments.proofSubmittedAt,
      planName: plans.nameAr,
    })
    .from(payments)
    .leftJoin(plans, eq(plans.id, payments.planId))
    .where(eq(payments.userId, user.id))
    .orderBy(desc(payments.createdAt))
    .limit(24);

  const gateway = await getSetting("payment", DEFAULT_SETTINGS.payment);
  const vf = await getVodafoneSettings();

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-accent" />
        <span className="label text-accent">الباقات</span>
      </div>
      <h1 className="display mt-4 text-[2.1rem] font-bold leading-tight">
        الباقات والدفع
      </h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-8 text-ink-2">
        الأسعار والحدود تأتي من إعدادات المنصة، وليست مثبتة في الكود. الباقة
        الحالية:{" "}
        <strong>{current?.nameAr ?? "المجانية"}</strong>.
      </p>

      <hr className="rule-double my-9" />

      <BillingPanel
        currentSlug={current?.slug ?? "free"}
        plans={planRows.map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          nameAr: p.nameAr,
          description: p.description,
          priceMonthly: p.priceMonthly,
          priceYearly: p.priceYearly,
          currency: p.currency,
          limits: (p.limits ?? {}) as Record<string, number>,
          features: (p.features ?? {}) as Record<string, boolean>,
        }))}
        username={user.username}
        vodafone={{
          enabled: vf.enabled && isUsablePhone(vf.number),
          number: vf.number,
          holderName: vf.holderName,
          whatsapp: vf.whatsapp,
          instructions: vf.instructions,
        }}
        payments={paymentRows.map((p) => ({
          ...p,
          createdAt: p.createdAt.toISOString(),
          proofSubmittedAt: p.proofSubmittedAt ? p.proofSubmittedAt.toISOString() : null,
        }))}
        gateway={{
          configured: Boolean(gateway.configured),
          instructions:
            gateway.instructions ??
            "بوابة الدفع غير مهيأة. تُدار طلبات الدفع يدويًا.",
        }}
      />
    </div>
  );
}
