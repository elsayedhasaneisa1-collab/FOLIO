"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "@/components/icons";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the digest only — never the payload or any user content.
    console.error("[folio]", error?.digest ?? "unknown");
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface px-6 py-20">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-3">
          <span className="h-px w-10 bg-accent" />
          <span className="label text-accent">حدث خطأ</span>
        </div>
        <div className="mt-6 flex h-14 w-14 items-center justify-center border border-accent text-accent">
          <Icon name="alert" size={24} />
        </div>
        <h1 className="display mt-7 text-[2.1rem] font-bold leading-tight">
          لم نتمكن من عرض هذه الصفحة
        </h1>
        <p className="mt-4 text-[15.5px] leading-9 text-ink-2">
          حدث خطأ غير متوقع. جرّب إعادة التحميل، وإذا استمرت المشكلة فتواصل مع
          الدعم. لم نفقد بياناتك المحفوظة.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button onClick={reset} className="btn btn-primary">
            إعادة المحاولة
          </button>
          <Link href="/" className="btn btn-ghost">
            العودة إلى الرئيسية
          </Link>
        </div>
      </div>
    </main>
  );
}
