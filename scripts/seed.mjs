/**
 * FOLIO seed script — plain Node ESM so it runs without a TS loader.
 *   node scripts/seed.mjs
 *
 * Seeds: admin account, plans (prices live in the DB, never in code),
 * admin settings, and the bundled avatar contact-sheet library.
 */
import "dotenv/config";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const hashPassword = (password) => {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
};

const q = (text, params) => pool.query(text, params);

async function main() {
  console.log("→ seeding FOLIO…");

  /* ----------------------------- admin ---------------------------- */
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "FolioAdmin#2026";
  const adminUsername = process.env.SEED_ADMIN_USERNAME || "elsayed.hasan";

  const admin = await q(
    `INSERT INTO users (name, username, password_hash, role, status, governorate, phone_country, phone)
     VALUES ($1, $2, $3, 'admin', 'verified', 'القاهرة', '+20', '1000000000')
     ON CONFLICT DO NOTHING
     RETURNING id`,
    ["EL-sayed Hasan", adminUsername, hashPassword(adminPassword)]
  );
  const adminId =
    admin.rows[0]?.id ??
    (
      await q(`SELECT id FROM users WHERE lower(username) = lower($1)`, [
        adminUsername,
      ])
    ).rows[0]?.id;

  console.log(`✓ admin: @${adminUsername} (change SEED_ADMIN_PASSWORD in prod)`);

  /* ----------------------------- plans ---------------------------- */
  const plans = [
    {
      slug: "free",
      name: "Free",
      nameAr: "المجانية",
      description: "كل ما تحتاجه للبدء: صفحة واحدة، بلوكات أساسية، ورسائل الزوّار.",
      priceMonthly: 0,
      priceYearly: 0,
      sortOrder: 0,
      limits: { pages: 1, storageMb: 200, messagesPerMonth: 50, versions: 5, questions: 1 },
      features: {
        allTemplates: false,
        customDomain: false,
        analytics: false,
        watermark: true,
        removeFooter: false,
      },
    },
    {
      slug: "pro",
      name: "Pro",
      nameAr: "الاحترافية",
      description: "لمن يريد صفحة أقوى: كل القوالب، إحصائيات، ودومين خاص.",
      priceMonthly: 149,
      priceYearly: 1490,
      sortOrder: 1,
      limits: { pages: 3, storageMb: 5120, messagesPerMonth: 1000, versions: 20, questions: 10 },
      features: {
        allTemplates: true,
        customDomain: true,
        analytics: true,
        watermark: true,
        removeFooter: false,
      },
    },
    {
      slug: "studio",
      name: "Studio",
      nameAr: "الاستوديو",
      description: "للمصممين وصنّاع المحتوى: مساحة أكبر، قوالب مبكرة، ودعم مخصص.",
      priceMonthly: 349,
      priceYearly: 3490,
      sortOrder: 2,
      limits: { pages: 10, storageMb: 20480, messagesPerMonth: 10000, versions: 50, questions: 50 },
      features: {
        allTemplates: true,
        customDomain: true,
        analytics: true,
        watermark: false,
        removeFooter: true,
      },
    },
  ];

  for (const p of plans) {
    await q(
      `INSERT INTO plans (slug, name, name_ar, description, price_monthly, price_yearly, limits, features, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name, name_ar = EXCLUDED.name_ar,
         description = EXCLUDED.description, price_monthly = EXCLUDED.price_monthly,
         price_yearly = EXCLUDED.price_yearly, limits = EXCLUDED.limits,
         features = EXCLUDED.features, sort_order = EXCLUDED.sort_order,
         updated_at = now()`,
      [
        p.slug,
        p.name,
        p.nameAr,
        p.description,
        p.priceMonthly,
        p.priceYearly,
        JSON.stringify(p.limits),
        JSON.stringify(p.features),
        p.sortOrder,
      ]
    );
  }
  console.log(`✓ plans: ${plans.length}`);

  /* ------------------------- admin settings ----------------------- */
  const settings = {
    rate_limits: {
      signup: { limit: 5, window: 3600 },
      login: { limit: 10, window: 900 },
      "username-check": { limit: 30, window: 60 },
      "message-send": { limit: 5, window: 600 },
      "answer-send": { limit: 5, window: 600 },
      "design-save": { limit: 240, window: 3600 },
      "page-create": { limit: 10, window: 3600 },
      upload: { limit: 30, window: 3600 },
      "verify-request": { limit: 5, window: 3600 },
      "account-recovery": { limit: 5, window: 3600 },
      admin: { limit: 400, window: 3600 },
    },
    manual_activation: {
      contact: "+20 100 000 0000",
      channel: "whatsapp",
      enabled: true,
      message:
        "مرحبًا فريق FOLIO، أطلب تفعيل حسابي. رقم طلب التفعيل الخاص بي هو: {REQUEST_ID}",
    },
    telegram: {
      botUsername: process.env.TELEGRAM_BOT_USERNAME ?? "",
      configured: Boolean(
        process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_USERNAME
      ),
      instructions:
        "أضف TELEGRAM_BOT_USERNAME و TELEGRAM_BOT_TOKEN و TELEGRAM_WEBHOOK_SECRET في متغيّرات البيئة على Vercel، ثم أعد التحقق من هنا.",
    },
    payment: {
      gateway: "manual",
      configured: false,
      instructions:
        "بوابة الدفع غير مهيأة. تُدار طلبات الدفع يدويًا حتى إضافة مفاتيح المزوّد.",
    },
    upload: {
      maxBytes: 2500000,
      allowedMime: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"],
    },
    retention: { analyticsDays: 90, unusedAssetDays: 30, versionLimit: 20 },
  };

  for (const [key, value] of Object.entries(settings)) {
    await q(
      `INSERT INTO admin_settings (key, value, updated_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, JSON.stringify(value), adminId]
    );
  }
  console.log(`✓ admin settings: ${Object.keys(settings).length}`);

  /* -------------------------- avatar library ---------------------- */
  const avatars = [
    ["أ", "youth", "/images/avatars-youth.jpg?tile=0", 0],
    ["ب", "youth", "/images/avatars-youth.jpg?tile=1", 1],
    ["ج", "youth", "/images/avatars-youth.jpg?tile=2", 2],
    ["د", "youth", "/images/avatars-youth.jpg?tile=3", 3],
    ["هـ", "youth", "/images/avatars-youth.jpg?tile=4", 4],
    ["و", "fem", "/images/avatars-fem.jpg?tile=0", 5],
    ["ز", "fem", "/images/avatars-fem.jpg?tile=1", 6],
    ["ح", "fem", "/images/avatars-fem.jpg?tile=2", 7],
    ["ط", "fem", "/images/avatars-fem.jpg?tile=3", 8],
    ["ي", "fem", "/images/avatars-fem.jpg?tile=4", 9],
  ];

  for (const [label, group, url, sortOrder] of avatars) {
    await q(
      `INSERT INTO avatar_library (label, "group", url, active, sort_order)
       VALUES ($1, $2, $3, true, $4)
       ON CONFLICT DO NOTHING`,
      [`صورة ${label}`, group, url, sortOrder]
    );
  }
  console.log(`✓ avatar library: ${avatars.length}`);

  /* ------------------------- builtin templates ------------------- */
  const builtins = [
    ["minimal", "Minimal", "مينيمال", "minimal", "عمود واحد ومساحات واسعة وخطوط شعرية."],
    ["developer", "Developer", "مطوّر", "tech", "تخطيط مستوحى من واجهات الطرفية."],
    ["designer", "Designer", "مصمّم", "creative", "شبكة bento غير متماثلة كمجلة تصميم."],
    ["student", "Student", "طالب", "education", "خط زمني رأسي لمحطات الدراسة."],
    ["gamer", "Gamer", "جيمر", "gaming", "واجهة HUD داكنة بزوايا مشطوفة."],
    ["cyberpunk", "Cyberpunk", "سايبربانك", "creative", "شبكة أعصاب وتدرّجات حادّة."],
  ];
  for (const [slug, name, nameAr, category, description] of builtins) {
    await q(
      `INSERT INTO templates (slug, name, name_ar, category, description, status)
       VALUES ($1,$2,$3,$4,$5,'builtin')
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, name_ar = EXCLUDED.name_ar`,
      [slug, name, nameAr, category, description]
    );
  }
  console.log(`✓ builtin templates: ${builtins.length}`);

  await q(
    `INSERT INTO audit_logs (actor_id, actor_label, action, target_type, target_id, meta)
     VALUES ($1, $2, 'system.seed', 'platform', 'seed', $3)`,
    [adminId, "seed-script", JSON.stringify({ at: new Date().toISOString() })]
  );

  console.log("✓ seed complete");
}

main()
  .catch((err) => {
    console.error("seed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
