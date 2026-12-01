/**
 * Demo data for the preview: two real accounts with published pages so
 * `domain.com/@username` can be opened from another device without login.
 *   node scripts/demo.mjs
 */
import "dotenv/config";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const hash = (pw) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return `scrypt:${salt}:${crypto.scryptSync(pw, salt, 64).toString("hex")}`;
};

const uid = () => crypto.randomBytes(4).toString("hex");

const block = (type, title, extra = {}) => ({
  id: `b_${uid()}`,
  type,
  visible: true,
  title,
  subtitle: "",
  body: "",
  items: [],
  style: {
    align: "start",
    padding: "md",
    tone: "paper",
    rule: true,
    columns: 2,
  },
  ...extra,
});

function design(profile, theme, social, blocks) {
  return {
    schemaVersion: 1,
    profile,
    theme: {
      mode: "light",
      accent: "#d2452b",
      font: "tajawal",
      radius: 2,
      grain: true,
      density: "cozy",
      ...theme,
    },
    intro: { enabled: false, kind: "none" },
    social: {
      display: "icons",
      size: "md",
      align: "start",
      gap: 12,
      items: social,
    },
    blocks,
  };
}

const people = [
  {
    name: "نور الشريف",
    username: "nour",
    template: "developer",
    theme: { mode: "dark", accent: "#3ddc84", font: "space", density: "compact" },
    tagline: "مطوّرة واجهات · القاهرة",
    bio: "أبني واجهات عربية سريعة وسهلة الاستخدام. أهتم بالتفاصيل الصغيرة، بزمن التحميل، وتجربة الموبايل قبل كل شيء.",
    social: [
      { id: "s1", platform: "github", url: "https://github.com/", label: "" },
      { id: "s2", platform: "linkedin", url: "https://www.linkedin.com/", label: "" },
      { id: "s3", platform: "x", url: "https://x.com/", label: "" },
      { id: "s4", platform: "telegram", url: "https://t.me/", label: "" },
    ],
    blocks: [
      block("about", "نبذة عني", {
        body: "خمس سنوات في بناء منتجات ويب عربية. بدأت من التصميم، ثم انتقلت إلى التطوير، واليوم أجمع بينهما في فرق صغيرة وسريعة.",
      }),
      block("skills", "المهارات", {
        items: [
          { id: uid(), title: "React وNext.js", level: 94 },
          { id: uid(), title: "TypeScript", level: 88 },
          { id: uid(), title: "تصميم الواجهات", level: 82 },
          { id: uid(), title: "تحسين الأداء", level: 79 },
        ],
      }),
      block("projects", "مشاريع مختارة", {
        subtitle: "ثلاثة أعمال تلخّص أسلوبي في العمل.",
        items: [
          {
            id: uid(),
            title: "منصة تعليمية عربية",
            text: "واجهة RTL كاملة مع وضع ليلي وسرعة تحميل تحت ثانية.",
            url: "https://example.com/",
            meta: "زيارة المشروع",
          },
          {
            id: uid(),
            title: "لوحة تحليلات",
            text: "رسوم بيانية واضحة تعمل بكفاءة على الموبايل.",
            url: "https://example.com/",
            meta: "زيارة المشروع",
          },
          {
            id: uid(),
            title: "متجر إلكتروني",
            text: "تجربة شراء مبسّطة مع دفع محلي.",
            url: "https://example.com/",
            meta: "زيارة المشروع",
          },
        ],
      }),
      block("stats", "أرقام سريعة", {
        style: {
          align: "start",
          padding: "md",
          tone: "paper",
          rule: true,
          columns: 3,
        },
        items: [
          { id: uid(), value: "٤٢", title: "مشروعًا" },
          { id: uid(), value: "٥", title: "سنوات خبرة" },
          { id: uid(), value: "١٨", title: "عميلًا سعيدًا" },
        ],
      }),
      block("important", "روابط مهمة", {
        items: [
          {
            id: uid(),
            title: "السيرة الذاتية",
            text: "ملف PDF محدَّث",
            url: "https://example.com/",
          },
          {
            id: uid(),
            title: "المدوّنة التقنية",
            text: "مقالات عن الأداء وRTL",
            url: "https://example.com/",
          },
        ],
      }),
    ],
  },
  {
    name: "ملك عبد الرحمن",
    username: "malak",
    template: "designer",
    theme: { mode: "light", accent: "#c2506a", font: "reem", radius: 22 },
    tagline: "مصمّمة هوية بصرية · الإسكندرية",
    bio: "أصمّم هويات بصرية تحكي قصة المكان قبل أن تبيع المنتج. أعمل مع المقاهي الصغيرة والمشاريع المستقلة.",
    social: [
      { id: "s1", platform: "instagram", url: "https://www.instagram.com/", label: "" },
      { id: "s2", platform: "behance", url: "https://www.behance.net/", label: "" },
      { id: "s3", platform: "whatsapp", url: "https://wa.me/", label: "" },
    ].filter((s) => s.platform !== "behance"),
    blocks: [
      block("about", "عن عملي", {
        body: "أؤمن أن الهوية البصرية امتداد لشخصية المشروع، لا مجرد شعار. لذلك أبدأ دائمًا بالحديث مع أصحاب الفكرة.",
      }),
      block("achievements", "المحطات", {
        style: {
          align: "start",
          padding: "md",
          tone: "paper",
          rule: true,
          columns: 1,
        },
        items: [
          {
            id: uid(),
            title: "جائزة التصميم المصري",
            meta: "٢٠٢٥",
            text: "فئة الهوية البصرية للمشاريع الصغيرة.",
          },
          {
            id: uid(),
            title: "ورشة الطباعة اليدوية",
            meta: "٢٠٢٤",
            text: "تدريب عملي على الطباعة الحجرية والحروف العربية.",
          },
          {
            id: uid(),
            title: "بكالوريوس الفنون الجميلة",
            meta: "٢٠٢٢",
            text: "قسم الجرافيك، جامعة الإسكندرية.",
          },
        ],
      }),
      block("projects", "أعمال مختارة", {
        items: [
          {
            id: uid(),
            title: "هوية مقهى الريف",
            text: "شعار ونظام ألوان وقائمة طعام مطبوعة.",
            url: "https://example.com/",
            meta: "التفاصيل",
          },
          {
            id: uid(),
            title: "ملصقات مهرجان الساحل",
            text: "سلسلة ملصقات بطباعة ريزوغراف.",
            url: "https://example.com/",
            meta: "التفاصيل",
          },
        ],
      }),
      block("links", "أعمالي وخدماتي", {
        items: [
          {
            id: uid(),
            title: "حجز استشارة",
            text: "٣٠ دقيقة مجانية",
            url: "https://example.com/",
          },
          {
            id: uid(),
            title: "معرض الأعمال",
            text: "المحفظة الكاملة",
            url: "https://example.com/",
          },
        ],
      }),
    ],
  },
];

async function main() {
  for (const p of people) {
    const u = await pool.query(
      `INSERT INTO users (name, username, password_hash, role, status, governorate, phone_country, phone)
       VALUES ($1,$2,$3,'user','verified',$4,'+20','1000000001')
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [p.name, p.username, hash("DemoPass#2026"), "القاهرة"]
    );
    const userId =
      u.rows[0]?.id ??
      (
        await pool.query(
          `SELECT id FROM users WHERE lower(username) = lower($1)`,
          [p.username]
        )
      ).rows[0].id;

    const d = design(
      {
        name: p.name,
        tagline: p.tagline,
        bio: p.bio,
        avatarUrl: "",
        coverUrl: "",
      },
      p.theme,
      p.social,
      p.blocks
    );

    await pool.query(
      `INSERT INTO pages (user_id, slug, title, tagline, template_slug, design, visibility, messages_enabled, anonymous_messages, last_published_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,'published',true,true, now())
       ON CONFLICT DO NOTHING`,
      [userId, p.username, p.name, p.tagline, p.template, JSON.stringify(d)]
    );
    console.log(`✓ /@${p.username}`);
  }
  console.log("demo pages ready");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
