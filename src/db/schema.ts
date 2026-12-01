import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  date,
  bigint,
  uniqueIndex,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/* ================================================================
   FOLIO — PostgreSQL schema (Drizzle ORM)
   Notes:
   - No plaintext secrets are stored. Passwords use scrypt hashes.
   - Prices live in the DB (never hardcoded) and are snapshotted on
     the payment row at the moment of purchase.
   - Public reads only ever touch published rows.
   - Sensitive fields (phone, ip hash, telegram chat id) are never
     exposed through public queries.
   ================================================================ */

export const userRoleEnum = pgEnum("user_role", ["user", "moderator", "admin"]);
export const userStatusEnum = pgEnum("user_status", [
  "unverified",
  "pending",
  "verified",
  "rejected",
]);
export const pageVisibilityEnum = pgEnum("page_visibility", [
  "draft",
  "published",
  "unlisted",
  "private",
  "maintenance",
]);
export const messageStatusEnum = pgEnum("message_status", [
  "new",
  "published",
  "private",
  "reported",
  "deleted",
]);
export const answerStatusEnum = pgEnum("answer_status", [
  "new",
  "published",
  "deleted",
]);
export const verifyMethodEnum = pgEnum("verify_method", ["telegram", "manual"]);
export const verifyStatusEnum = pgEnum("verify_status", [
  "pending",
  "approved",
  "rejected",
  "expired",
]);
export const planStatusEnum = pgEnum("plan_status", ["active", "archived"]);
export const subStatusEnum = pgEnum("sub_status", [
  "active",
  "trialing",
  "past_due",
  "canceled",
  "expired",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "paid",
  "failed",
  "refunded",
  "canceled",
]);
export const templateStatusEnum = pgEnum("template_status", [
  "builtin",
  "pending",
  "approved",
  "rejected",
]);
export const notifCategoryEnum = pgEnum("notif_category", [
  "messages",
  "account",
  "plan",
  "security",
  "platform",
  "marketing",
]);

/* ----------------------------- users ---------------------------- */

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 80 }).notNull(),
    username: varchar("username", { length: 32 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    phoneCountry: varchar("phone_country", { length: 8 }),
    phone: varchar("phone", { length: 20 }),
    governorate: varchar("governorate", { length: 40 }),
    role: userRoleEnum("role").notNull().default("user"),
    status: userStatusEnum("status").notNull().default("unverified"),
    statusNote: text("status_note"),
    avatarUrl: text("avatar_url"),
    avatarKind: varchar("avatar_kind", { length: 12 }).default("none"),
    sessionVersion: integer("session_version").notNull().default(1),
    loginAttempts: integer("login_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    telegramChatId: bigint("telegram_chat_id", { mode: "number" }),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    storageUsedBytes: bigint("storage_used_bytes", { mode: "number" })
      .notNull()
      .default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("users_username_lower_key").on(sql`lower(${t.username})`),
    index("users_status_idx").on(t.status),
    index("users_created_idx").on(t.createdAt),
  ]
);

/* ----------------------------- pages ---------------------------- */

export const pages = pgTable(
  "pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 32 }).notNull(),
    title: varchar("title", { length: 90 }).notNull().default("صفحتي"),
    tagline: varchar("tagline", { length: 140 }),
    templateSlug: varchar("template_slug", { length: 32 })
      .notNull()
      .default("minimal"),
    design: jsonb("design").notNull().default({}),
    visibility: pageVisibilityEnum("visibility").notNull().default("draft"),
    introEnabled: boolean("intro_enabled").notNull().default(false),
    rightClickGuard: boolean("right_click_guard").notNull().default(false),
    watermark: boolean("watermark").notNull().default(false),
    messagesEnabled: boolean("messages_enabled").notNull().default(true),
    anonymousMessages: boolean("anonymous_messages").notNull().default(true),
    customDomain: varchar("custom_domain", { length: 120 }),
    domainVerifiedAt: timestamp("domain_verified_at", { withTimezone: true }),
    lastPublishedAt: timestamp("last_published_at", { withTimezone: true }),
    suspendedAt: timestamp("suspended_at", { withTimezone: true }),
    suspendedReason: text("suspended_reason"),
    version: integer("version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("pages_slug_lower_key").on(sql`lower(${t.slug})`),
    index("pages_user_idx").on(t.userId),
    index("pages_visibility_idx").on(t.visibility),
    index("pages_visibility_updated_idx").on(t.visibility, t.updatedAt),
  ]
);

export const pageVersions = pgTable(
  "page_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 60 }),
    design: jsonb("design").notNull(),
    templateSlug: varchar("template_slug", { length: 32 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("page_versions_page_idx").on(t.pageId, t.createdAt)]
);

/* --------------------------- templates -------------------------- */

export const templates = pgTable(
  "templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 32 }).notNull(),
    name: varchar("name", { length: 60 }).notNull(),
    nameAr: varchar("name_ar", { length: 60 }).notNull(),
    category: varchar("category", { length: 32 }).notNull().default("general"),
    description: text("description"),
    preview: jsonb("preview").notNull().default({}),
    design: jsonb("design").notNull().default({}),
    status: templateStatusEnum("status").notNull().default("builtin"),
    ownerId: uuid("owner_id").references(() => users.id, {
      onDelete: "set null",
    }),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("templates_slug_key").on(t.slug),
    index("templates_status_idx").on(t.status),
  ]
);

export const templateSubmissions = pgTable(
  "template_submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 60 }).notNull(),
    category: varchar("category", { length: 32 }),
    design: jsonb("design").notNull(),
    note: text("note"),
    status: verifyStatusEnum("status").notNull().default("pending"),
    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("template_submissions_status_idx").on(t.status)]
);

/* ---------------------- avatars & assets ------------------------ */

export const avatarLibrary = pgTable(
  "avatar_library",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    label: varchar("label", { length: 60 }).notNull(),
    group: varchar("group", { length: 16 }).notNull().default("neutral"),
    url: text("url").notNull(),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("avatar_library_active_idx").on(t.active, t.sortOrder)]
);

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    mime: varchar("mime", { length: 60 }).notNull(),
    bytes: integer("bytes").notNull().default(0),
    width: integer("width"),
    height: integer("height"),
    scope: varchar("scope", { length: 12 }).notNull().default("public"),
    usedInPage: boolean("used_in_page").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("assets_user_idx").on(t.userId, t.createdAt)]
);

/* --------------------- messages & questions -------------------- */

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    senderName: varchar("sender_name", { length: 60 }),
    body: text("body").notNull(),
    isAnonymous: boolean("is_anonymous").notNull().default(true),
    status: messageStatusEnum("status").notNull().default("new"),
    ipHash: varchar("ip_hash", { length: 40 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("messages_page_idx").on(t.pageId, t.status, t.createdAt),
  ]
);

export const customQuestions = pgTable(
  "custom_questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 24 }).notNull(),
    question: varchar("question", { length: 220 }).notNull(),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("custom_questions_slug_key").on(t.slug),
    index("custom_questions_page_idx").on(t.pageId),
  ]
);

export const customAnswers = pgTable(
  "custom_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => customQuestions.id, { onDelete: "cascade" }),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    senderName: varchar("sender_name", { length: 60 }),
    answer: text("answer").notNull(),
    status: answerStatusEnum("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("custom_answers_page_idx").on(t.pageId, t.status)]
);

/* ------------------------ notifications ------------------------- */

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    category: notifCategoryEnum("category").notNull().default("platform"),
    title: varchar("title", { length: 120 }).notNull(),
    body: text("body"),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    dismissedAt: timestamp("dismissed_at", { withTimezone: true }),
    dedupeKey: varchar("dedupe_key", { length: 90 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId, t.readAt, t.createdAt),
    uniqueIndex("notifications_dedupe_key").on(t.dedupeKey),
  ]
);

/* ---------------------- plans & payments ------------------------ */

export const plans = pgTable(
  "plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: varchar("slug", { length: 32 }).notNull(),
    name: varchar("name", { length: 60 }).notNull(),
    nameAr: varchar("name_ar", { length: 60 }).notNull(),
    description: text("description"),
    priceMonthly: integer("price_monthly").notNull().default(0),
    priceYearly: integer("price_yearly").notNull().default(0),
    currency: varchar("currency", { length: 8 }).notNull().default("EGP"),
    limits: jsonb("limits").notNull().default({}),
    features: jsonb("features").notNull().default({}),
    status: planStatusEnum("status").notNull().default("active"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("plans_slug_key").on(t.slug)]
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id),
    status: subStatusEnum("status").notNull().default("active"),
    period: varchar("period", { length: 10 }).notNull().default("monthly"),
    priceSnapshot: integer("price_snapshot").notNull().default(0),
    currency: varchar("currency", { length: 8 }).notNull().default("EGP"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
  },
  (t) => [
    index("subscriptions_user_idx").on(t.userId, t.status),
    index("subscriptions_expiry_idx").on(t.expiresAt),
    index("subscriptions_user_status_expiry_idx").on(t.userId, t.status, t.expiresAt),
  ]
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").references(() => plans.id),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id),
    amount: integer("amount").notNull(),
    currency: varchar("currency", { length: 8 }).notNull().default("EGP"),
    priceSnapshot: integer("price_snapshot").notNull(),
    period: varchar("period", { length: 10 }).notNull().default("monthly"),
    status: paymentStatusEnum("status").notNull().default("pending"),
    method: varchar("method", { length: 24 }).notNull().default("manual"),
    providerRef: varchar("provider_ref", { length: 90 }),
    couponCode: varchar("coupon_code", { length: 32 }),
    note: text("note"),
    senderPhone: varchar("sender_phone", { length: 20 }),
    proofSubmittedAt: timestamp("proof_submitted_at", { withTimezone: true }),
    decidedBy: uuid("decided_by").references(() => users.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("payments_user_idx").on(t.userId, t.createdAt),
    index("payments_status_idx").on(t.status),
  ]
);

export const coupons = pgTable(
  "coupons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull(),
    percentOff: integer("percent_off"),
    amountOff: integer("amount_off"),
    maxUses: integer("max_uses"),
    usedCount: integer("used_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("coupons_code_key").on(sql`lower(${t.code})`)]
);

/* --------------------- verification flow ------------------------ */

export const verificationRequests = pgTable(
  "verification_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 12 }).notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    method: verifyMethodEnum("method").notNull(),
    status: verifyStatusEnum("status").notNull().default("pending"),
    codeExpiresAt: timestamp("code_expires_at", { withTimezone: true }),
    codeUsedAt: timestamp("code_used_at", { withTimezone: true }),
    message: text("message"),
    decidedBy: uuid("decided_by").references(() => users.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionNote: text("decision_note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("verification_requests_code_key").on(t.code),
    index("verification_requests_user_idx").on(t.userId, t.status),
    index("verification_requests_status_idx").on(t.status, t.createdAt),
  ]
);

/* ------------------------- platform ----------------------------- */

export const adminSettings = pgTable("admin_settings", {
  key: varchar("key", { length: 60 }).primaryKey(),
  value: jsonb("value").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedBy: uuid("updated_by").references(() => users.id),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id),
    actorLabel: varchar("actor_label", { length: 90 }),
    action: varchar("action", { length: 60 }).notNull(),
    targetType: varchar("target_type", { length: 32 }),
    targetId: varchar("target_id", { length: 64 }),
    meta: jsonb("meta").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audit_logs_created_idx").on(t.createdAt),
    index("audit_logs_actor_idx").on(t.actorId),
  ]
);

export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 120 }).primaryKey(),
  count: integer("count").notNull().default(0),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  cooldownUntil: timestamp("cooldown_until", { withTimezone: true }),
  strikes: integer("strikes").notNull().default(0),
});

/* --------------------- analytics (aggregated) ------------------- */

export const analyticsDaily = pgTable(
  "analytics_daily",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    visits: integer("visits").notNull().default(0),
    uniques: integer("uniques").notNull().default(0),
  },
  (t) => [uniqueIndex("analytics_daily_key").on(t.pageId, t.day)]
);

export const analyticsCounters = pgTable(
  "analytics_counters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    kind: varchar("kind", { length: 16 }).notNull(),
    label: varchar("label", { length: 80 }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [
    uniqueIndex("analytics_counters_key").on(t.pageId, t.day, t.kind, t.label),
  ]
);

/* Uniques are tracked as salted hashes with short retention so we can
   count roughly-unique visitors without keeping identifying data. */
export const analyticsVisitors = pgTable(
  "analytics_visitors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    visitorHash: varchar("visitor_hash", { length: 40 }).notNull(),
  },
  (t) => [
    uniqueIndex("analytics_visitors_key").on(t.pageId, t.day, t.visitorHash),
    index("analytics_visitors_day_idx").on(t.day),
  ]
);

export const badges = pgTable(
  "badges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 32 }).notNull(),
    awardedAt: timestamp("awarded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("badges_user_code_key").on(t.userId, t.code), index("badges_awarded_idx").on(t.awardedAt)]
);

/* ------------------- moderation & announcements ---------------- */

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    reason: varchar("reason", { length: 24 }).notNull(),
    details: text("details"),
    reporterHash: varchar("reporter_hash", { length: 40 }),
    status: varchar("status", { length: 16 }).notNull().default("open"),
    decisionNote: text("decision_note"),
    decidedBy: uuid("decided_by").references(() => users.id),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("reports_status_idx").on(t.status, t.createdAt),
    index("reports_page_idx").on(t.pageId),
  ]
);

export const blockedSenders = pgTable("blocked_senders", {
  ipHash: varchar("ip_hash", { length: 40 }).primaryKey(),
  reason: text("reason"),
  blockedBy: uuid("blocked_by").references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (t) => [index("blocked_senders_expiry_idx").on(t.expiresAt)]);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 120 }).notNull(),
    body: text("body"),
    audience: varchar("audience", { length: 24 }).notNull().default("all"),
    href: text("href"),
    recipients: integer("recipients").notNull().default(0),
    createdBy: uuid("created_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("announcements_created_idx").on(t.createdAt)]
);

export type User = typeof users.$inferSelect;
export type Page = typeof pages.$inferSelect;
export type Plan = typeof plans.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Template = typeof templates.$inferSelect;
export type Notification = typeof notifications.$inferSelect;

export const pageLikes = pgTable(
  "page_likes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("page_likes_page_user_key").on(t.pageId, t.userId),
    index("page_likes_page_idx").on(t.pageId),
  ]
);

export const pageFollows = pgTable(
  "page_follows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    followerId: uuid("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("page_follows_page_follower_key").on(t.pageId, t.followerId),
    index("page_follows_page_idx").on(t.pageId),
  ]
);

export const pageComments = pgTable(
  "page_comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pageId: uuid("page_id")
      .notNull()
      .references(() => pages.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: varchar("status", { length: 16 }).notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("page_comments_page_status_idx").on(t.pageId, t.status, t.createdAt),
  ]
);
