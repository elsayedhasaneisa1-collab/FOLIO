import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { plans } from "@/db/schema";
import { getSessionUser } from "@/lib/auth";
import { Nav } from "@/components/nav";
import { IndexRail } from "@/components/index-rail";
import { TemplatePreview } from "@/components/template-preview";
import { SiteFooter } from "@/components/site-footer";
import { Icon, FolioMark } from "@/components/icons";
import { BLOCK_META, BLOCK_TYPES } from "@/lib/design";
import { TEMPLATE_PRESETS, DEMO_PAGES } from "@/lib/templates";
import PlatformAdSlot from "@/components/platform-ad";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "top", label: "الغلاف" },
  { id: "templates", label: "القوالب" },
  { id: "blocks", label: "البلوكات" },
  { id: "how", label: "كيف تعمل" },
  { id: "inspiration", label: "الإلهام" },
  { id: "pricing", label: "الباقات" },
];

export default async function HomePage() {
  const user = await getSessionUser();
  const planRows = await db
    .select()
    .from(plans)
    .where(eq(plans.status, "active"))
    .orderBy(asc(plans.sortOrder))
    .limit(6);

  return (
    <>
      <Nav
        user={
          user
            ? { name: user.name, username: user.username, role: user.role }
            : null
        }
      />
      <IndexRail sections={SECTIONS} />
      <PlatformAdSlot placement="home" />

      {/* ============================ HERO ============================ */}
      <section id="top" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage: "url(/images/paper.jpg)",
            backgroundSize: "620px",
            opacity: 0.5,
            mixBlendMode: "multiply",
          }}
        />

        <div className="relative mx-auto w-full max-w-7xl px-6 pb-24 pt-14 md:pt-20">
          <div className="flex items-center gap-4">
            <span className="label text-ink-3">منصة الصفحات الشخصية</span>
            <span className="h-px flex-1 bg-rule" />
            <span className="label text-ink-3" dir="ltr">
              EST. 2026 · CAIRO
            </span>
          </div>

          {/* the masthead: FOLIO cut through by vermilion band + hairlines */}
          <div className="relative mt-8">
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-[46%] h-[17%] ink-band"
            />
            <hr
              aria-hidden="true"
              className="rule-strong relative"
              style={{ marginTop: "3.2rem" }}
            />
            <h1
              className="display relative -mt-[2.4rem] text-[19vw] font-bold leading-[0.86] tracking-[-0.03em] sm:text-[15vw] lg:text-[13.2rem]"
              style={{ letterSpacing: "-0.035em" }}
            >
              <span className="inline-block px-2">FOLIO</span>
            </h1>
            <hr aria-hidden="true" className="rule relative -mt-2" />
            <hr aria-hidden="true" className="rule-double relative mt-1" />
          </div>

          <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[7fr_5fr]">
            <div>
              <p className="text-[13px] font-semibold tracking-[0.18em] text-accent">
                مساحتك الرقمية، بطريقتك.
              </p>
              <p className="mt-6 max-w-2xl text-[19px] leading-[2.1] text-ink-2 md:text-[22px]">
                أنشئ صفحة شخصية مستقلة تشبهك فعلًا — اختر قالبًا، رتّب أقسامك
                بالسحب، اكتب نبذتك، وأضف روابطك ومشاريعك. ثم انشرها برابط خاص
                مثل{" "}
                <span
                  className="num font-semibold text-ink"
                  dir="ltr"
                >
                  @username
                </span>{" "}
                يفتحه أي شخص من أي جهاز، دون تسجيل دخول.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/signup" className="btn btn-primary">
                  أنشئ صفحتك مجانًا
                  <Icon name="arrow" size={17} />
                </Link>
                <Link href="#templates" className="btn btn-ghost">
                  استعرض القوالب
                </Link>
              </div>

              <dl className="mt-12 grid max-w-xl grid-cols-3 gap-px bg-rule">
                {[
                  { k: "٠٦", v: "قوالب بتخطيطات مختلفة" },
                  { k: "١١", v: "بلوكًا جاهزًا للتركيب" },
                  { k: "١١", v: "منصة سوشيال مدعومة" },
                ].map((s) => (
                  <div key={s.v} className="bg-surface px-4 py-5">
                    <dt className="display text-3xl font-bold text-accent">
                      {s.k}
                    </dt>
                    <dd className="mt-1 text-[13px] leading-6 text-ink-2">
                      {s.v}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* live miniature of a real published page, on paper */}
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -top-6 -right-6 h-24 w-24 border-2 border-accent"
                style={{ clipPath: "polygon(0 0,100% 0,100% 100%)" }}
              />
              <div
                className="relative overflow-hidden"
                style={{
                  boxShadow: "14px 18px 0 -2px var(--accent), 0 32px 60px -34px rgba(22,19,17,.5)",
                  border: "1px solid var(--line-strong)",
                }}
              >
                <div className="flex items-center gap-2 border-b border-rule bg-surface-2 px-4 py-2.5">
                  <span className="h-2 w-2 rounded-full bg-accent" />
                  <span className="h-2 w-2 rounded-full bg-rule-strong" />
                  <span className="h-2 w-2 rounded-full bg-rule-strong" />
                  <span className="num ms-auto text-[11px] text-ink-3" dir="ltr">
                    folio.app/@nour
                  </span>
                </div>
                <TemplatePreview layout="editorial" height={300} />
              </div>
              <img
                src="/images/hero.jpg"
                alt="طاولة طباعة حروف عليها ورق وأحبار ولوحات مطبوعة"
                className="mt-6 h-56 w-full object-cover"
                style={{ filter: "saturate(0.92) contrast(1.04)" }}
                loading="lazy"
              />
            </div>
          </div>
        </div>

        {/* running ticker */}
        <div className="overflow-hidden border-y border-rule bg-surface-2 py-3">
          <div className="marquee-track flex w-max gap-10 whitespace-nowrap">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex gap-10">
                {[
                  "لوحة تحكم كاملة",
                  "حفظ تلقائي",
                  "استرجاع النسخ السابقة",
                  "رسائل من الزوّار",
                  "أسئلة مخصصة",
                  "كود QR",
                  "وضع الصيانة",
                  "إحصائيات الزيارات",
                  "ظلام وفاتح",
                  "يدعم الموبايل",
                ].map((t) => (
                  <span
                    key={t + dup}
                    className="label flex items-center gap-3 text-ink-3"
                  >
                    <Icon name="spark" size={13} className="text-accent" />
                    {t}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================== TEMPLATES ========================= */}
      <section id="templates" className="scroll-mt-24 py-24">
        <div className="mx-auto w-full max-w-7xl px-6">
          <SectionHead
            num="01"
            eyebrow="القوالب"
            title="ستة تخطيطات، لا ستة ألوان"
            lead="كل قالب في FOLIO يغيّر طريقة بناء الصفحة نفسها: عرض المحتوى، المسافات، الإيقاع البصري، وحتى نوع الخط. بدّل القالب في أي وقت دون أن تخسر نصوصك."
          />

          <div className="mt-14 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {TEMPLATE_PRESETS.map((t) => {
              const dark = t.design.theme?.mode === "dark";
              return (
                <article
                  key={t.slug}
                  className="group card-ink overflow-hidden transition-transform duration-300 hover:-translate-y-1.5"
                >
                  <TemplatePreview
                    layout={t.layout}
                    accent={t.design.theme?.accent ?? "#d2452b"}
                    dark={dark}
                    height={184}
                  />
                  <div className="border-t border-rule p-6">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="text-[19px] font-bold">{t.nameAr}</h3>
                      <span className="label text-ink-3" dir="ltr">
                        {t.name}
                      </span>
                    </div>
                    <p className="mt-3 text-[14px] leading-7 text-ink-2">
                      {t.description}
                    </p>
                    <hr className="rule my-5" />
                    <div className="flex items-center justify-between">
                      <span className="label text-ink-3">{t.category}</span>
                      <Link
                        href="/signup"
                        className="inline-flex items-center gap-2 text-[13px] font-bold text-accent"
                      >
                        استخدم القالب
                        <Icon name="arrow" size={14} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================ BLOCKS ========================== */}
      <section id="blocks" className="relative scroll-mt-24 overflow-hidden py-24">
        <div
          aria-hidden="true"
          className="ink-band absolute inset-x-0 top-0 h-[340px]"
        />
        <div className="relative mx-auto w-full max-w-7xl px-6">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-[5fr_7fr]">
            <div className="text-white">
              <p className="label opacity-80">٠٢ · مكتبة البلوكات</p>
              <h2 className="display mt-5 text-[2.6rem] font-bold leading-[1.02] md:text-[3.4rem]">
                اركّب صفحتك
                <br />
                قطعة قطعة
              </h2>
              <p className="mt-6 max-w-md text-[17px] leading-9 opacity-90">
                أضف القسم الذي تحتاجه فقط، وأخفِ ما لا تريد إظهاره. كل بلوك له
                إعداداته: المحاذاة، الأعمدة، اللون، والمسافات — وتغيير الترتيب
                بالسحب والإفلات.
              </p>
              <Link href="/signup" className="btn btn-brass mt-8">
                جرّب المحرر
                <Icon name="arrow" size={17} />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-px bg-rule sm:grid-cols-2">
              {BLOCK_TYPES.map((t, i) => (
                <div key={t} className="bg-surface p-6">
                  <div className="flex items-start gap-4">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center border border-rule text-accent"
                      aria-hidden="true"
                    >
                      <Icon name={BLOCK_META[t].icon as never} size={19} />
                    </span>
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="num text-[11px] text-ink-3">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <h3 className="text-[15.5px] font-bold">
                          {BLOCK_META[t].label}
                        </h3>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-6 text-ink-2">
                        {BLOCK_META[t].hint}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================= HOW ============================ */}
      <section id="how" className="scroll-mt-24 py-24">
        <div className="mx-auto w-full max-w-7xl px-6">
          <SectionHead
            num="03"
            eyebrow="كيف تعمل"
            title="من التسجيل إلى الرابط في دقائق"
            lead="لا تحتاج إلى برمجة ولا إلى تصميم. الخطوات واضحة، وكل تعديل يُحفظ تلقائيًا."
          />

          <ol className="mt-14 grid grid-cols-1 gap-px bg-rule lg:grid-cols-3">
            {[
              {
                t: "١ · أنشئ حسابك",
                d: "الاسم، اسم المستخدم، كلمة السر، رقم الهاتف مع كود الدولة، والمحافظة. تحقّق من توفر اسم المستخدم أثناء الكتابة، ثم فعّل حسابك عبر تيليجرام أو عبر الإدارة.",
                icon: "user",
              },
              {
                t: "٢ · صمّم صفحتك",
                d: "اختر قالبًا، أضف الأقسام، اكتب النبذة والمهارات والمشاريع، ارفع صورك، وأضف روابط سوشيال. المحرر يدعم التراجع والإعادة والمعاينة على الموبايل والكمبيوتر.",
                icon: "layers",
              },
              {
                t: "٣ · انشر وشارك",
                d: "اضغط نشر، وستحصل على رابط مستقل مثل @username مع كود QR وزر مشاركة على واتساب. استقبل الرسائل والأسئلة وتابع الإحصائيات من لوحة التحكم.",
                icon: "send",
              },
            ].map((s) => (
              <li key={s.t} className="bg-surface p-9">
                <Icon
                  name={s.icon as never}
                  size={30}
                  className="text-accent"
                  strokeWidth={1.3}
                />
                <h3 className="mt-6 text-[20px] font-bold">{s.t}</h3>
                <p className="mt-3 text-[15px] leading-8 text-ink-2">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ======================== INSPIRATION ========================= */}
      <section
        id="inspiration"
        className="scroll-mt-24 border-y border-rule bg-surface-2 py-24"
      >
        <div className="mx-auto w-full max-w-7xl px-6">
          <SectionHead
            num="04"
            eyebrow="معرض الإلهام"
            title="صفحات تجريبية للمعاينة فقط"
            lead="نماذج مصمّمة لتُريك ما يمكن بناءه. ليست صفحات مستخدمين حقيقيين، ولا تُنشر أي صفحة علنًا دون اختيار صاحبها."
          />

          <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {DEMO_PAGES.map((d) => {
              const preset = TEMPLATE_PRESETS.find((t) => t.slug === d.template)!;
              return (
                <Link
                  key={d.slug}
                  href={`/preview/demo-${d.slug}`}
                  className="group block overflow-hidden border border-rule bg-surface transition-transform duration-300 hover:-translate-y-1"
                >
                  <TemplatePreview
                    layout={preset.layout}
                    accent={preset.design.theme?.accent ?? "#d2452b"}
                    dark={preset.design.theme?.mode === "dark"}
                    height={160}
                  />
                  <div className="flex items-center justify-between gap-3 border-t border-rule px-5 py-4">
                    <div>
                      <p className="text-[15px] font-bold">{d.name}</p>
                      <p className="mt-0.5 text-[12.5px] text-ink-2">
                        {d.tagline}
                      </p>
                    </div>
                    <Icon
                      name="external"
                      size={16}
                      className="text-ink-3 transition-colors group-hover:text-accent"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================== PRICING ========================== */}
      <section id="pricing" className="scroll-mt-24 py-24">
        <div className="mx-auto w-full max-w-7xl px-6">
          <SectionHead
            num="05"
            eyebrow="الباقات"
            title="ابدأ مجانًا، وارتقِ حين تحتاج"
            lead="الأسعار والحدود تُدار من لوحة الإدارة، وتُسجَّل قيمة الاشتراك وقت الشراء حتى لا تتغير عملياتك السابقة."
          />

          <div className="mt-14 grid grid-cols-1 gap-px bg-rule md:grid-cols-3">
            {planRows.length === 0 ? (
              <div className="bg-surface p-10 md:col-span-3">
                <p className="text-ink-2">
                  لم تُضف الباقات بعد. يمكن للمدير إضافتها من لوحة الإدارة.
                </p>
              </div>
            ) : (
              planRows.map((p, i) => {
                const limits = (p.limits ?? {}) as Record<string, number>;
                const feats = (p.features ?? {}) as Record<string, boolean>;
                return (
                  <div
                    key={p.id}
                    className={`relative bg-surface p-9 ${
                      i === 1 ? "ring-2 ring-accent ring-inset" : ""
                    }`}
                  >
                    {i === 1 && (
                      <span className="label absolute top-0 right-0 bg-accent px-3 py-1.5 text-accent-ink">
                        الأكثر اختيارًا
                      </span>
                    )}
                    <p className="label text-ink-3">{p.name}</p>
                    <h3 className="display mt-2 text-[1.85rem] font-bold">
                      {p.nameAr}
                    </h3>
                    <div className="mt-5 flex items-baseline gap-2">
                      <span className="num text-[2.6rem] font-bold leading-none">
                        {p.priceMonthly}
                      </span>
                      <span className="text-[13px] text-ink-2">
                        {p.currency} / شهريًا
                      </span>
                    </div>
                    <p className="mt-2 text-[12.5px] text-ink-3">
                      أو {p.priceYearly} {p.currency} سنويًا
                    </p>

                    <hr className="rule my-7" />

                    <ul className="space-y-3">
                      {[
                        `${limits.pages ?? 1} صفحة`,
                        `${Math.round((limits.storageMb ?? 100) / 1024 * 10) / 10} جيجابايت تخزين`,
                        `${limits.messagesPerMonth ?? 50} رسالة شهريًا`,
                        ...(feats.customDomain ? ["دومين خاص"] : []),
                        ...(feats.analytics ? ["إحصائيات متقدمة"] : []),
                        ...(feats.allTemplates ? ["كل القوالب"] : []),
                      ].map((f) => (
                        <li
                          key={f}
                          className="flex items-start gap-2.5 text-[14px] text-ink-2"
                        >
                          <Icon
                            name="check"
                            size={15}
                            className="mt-1 shrink-0 text-accent"
                          />
                          {f}
                        </li>
                      ))}
                    </ul>

                    <Link
                      href={p.priceMonthly === 0 ? "/signup" : "/dashboard/billing"}
                      className={`btn mt-8 w-full ${
                        i === 1 ? "btn-primary" : "btn-ghost"
                      }`}
                    >
                      {p.priceMonthly === 0 ? "ابدأ مجانًا" : "اختر الباقة"}
                    </Link>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* ============================= CTA ============================ */}
      <section className="relative overflow-hidden py-24">
        <div className="mx-auto w-full max-w-7xl px-6">
          <div className="ink-band relative px-8 py-16 md:px-16">
            <div
              aria-hidden="true"
              className="absolute inset-4 border border-white/25"
            />
            <FolioMark size={54} className="relative" />
            <h2 className="display relative mt-7 max-w-3xl text-[2.4rem] font-bold leading-[1.06] md:text-[3.6rem]">
              صفحتك جاهزة لتُبنى. ابدأ الآن.
            </h2>
            <p className="relative mt-6 max-w-xl text-[17px] leading-9 opacity-90">
              لا تحتاج إلى مبرمج ولا إلى مصمم. كل ما تحتاجه هو اسمك، وقليل من
              الوقت.
            </p>
            <div className="relative mt-9 flex flex-wrap gap-3">
              <Link
                href="/signup"
                className="btn border-white bg-white text-accent hover:bg-transparent hover:text-white"
              >
                أنشئ حسابك
                <Icon name="arrow" size={17} />
              </Link>
              <Link
                href="/login"
                className="btn border-white/60 bg-transparent text-white hover:bg-white hover:text-accent"
              >
                لدي حساب بالفعل
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}

function SectionHead({
  num,
  eyebrow,
  title,
  lead,
}: {
  num: string;
  eyebrow: string;
  title: string;
  lead: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[7fr_5fr] lg:gap-16">
      <div>
        <div className="flex items-center gap-4">
          <span className="num text-[12px] text-accent">{num}</span>
          <span className="h-px w-10 bg-accent" />
          <span className="label text-ink-3">{eyebrow}</span>
        </div>
        <h2 className="display mt-6 text-[2.3rem] font-bold leading-[1.04] md:text-[3.2rem]">
          {title}
        </h2>
      </div>
      <div className="border-r border-rule pr-8 lg:pt-14">
        <p className="text-[16.5px] leading-9 text-ink-2">{lead}</p>
      </div>
    </div>
  );
}
