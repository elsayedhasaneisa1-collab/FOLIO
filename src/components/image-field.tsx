"use client";

import { useRef, useState } from "react";
import { compressImage, formatBytes } from "@/lib/image-client";
import { Icon } from "@/components/icons";

type Phase = "idle" | "compress" | "upload" | "done" | "error";

/**
 * Image input: paste an https link OR pick a photo from the phone's gallery.
 * Picked photos are shrunk on the device first, re-checked and re-encoded by
 * the server, and only the resulting URL is saved — no image data ever goes
 * into the database.
 */
export function ImageField({
  value,
  onChange,
  kind = "image",
  placeholder = "https://…",
}: {
  value: string;
  onChange: (url: string) => void;
  kind?: "avatar" | "image";
  placeholder?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ phase: Phase; msg?: string }>({ phase: "idle" });
  const busy = state.phase === "compress" || state.phase === "upload";

  async function pick(file: File) {
    setState({ phase: "compress" });
    try {
      const c = await compressImage(
        file,
        kind === "avatar"
          ? { maxSide: 512, square: true, quality: 0.85 }
          : { maxSide: 1600, quality: 0.8 }
      );

      setState({ phase: "upload" });
      const fd = new FormData();
      fd.append("file", c.blob, kind === "avatar" ? "avatar.webp" : "image.webp");
      fd.append("kind", kind);

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState({
          phase: "error",
          msg:
            data.error ??
            (res.status === 429
              ? "رفعت صورًا كثيرة. حاول بعد قليل."
              : "تعذّر رفع الصورة."),
        });
        return;
      }

      onChange(data.url);
      setState({
        phase: "done",
        msg: `تم الضغط من ${formatBytes(file.size)} إلى ${formatBytes(data.bytes)}.`,
      });
    } catch {
      setState({ phase: "error", msg: "تعذّر قراءة الصورة. جرّب صورة أخرى." });
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={value}
            src={value}
            alt=""
            className="h-12 w-12 shrink-0 border border-rule object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center border border-dashed border-rule text-ink-3"
          >
            <Icon name="image" size={18} />
          </span>
        )}
        <input
          className="field !py-2"
          dir="ltr"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, 600))}
          aria-label="رابط الصورة"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-ghost !py-2 text-[12px]"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Icon name="image" size={15} />
          {state.phase === "compress"
            ? "جارٍ الضغط…"
            : state.phase === "upload"
              ? "جارٍ الرفع…"
              : "اختيار من المعرض"}
        </button>
        {value && (
          <button
            type="button"
            className="btn btn-ghost !py-2 text-[12px]"
            disabled={busy}
            onClick={() => {
              onChange("");
              setState({ phase: "idle" });
            }}
          >
            <Icon name="trash" size={15} />
            إزالة
          </button>
        )}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = ""; // allow picking the same photo again
          if (f) void pick(f);
        }}
      />

      <p
        aria-live="polite"
        className={`text-[11.5px] leading-6 ${
          state.phase === "error" ? "text-accent" : "text-ink-3"
        }`}
      >
        {state.msg ??
          "تُصغَّر الصورة تلقائيًا على جهازك قبل الرفع لتوفير الباقة والمساحة."}
      </p>
    </div>
  );
}
