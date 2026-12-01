"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { signupAction, loginAction, type FormState } from "@/lib/actions/auth";
import { COUNTRY_CODES, GOVERNORATES, PASSWORD_MIN } from "@/lib/constants";
import { Icon } from "./icons";

function Field({
  label,
  name,
  type = "text",
  hint,
  error,
  autoComplete,
  defaultValue,
  children,
  required = true,
  dir,
}: {
  label: string;
  name: string;
  type?: string;
  hint?: string;
  error?: string;
  autoComplete?: string;
  defaultValue?: string;
  children?: React.ReactNode;
  required?: boolean;
  dir?: "ltr" | "rtl";
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 flex items-baseline justify-between gap-3 text-[13.5px] font-bold"
      >
        {label}
        {hint && <span className="text-[11.5px] font-normal text-ink-3">{hint}</span>}
      </label>
      {children ?? (
        <input
          id={name}
          name={name}
          type={type}
          required={required}
          dir={dir}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          className="field"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${name}-err` : undefined}
        />
      )}
      {error && (
        <p id={`${name}-err`} className="mt-2 flex items-start gap-1.5 text-[12.5px] text-accent">
          <Icon name="alert" size={14} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordInput({
  name,
  autoComplete,
  minLength,
}: {
  name: string;
  autoComplete?: string;
  minLength?: number;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={name}
        name={name}
        type={show ? "text" : "password"}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        className="field pe-12"
        style={{ direction: "ltr", textAlign: "left" }}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute end-3 top-1/2 -translate-y-1/2 text-ink-3 transition-colors hover:text-ink"
        aria-label={show ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
        tabIndex={0}
      >
        <Icon name={show ? "eye-off" : "eye"} size={18} />
      </button>
    </div>
  );
}

function ErrorBox({ state }: { state: FormState }) {
  if (!state.error) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-3 border border-accent bg-accent/8 p-4 text-[13.5px] leading-7"
    >
      <Icon name="alert" size={17} className="mt-1 shrink-0 text-accent" />
      <p>{state.error}</p>
    </div>
  );
}

/* ---------------------------- signup ---------------------------- */

export function SignupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    signupAction,
    {}
  );
  const [username, setUsername] = useState("");
  const [check, setCheck] = useState<{
    status: "idle" | "checking" | "ok" | "taken" | "invalid";
    message?: string;
  }>({ status: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const u = username.trim().toLowerCase();
    if (timer.current) clearTimeout(timer.current);
    if (u.length < 3) {
      setCheck({ status: "idle" });
      return;
    }
    setCheck({ status: "checking" });
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/username?u=${encodeURIComponent(u)}`);
        const data = await res.json();
        if (res.status === 429) {
          setCheck({
            status: "invalid",
            message: "محاولات كثيرة. تحقق لاحقًا — التسجيل النهائي يظل محميًا بقاعدة البيانات.",
          });
          return;
        }
        setCheck(
          data.available
            ? { status: "ok", message: "الاسم متاح." }
            : {
                status: data.reason === "format" || data.reason === "reserved" ? "invalid" : "taken",
                message: data.message ?? "الاسم مستخدم بالفعل.",
              }
        );
      } catch {
        setCheck({ status: "idle" });
      }
    }, 450);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [username]);

  return (
    <form action={action} className="space-y-6" noValidate>
      <ErrorBox state={state} />

      <Field
        label="الاسم الكامل"
        name="name"
        autoComplete="name"
        error={state.fieldErrors?.name}
        hint="كما تريد أن يظهر للزوّار"
      />

      <div>
        <Field
          label="اسم المستخدم"
          name="username"
          hint="حروف إنجليزية صغيرة وأرقام"
          error={state.fieldErrors?.username}
          autoComplete="username"
        >
          <input
            id="username"
            name="username"
            className="field"
            dir="ltr"
            placeholder="e.g. nour.dev"
            required
            value={username}
            onChange={(e) =>
              setUsername(e.target.value.replace(/\s/g, "").toLowerCase())
            }
            aria-describedby="username-status"
            autoComplete="off"
            style={{ textAlign: "left" }}
          />
        </Field>
        <p
          id="username-status"
          className="mt-2 flex items-center gap-2 text-[12.5px]"
          aria-live="polite"
        >
          {check.status === "checking" && (
            <>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-3" />
              <span className="text-ink-3">جارٍ التحقق من التوفر…</span>
            </>
          )}
          {check.status === "ok" && (
            <>
              <Icon name="check" size={14} className="text-accent" />
              <span className="text-accent">{check.message}</span>
            </>
          )}
          {(check.status === "taken" || check.status === "invalid") && (
            <>
              <Icon name="alert" size={14} className="text-accent" />
              <span className="text-accent">{check.message}</span>
            </>
          )}
          {check.status === "idle" && (
            <span className="text-ink-3">
              التحقق أثناء الكتابة مساعدة فقط — الحسم النهائي في قاعدة البيانات.
            </span>
          )}
        </p>
      </div>

      <Field
        label="كلمة السر"
        name="password"
        hint="٨ أحرف على الأقل"
        error={state.fieldErrors?.password}
      >
        <PasswordInput name="password" autoComplete="new-password" minLength={PASSWORD_MIN} />
      </Field>

      <div className="w-full min-w-0">
        <label
          htmlFor="phone"
          className="mb-2 block text-[13.5px] font-bold"
        >
          رقم الهاتف
        </label>
        <div className="w-full min-w-0 space-y-2">
          <select
            name="phoneCountry"
            className="field w-full min-w-0"
            defaultValue="+20"
            aria-label="كود الدولة"
          >
            {COUNTRY_CODES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label} {c.code}
              </option>
            ))}
          </select>
          <input
            id="phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            required
            dir="ltr"
            placeholder="10 1234 5678"
            className="field w-full min-w-0"
            style={{ textAlign: "left" }}
            autoComplete="tel-national"
          />
        </div>
        <p className="mt-2 text-[11.5px] leading-6 text-ink-3">
          نتحقق من التنسيق فقط، ولا نرسل رمز تحقق. رقمك لا يظهر في صفحتك العامة.
        </p>
        {state.fieldErrors?.phone && (
          <p className="mt-2 text-[12.5px] text-accent">{state.fieldErrors.phone}</p>
        )}
      </div>

      <Field
        label="المحافظة"
        name="governorate"
        error={state.fieldErrors?.governorate}
      >
        <select name="governorate" className="field" defaultValue="" required>
          <option value="" disabled>
            اختر المحافظة
          </option>
          {GOVERNORATES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </Field>

      <fieldset className="space-y-3 border border-rule p-4">
        <legend className="label px-2 text-ink-3">الموافقات الإلزامية</legend>
        <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-7">
          <input
            type="checkbox"
            name="acceptPrivacy"
            required
            className="mt-1.5 h-4 w-4 accent-[var(--accent)]"
          />
          <span>
            أقرّ بأنني قرأت ووافقت على{" "}
            <Link href="/privacy" target="_blank" className="link-ink">
              سياسة الخصوصية
            </Link>
            .
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 text-[13px] leading-7">
          <input
            type="checkbox"
            name="acceptTerms"
            required
            className="mt-1.5 h-4 w-4 accent-[var(--accent)]"
          />
          <span>
            أقرّ بأنني قرأت ووافقت على{" "}
            <Link href="/terms" target="_blank" className="link-ink">
              شروط الاستخدام
            </Link>
            .
          </span>
        </label>
      </fieldset>

      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "جارٍ إنشاء الحساب…" : "إنشاء الحساب"}
        {!pending && <Icon name="arrow" size={17} />}
      </button>

      <p className="text-center text-[13.5px] text-ink-2">
        لديك حساب بالفعل؟{" "}
        <Link href="/login" className="link-ink font-semibold">
          سجّل الدخول
        </Link>
      </p>
    </form>
  );
}

/* ----------------------------- login ---------------------------- */

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    loginAction,
    {}
  );

  return (
    <form action={action} className="space-y-6" noValidate>
      <ErrorBox state={state} />

      <Field
        label="اسم المستخدم"
        name="identifier"
        autoComplete="username"
        error={state.fieldErrors?.identifier}
        hint="بدون @"
      />

      <Field label="كلمة السر" name="password">
        <PasswordInput name="password" autoComplete="current-password" />
      </Field>

      <div className="flex items-center justify-between">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
          <input type="checkbox" name="remember" className="h-4 w-4 accent-[var(--accent)]" />
          تذكّرني
        </label>
        <Link href="/login#recover" className="link-ink text-[13px]">
          نسيت كلمة السر؟
        </Link>
      </div>

      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "جارٍ التحقق…" : "تسجيل الدخول"}
        {!pending && <Icon name="arrow" size={17} />}
      </button>

      <p className="text-center text-[13.5px] text-ink-2">
        ليس لديك حساب؟{" "}
        <Link href="/signup" className="link-ink font-semibold">
          أنشئ حسابًا جديدًا
        </Link>
      </p>
    </form>
  );
}