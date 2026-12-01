import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function TelegramControlPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const linked = Boolean(user.telegramChatId);
  const rawUsername = process.env.TELEGRAM_CONTROL_BOT_USERNAME?.trim() || "FolioPanelBot";
  const botUsername = rawUsername.replace(/^@/, "").replace(/[^a-zA-Z0-9_]/g, "");
  const botUrl = `https://t.me/${botUsername}`;

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex items-center gap-3">
        <span className="h-px w-8 bg-accent" />
        <span className="label text-accent">تيليجرام</span>
      </div>
      <h1 className="display mt-4 text-[2.1rem] font-bold leading-tight">بوت التحكم</h1>
      <p className="mt-3 max-w-2xl text-[14.5px] leading-8 text-ink-2">
        تابع صفحتك ونفّذ بعض التعديلات واستقبل معلومات عنها من تيليجرام، من غير ما تحتاج تفتح لوحة FOLIO كل مرة.
      </p>

      <section className="mt-8 border border-rule bg-surface">
        <div className="flex flex-wrap items-center gap-4 border-b border-rule px-6 py-5">
          <span className="flex h-12 w-12 items-center justify-center border border-rule bg-surface-2 text-accent">
            <Icon name="telegram" size={25} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-bold">FOLIO على تيليجرام</h2>
            <p className="mt-1 text-[12px] text-ink-3" dir="ltr">@{botUsername}</p>
          </div>
          <span className={`border px-3 py-2 text-[12px] font-bold ${linked ? "border-emerald-500/40 text-emerald-600" : "border-brass/50 text-brass"}`}>
            {linked ? "حسابك مرتبط ✓" : "حسابك غير مرتبط"}
          </span>
        </div>

        <div className="p-6">
          {linked ? (
            <div className="border border-emerald-500/30 bg-emerald-500/5 p-4">
              <p className="text-[14px] font-bold text-emerald-600">تمام! حساب تيليجرام مرتبط بحساب FOLIO.</p>
              <p className="mt-2 text-[12.5px] leading-7 text-ink-2">
                افتح بوت التحكم واضغط Start. البوت هيتعرف على حسابك من الربط الموجود، ويعرض لك الصفحات التابعة لحسابك.
              </p>
              <a href={botUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-4">
                <Icon name="telegram" size={16} />
                افتح بوت التحكم
                <Icon name="external" size={14} />
              </a>
            </div>
          ) : (
            <div className="border border-brass/40 bg-brass/5 p-4">
              <p className="text-[14px] font-bold text-brass">اربط تيليجرام بحسابك الأول</p>
              <p className="mt-2 text-[12.5px] leading-7 text-ink-2">
                الربط بيتم من بوت التحقق الموجود في صفحة «الحساب والتفعيل». بعد ما تكمّل التفعيل من تيليجرام، رقم المحادثة بيتسجل تلقائيًا على حسابك، وساعتها بوت التحكم هيعرفك.
              </p>
              <Link href="/dashboard/account" className="btn btn-primary mt-4">
                <Icon name="shield" size={16} />
                اذهب إلى الحساب والتفعيل
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="mt-8 border border-rule bg-surface">
        <div className="border-b border-rule px-6 py-4">
          <h2 className="text-[15px] font-bold">طريقة الربط خطوة بخطوة</h2>
          <p className="mt-1 text-[12px] text-ink-3">اعمل الخطوات دي مرة واحدة بس.</p>
        </div>
        <ol className="grid gap-px bg-rule md:grid-cols-2">
          {[
            ["١", "افتح الحساب والتفعيل", "من لوحة FOLIO افتح «الحساب والتفعيل»، واختار تفعيل الحساب عبر تيليجرام."],
            ["٢", "افتح بوت التحقق", "اضغط زر فتح البوت اللي هيظهر لك بعد إنشاء الرمز المؤقت، وبعدها اضغط Start."],
            ["٣", "ارجع إلى FOLIO", "بعد رسالة نجاح التفعيل، ارجع للصفحة دي. المفروض حالة الربط تظهر «حسابك مرتبط»."],
            ["٤", "افتح بوت التحكم", "اضغط زر «افتح بوت التحكم» ثم Start. البوت هيعرض لك الأوامر والصفحات المرتبطة بحسابك."],
          ].map(([number, title, description]) => (
            <li key={number} className="flex gap-4 bg-surface p-5">
              <span className="num flex h-9 w-9 shrink-0 items-center justify-center border border-rule text-[14px] font-bold text-accent">{number}</span>
              <div>
                <h3 className="text-[13.5px] font-bold">{title}</h3>
                <p className="mt-1.5 text-[12px] leading-7 text-ink-2">{description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8 border border-rule bg-surface p-6">
        <h2 className="text-[15px] font-bold">الأوامر المتاحة حاليًا</h2>
        <p className="mt-2 text-[12px] leading-7 text-ink-2">اكتب الأمر في محادثة البوت، أو ابعت /menu عشان يعرض لك المساعدة.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            ["/start أو /menu", "رسالة الترحيب وقائمة المساعدة"],
            ["/page", "روابط صفحاتك وحالتها"],
            ["/stats", "إحصائيات آخر ٧ أيام"],
            ["/messages", "آخر الرسائل الجديدة"],
            ["/name اسم جديد", "تغيير عنوان أول صفحة"],
            ["/bio نبذة جديدة", "تغيير نبذة أول صفحة"],
            ["/templates", "عرض القوالب المتاحة"],
            ["/template اسم القالب", "تغيير قالب أول صفحة"],
          ].map(([command, description]) => (
            <div key={command} className="border border-rule bg-surface-2 p-3">
              <code className="num text-[12px] font-bold" dir="ltr">{command}</code>
              <p className="mt-1.5 text-[11.5px] leading-6 text-ink-2">{description}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[11.5px] leading-6 text-ink-3">
          تنبيه: أوامر تعديل الاسم والنبذة والقالب بتأثر على أول صفحة في حسابك حاليًا. البوت لا يطلب كلمة السر أو رمز التفعيل مرة تانية.
        </p>
      </section>

      <section className="mt-8 border border-rule bg-surface-2 p-5">
        <div className="flex items-start gap-3">
          <Icon name="info" size={17} className="mt-1 shrink-0 text-accent" />
          <div>
            <h2 className="text-[13px] font-bold">لو البوت مش عارف حسابك</h2>
            <p className="mt-1.5 text-[12px] leading-7 text-ink-2">
              اتأكد إنك فتحت بوت التحقق بنفس حساب تيليجرام اللي استخدمته في التفعيل، وبعدها افتح بوت التحكم بنفس الحساب. لو كنت فعّلت حسابك يدويًا من الإدارة، لازم تعمل تفعيل تيليجرام عشان يتم حفظ ربط المحادثة.
            </p>
            <Link href="/dashboard/account" className="mt-2 inline-flex text-[12px] font-bold text-accent underline underline-offset-4">الذهاب إلى الحساب والتفعيل</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
