/**
 * "شرح النظام" — single source of truth for the interactive tour, the guide
 * page and the downloadable file. Keep it factual: only describe what the
 * platform really does.
 */

export type GuideSection = {
  id: string;
  /** data-tour value of the element the tour should point at (optional). */
  target?: string;
  icon: string;
  title: string;
  summary: string;
  points: string[];
  href?: string;
};

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "overview",
    target: "nav-overview",
    icon: "grid",
    title: "نظرة عامة",
    summary:
      "أول صفحة تراها بعد الدخول: ملخص صفحتك ورسائلك وإحصائياتك في مكان واحد.",
    points: [
      "رابط صفحتك العام، مع أزرار النسخ والمعاينة وفتح المحرر.",
      "أحدث الرسائل التي وصلتك.",
      "أرقام الزيارات والرسائل لتعرف ما يحدث على صفحتك.",
      "تنبيه واضح إذا كان حسابك غير مفعّل أو صفحتك موقوفة.",
    ],
    href: "/dashboard",
  },
  {
    id: "studio",
    target: "nav-studio",
    icon: "layers",
    title: "محرر الصفحات",
    summary: "هنا تصمّم صفحتك الشخصية بنفسك، بدون أي معرفة برمجية.",
    points: [
      "اختر قالبًا جاهزًا ثم عدّل الألوان والخطوط وكثافة المسافات.",
      "أضف وأعد ترتيب الكتل: نبذة، روابط، أعمال، تواصل اجتماعي وغيرها.",
      "الحفظ تلقائي، ويُحفظ لك سجل بالنسخ السابقة لتتراجع عند الحاجة.",
      "على الهاتف تبدّل بين تبويبي «التحرير» و«المعاينة»، وعلى الكمبيوتر ترى المعاينة بجانب التحرير.",
      "عندما تجهز، اضغط «نشر». النشر يتطلب حسابًا مفعّلًا.",
    ],
    href: "/studio",
  },
  {
    id: "inbox",
    target: "nav-inbox",
    icon: "mail",
    title: "الرسائل والأسئلة",
    summary:
      "زوّار صفحتك يستطيعون مراسلتك، حتى بشكل مجهول. أنت وحدك من يقرأ الرسائل.",
    points: [
      "الرسائل لا تُنشر تلقائيًا؛ تنشر منها ما تريد فقط، وتخفي أو تحذف الباقي.",
      "يمكنك إنشاء أسئلة مخصصة برابط خاص تشاركه ليجيب عنها الناس.",
      "تبويب الإشعارات يجمع كل تنبيهات حسابك وإعلانات المنصة.",
      "يمكنك إيقاف الرسائل أو الرسائل المجهولة من إعدادات الصفحة.",
    ],
    href: "/dashboard/inbox",
  },
  {
    id: "account",
    target: "nav-account",
    icon: "user",
    title: "الحساب والتفعيل",
    summary:
      "بياناتك الشخصية، وتفعيل حسابك لتتمكن من نشر صفحتك.",
    points: [
      "التفعيل يحمي المنصة من الحسابات الوهمية، وهو شرط للنشر.",
      "طريقان للتفعيل: عبر بوت تيليجرام برمز مؤقت، أو عبر واتساب مع فريق الإدارة.",
      "رسالة واتساب الجاهزة تحتوي على رقم طلبك واسم المستخدم فقط، ولا ترسل أبدًا كلمة السر.",
      "من نفس الصفحة: صورتك الشخصية، تغيير كلمة السر، تصدير بياناتك، وحذف الحساب.",
    ],
    href: "/dashboard/account",
  },
  {
    id: "billing",
    target: "nav-billing",
    icon: "chart",
    title: "الباقات والدفع",
    summary:
      "الباقة المجانية تكفي للبداية. للمزيد من الصفحات والمساحة اختر باقة مدفوعة.",
    points: [
      "الأسعار والحدود تظهر كما حددتها الإدارة، وتُسجَّل قيمة الاشتراك وقت الشراء.",
      "الدفع عبر فودافون كاش: اختر الباقة، حوّل المبلغ على الرقم الظاهر، ثم اكتب رقم المحفظة التي حوّلت منها واضغط «تأكيد التحويل».",
      "يمكنك أيضًا إرسال صورة الإيصال على واتساب بزر جاهز.",
      "لا يُفعَّل الاشتراك تلقائيًا؛ تراجع الإدارة التحويل ثم تفعّل الباقة، وتصلك إشعارات بكل خطوة.",
      "عند انتهاء الاشتراك تبقى بياناتك وصفحاتك محفوظة وتتغير الحدود فقط.",
    ],
    href: "/dashboard/billing",
  },
  {
    id: "safety",
    icon: "shield",
    title: "الأمان والخصوصية",
    summary: "كيف نحمي حسابك وصفحتك.",
    points: [
      "كلمة السر مشفّرة ولا يراها أحد، حتى الإدارة. عند النسيان تعيّن لك الإدارة كلمة مؤقتة وتُسجِّل خروجك من كل الأجهزة.",
      "يمكن لأي زائر الإبلاغ عن صفحة مخالفة؛ وتراجع الإدارة البلاغات، وقد تنبّه صاحب الصفحة أو توقف صفحته.",
      "الحساب يُقفل مؤقتًا بعد محاولات دخول خاطئة كثيرة. تواصل مع الإدارة إن احتجت لفكّه.",
      "لا تشارك كلمة السر أو الرقم السري لمحفظتك مع أي شخص، حتى لو قال إنه من FOLIO.",
    ],
  },
];

export type TourStep = {
  id: string;
  /** data-tour attribute value to spotlight. Missing/hidden → centered card. */
  target?: string;
  title: string;
  body: string;
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "أهلًا بك في FOLIO 👋",
    body: "جولة سريعة (أقل من دقيقة) تشرح لك أجزاء النظام. يمكنك تخطيها الآن وإعادتها في أي وقت من «شرح النظام».",
  },
  ...GUIDE_SECTIONS.filter((s) => s.target).map((s) => ({
    id: s.id,
    target: s.target,
    title: s.title,
    body: s.summary,
  })),
  {
    id: "page-link",
    target: "page-link",
    title: "رابط صفحتك",
    body: "هذا رابط صفحتك العام. انسخه وشاركه في بروفايلاتك ورسائلك. يعمل بعد نشر الصفحة.",
  },
  {
    id: "safety",
    title: "الأمان والخصوصية",
    body: "لا تشارك كلمة السر أو الرقم السري لمحفظتك مع أي شخص. الإدارة لن تطلبها منك أبدًا.",
  },
  {
    id: "done",
    title: "جاهز للبدء ✨",
    body: "ابدأ بفتح المحرر وتصميم صفحتك، ثم فعّل حسابك وانشرها. تجد الشرح الكامل والملف القابل للتنزيل في صفحة «شرح النظام».",
  },
];

/* ------------------------- downloadable files ------------------- */

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function guideAsMarkdown(): string {
  const lines: string[] = [
    "# شرح نظام FOLIO",
    "",
    "دليل مختصر لكل أجزاء النظام للمستخدمين.",
    "",
  ];
  GUIDE_SECTIONS.forEach((s, i) => {
    lines.push(`## ${i + 1}. ${s.title}`, "", s.summary, "");
    s.points.forEach((p) => lines.push(`- ${p}`));
    lines.push("");
  });
  lines.push("---", "FOLIO — صفحتك الشخصية، بتصميمك.");
  return lines.join("\n");
}

export function guideAsHtml(siteUrl: string): string {
  const sections = GUIDE_SECTIONS.map(
    (s, i) => `
    <section>
      <h2><span class="n">${i + 1}</span>${esc(s.title)}</h2>
      <p class="lead">${esc(s.summary)}</p>
      <ul>${s.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      ${s.href ? `<p class="link">${esc(siteUrl + s.href)}</p>` : ""}
    </section>`
  ).join("");

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>شرح نظام FOLIO</title>
<style>
  :root { --ink:#161311; --muted:#6b625b; --accent:#e2563a; --rule:#d9d2ca; --paper:#f7f3ee; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--paper); color:var(--ink); font-family: "Tajawal","Segoe UI",Tahoma,sans-serif; line-height:1.9; }
  main { max-width: 760px; margin: 0 auto; padding: 40px 22px 60px; }
  header { border-bottom: 3px double var(--ink); padding-bottom: 18px; margin-bottom: 8px; }
  .brand { color: var(--accent); font-weight: 700; letter-spacing: .08em; font-size: 13px; }
  h1 { margin: 6px 0 0; font-size: 2rem; }
  header p { color: var(--muted); margin: 6px 0 0; }
  section { padding: 22px 0; border-bottom: 1px solid var(--rule); break-inside: avoid; }
  h2 { font-size: 1.25rem; margin: 0 0 4px; display:flex; align-items:center; gap:10px; }
  .n { background: var(--ink); color: var(--paper); min-width: 28px; height: 28px; display:inline-flex; align-items:center; justify-content:center; font-size: 14px; }
  .lead { margin: 6px 0 10px; color: var(--muted); }
  ul { margin: 0; padding-inline-start: 22px; }
  li { margin: 4px 0; }
  .link { direction:ltr; text-align:left; color: var(--muted); font-size: 12px; margin: 10px 0 0; }
  footer { margin-top: 28px; color: var(--muted); font-size: 13px; }
  @media print { body { background:#fff; } main { padding: 0; } }
</style>
</head>
<body>
<main>
  <header>
    <div class="brand">FOLIO</div>
    <h1>شرح النظام</h1>
    <p>دليل مختصر لكل أجزاء المنصة. للحفظ كـ PDF: اضغط طباعة ثم «حفظ كـ PDF».</p>
  </header>
  ${sections}
  <footer>FOLIO — صفحتك الشخصية، بتصميمك. ${esc(siteUrl)}</footer>
</main>
</body>
</html>`;
}
