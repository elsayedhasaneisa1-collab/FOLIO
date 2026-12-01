"use client";

import { useState } from "react";
import { useTheme } from "@/components/theme-provider";
import { Icon } from "@/components/icons";
import { logoutAction } from "@/lib/actions/auth";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      className="flex h-8 w-8 items-center justify-center border border-rule text-ink-3 transition-colors hover:text-ink"
      aria-label={theme === "dark" ? "الوضع الفاتح" : "الوضع الداكن"}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} size={15} />
    </button>
  );
}

export function LogoutButton() {
  return (
    <form action={logoutAction} className="ms-auto">
      <button
        type="submit"
        className="flex items-center gap-1.5 text-[11px] text-ink-3 transition-colors hover:text-accent"
      >
        <Icon name="logout" size={13} />
        خروج
      </button>
    </form>
  );
}

export function CopyButton({
  value,
  label = "نسخ الرابط",
  className = "",
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          /* clipboard unavailable */
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className={`btn btn-ghost ${className}`}
    >
      <Icon name={copied ? "check" : "copy"} size={15} />
      {copied ? "تم النسخ" : label}
    </button>
  );
}

export function ToggleSwitch({
  name,
  defaultChecked,
  label,
  hint,
}: {
  name: string;
  defaultChecked: boolean;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-[13.5px] font-semibold">{label}</span>
        {hint && (
          <span className="mt-1 block text-[11.5px] leading-6 text-ink-3">
            {hint}
          </span>
        )}
      </span>
      <span className="relative mt-1 inline-flex shrink-0">
        <input
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          className="peer sr-only"
        />
        <span className="h-6 w-11 border border-rule-strong bg-surface-3 transition-colors peer-checked:border-accent peer-checked:bg-accent" />
        <span className="absolute top-1 right-1 h-4 w-4 bg-ink transition-transform peer-checked:-translate-x-5 peer-checked:bg-white" />
      </span>
    </label>
  );
}
