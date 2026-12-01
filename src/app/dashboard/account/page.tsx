import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { users, verificationRequests } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { AccountPanel } from "@/components/dashboard/account-panel";
import { ActivationPanel } from "@/components/dashboard/activation";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const rows = await db
    .select({
      name: users.name,
      username: users.username,
      phoneCountry: users.phoneCountry,
      phone: users.phone,
      governorate: users.governorate,
      marketingOptIn: users.marketingOptIn,
      createdAt: users.createdAt,
      avatarUrl: users.avatarUrl,
      status: users.status,
      statusNote: users.statusNote,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const me = rows[0];

  const requests = await db
    .select({
      id: verificationRequests.id,
      code: verificationRequests.code,
      method: verificationRequests.method,
      status: verificationRequests.status,
      createdAt: verificationRequests.createdAt,
      decidedAt: verificationRequests.decidedAt,
    })
    .from(verificationRequests)
    .where(eq(verificationRequests.userId, user.id))
    .orderBy(desc(verificationRequests.createdAt))
    .limit(6);

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-accent" />
        <span className="label text-accent">الحساب</span>
      </div>
      <h1 className="display mt-4 text-[2.1rem] font-bold leading-tight">
        الحساب والتفعيل
      </h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-8 text-ink-2">
        تحكم في بياناتك، وصورة حسابك، وكلمة السر، وحالة التفعيل. بياناتك الحساسة
        لا تُعرض علنًا ولا تُرسل في روابط.
      </p>

      <hr className="rule-double my-9" />

      <div className="space-y-10">
        <ActivationPanel status={me.status} initialNote={me.statusNote} />

        {/* request history */}
        <section className="border border-rule bg-surface">
          <div className="flex items-center gap-3 border-b border-rule px-6 py-4">
            <span className="text-accent">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <circle cx="12" cy="12" r="8.5" />
                <path d="M12 7v5.3l3.4 2" strokeLinecap="round" />
              </svg>
            </span>
            <h2 className="text-[15px] font-bold">سجل طلبات التفعيل</h2>
          </div>
          {requests.length === 0 ? (
            <p className="px-6 py-5 text-[12.5px] text-ink-3">
              لا توجد طلبات مسجلة بعد.
            </p>
          ) : (
            <ul className="divide-y divide-rule">
              {requests.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center gap-4 px-6 py-4 text-[12.5px]"
                >
                  <span className="num font-semibold" dir="ltr">
                    {r.code}
                  </span>
                  <span className="text-ink-3">
                    {r.method === "telegram" ? "تيليجرام" : "مراجعة يدوية"}
                  </span>
                  <span className="text-ink-3">
                    {new Date(r.createdAt).toLocaleString("ar-EG")}
                  </span>
                  <span
                    className="ms-auto border px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      borderColor: "var(--line)",
                      color:
                        r.status === "approved"
                          ? "var(--accent)"
                          : r.status === "rejected"
                            ? "var(--accent-deep)"
                            : "var(--brass)",
                    }}
                  >
                    {r.status === "approved"
                      ? "مقبول"
                      : r.status === "rejected"
                        ? "مرفوض"
                        : r.status === "expired"
                          ? "منتهي"
                          : "قيد المراجعة"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <AccountPanel
          avatarUrl={me.avatarUrl}
          user={{
            name: me.name,
            username: me.username,
            phoneCountry: me.phoneCountry,
            phone: me.phone,
            governorate: me.governorate,
            marketingOptIn: me.marketingOptIn,
            createdAt: me.createdAt,
          }}
        />
      </div>
    </div>
  );
}
