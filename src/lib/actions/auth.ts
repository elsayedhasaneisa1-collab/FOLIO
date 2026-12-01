"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { pages, users } from "@/db/schema";
import {
  clearSessionCookie,
  clientIp,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { writeAudit, notify, getSetting, getMaintenance, DEFAULT_SETTINGS } from "@/lib/ops";
import { emptyDesign } from "@/lib/design";
import {
  COUNTRY_CODES,
  GOVERNORATES,
  PASSWORD_MIN,
  RESERVED_USERNAMES,
  USERNAME_RE,
} from "@/lib/constants";

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  ok?: boolean;
  notice?: string;
};

const signupSchema = z.object({
  name: z.string().trim().min(2, "الاسم قصير جدًا").max(80),
  username: z.string().trim().min(3).max(30),
  password: z.string().min(PASSWORD_MIN, "كلمة السر يجب ألا تقل عن 8 أحرف").max(200),
  phoneCountry: z.string().max(8),
  phone: z.string().trim().min(6).max(15),
  governorate: z.string().trim().min(2).max(40),
  acceptPrivacy: z.literal("on", { message: "يجب الموافقة على سياسة الخصوصية" }),
  acceptTerms: z.literal("on", { message: "يجب الموافقة على شروط الاستخدام" }),
});

export async function signupAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const maint = await getMaintenance();
  if (maint.enabled) {
    return { error: `التسجيل متوقف مؤقتًا. ${maint.message}` };
  }

  const ip = await clientIp();
  const verdict = await rateLimit("signup", ip);
  if (!verdict.ok) {
    return {
      error: `محاولات كثيرة خلال وقت قصير. حاول بعد ${Math.ceil(verdict.retryAfter / 60)} دقيقة.`,
    };
  }

  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    username: String(formData.get("username") ?? "").toLowerCase(),
    password: formData.get("password"),
    phoneCountry: formData.get("phoneCountry"),
    phone: formData.get("phone"),
    governorate: formData.get("governorate"),
    acceptPrivacy: formData.get("acceptPrivacy"),
    acceptTerms: formData.get("acceptTerms"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0])] = issue.message;
    }
    return { error: "راجع الحقول المميزة وحاول مرة أخرى.", fieldErrors };
  }

  const d = parsed.data;

  if (!USERNAME_RE.test(d.username) || RESERVED_USERNAMES.has(d.username)) {
    return {
      fieldErrors: {
        username:
          "اسم المستخدم غير صالح: من 3 إلى 30 حرفًا إنجليزية صغيرة أو رقمًا، مع النقطة والشرطة في الوسط فقط.",
      },
    };
  }
  if (!COUNTRY_CODES.some((c) => c.code === d.phoneCountry)) {
    return { fieldErrors: { phone: "اختر كود دولة صحيحًا." } };
  }
  const digits = d.phone.replace(/\D/g, "");
  if (digits.length < 6 || digits.length > 12) {
    return { fieldErrors: { phone: "رقم الهاتف غير مكتمل." } };
  }
  if (!GOVERNORATES.includes(d.governorate as (typeof GOVERNORATES)[number])) {
    return { fieldErrors: { governorate: "اختر محافظة من القائمة." } };
  }

  // Final uniqueness check lives in the DB (UNIQUE index) — the UI check
  // is only a convenience and is never trusted.
  let sessionUser: { id: string; sessionVersion: number } | undefined;
  try {
    const rows = await db.execute<{ id: string }>(
      sql`INSERT INTO users (name, username, password_hash, phone_country, phone, governorate)
          VALUES (${d.name}, ${d.username}, ${hashPassword(d.password)}, ${d.phoneCountry}, ${digits}, ${d.governorate})
          RETURNING id`
    );
    const userId = (rows.rows ?? [])[0]?.id as string;
    if (!userId) return { error: "تعذّر إنشاء الحساب. حاول مرة أخرى." };

    await db.execute(
      sql`INSERT INTO pages (user_id, slug, title, tagline, design)
          VALUES (${userId}, ${d.username}, ${"صفحة " + d.name}, ${""}, ${JSON.stringify(emptyDesign())}::jsonb)`
    );

    await writeAudit({
      actorId: userId,
      actorLabel: d.username,
      action: "auth.signup",
      targetType: "user",
      targetId: userId,
    });

    await notify({
      userId,
      category: "account",
      title: "أهلاً بك في FOLIO",
      body: "حسابك أُنشئ بنجاح. بقيت خطوة التفعيل لبدء النشر.",
      href: "/dashboard#activate",
      dedupeKey: `welcome:${userId}`,
    });

    const user = await db
      .select({ id: users.id, sessionVersion: users.sessionVersion })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    sessionUser = user[0];
  } catch (err) {
    const msg = String(err);
    if (/users_username_lower_key|duplicate key/i.test(msg)) {
      return {
        fieldErrors: { username: "اسم المستخدم هذا مستخدم بالفعل. جرّب اسمًا آخر." },
      };
    }
    console.error("[signup]", err);
    return { error: "حدث خطأ غير متوقع أثناء إنشاء الحساب." };
  }

  // redirect() works by throwing, so it must live outside the try/catch —
  // otherwise a successful signup is reported as an error.
  if (!sessionUser) {
    return { error: "تم إنشاء الحساب. سجّل الدخول من صفحة الدخول." };
  }
  await setSessionCookie(sessionUser);
  redirect("/dashboard");
}

const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(80),
  password: z.string().min(1).max(200),
});

export async function loginAction(
  _prev: FormState,
  formData: FormData
): Promise<FormState> {
  const ip = await clientIp();
  const identifier = String(formData.get("identifier") ?? "").trim().toLowerCase();
  const verdict = await rateLimit("login", `${ip}|${identifier}`);
  if (!verdict.ok) {
    return {
      error: `محاولات دخول كثيرة. حاول بعد ${Math.ceil(verdict.retryAfter / 60)} دقيقة.`,
    };
  }

  const parsed = loginSchema.safeParse({
    identifier,
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "أدخل اسم المستخدم وكلمة السر." };
  }

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.username, identifier))
    .limit(1);

  // Look up case-insensitively when needed, without revealing which exists.
  const found =
    rows[0] ??
    (
      await db.execute(
        sql`SELECT * FROM users WHERE lower(username) = ${identifier} LIMIT 1`
      )
    ).rows?.[0];

  const user = found as unknown as typeof users.$inferSelect | undefined;

  const genericError =
    "بيانات الدخول غير صحيحة، أو أن الحساب غير موجود.";

  if (!user) {
    return { error: genericError };
  }

  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
    const mins = Math.ceil(
      (new Date(user.lockedUntil).getTime() - Date.now()) / 60000
    );
    return {
      error: `تم إيقاف تسجيل الدخول مؤقتًا لحماية الحساب. حاول بعد ${mins} دقيقة.`,
    };
  }

  if (!verifyPassword(parsed.data.password, user.passwordHash)) {
    const attempts = (user.loginAttempts ?? 0) + 1;
    const lock = attempts >= 5 ? new Date(Date.now() + 15 * 60_000) : null;
    await db
      .update(users)
      .set({ loginAttempts: attempts, lockedUntil: lock })
      .where(eq(users.id, user.id));
    if (lock) {
      await notify({
        userId: user.id,
        category: "security",
        title: "محاولات دخول متكررة",
        body: "أُوقف تسجيل الدخول مؤقتًا بعد محاولات فاشلة متتالية. إذا لم تكن أنت، غيّر كلمة السر.",
        href: "/dashboard/account",
        dedupeKey: `lock:${user.id}:${Date.now()}`,
      });
    }
    return { error: genericError };
  }

  await db
    .update(users)
    .set({ loginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await setSessionCookie(user);
  await writeAudit({
    actorId: user.id,
    actorLabel: user.username,
    action: "auth.login",
    targetType: "user",
    targetId: user.id,
  });
  redirect("/dashboard");
}

export async function logoutAction() {
  const ip = await clientIp();
  await rateLimit("login", `logout:${ip}`);
  await clearSessionCookie();
  redirect("/login");
}
