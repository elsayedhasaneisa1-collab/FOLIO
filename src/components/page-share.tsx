"use client";

import { useState } from "react";
import { Icon } from "./icons";

export function PageShare({
  url,
  qrDataUrl,
  title,
}: {
  url: string;
  qrDataUrl?: string | null;
  title: string;
}) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const wa = `https://wa.me/?text=${encodeURIComponent(`${title} — ${url}`)}`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={copy} className="btn btn-ghost" type="button">
        <Icon name={copied ? "check" : "copy"} size={16} />
        {copied ? "تم النسخ" : "نسخ الرابط"}
      </button>

      <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2.2a9.8 9.8 0 0 0-8.4 14.9L2.1 22l5.1-1.4A9.8 9.8 0 1 0 12 2.2zm5.7 14c-.2.7-1.3 1.3-1.9 1.4-.5.1-1.1.2-3.4-.7-2.9-1.2-4.8-4.2-4.9-4.4-.2-.2-1.2-1.7-1.2-3.1s.7-2.2 1-2.6c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.3.3c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2 1.3 2.3 1.5.3.1.5.1.7-.1l.9-1c.2-.2.4-.2.6-.1l2 .9c.2.1.4.2.4.3.1.1.1.5-.1 1z" />
        </svg>
        مشاركة على واتساب
      </a>

      {qrDataUrl && (
        <button
          onClick={() => setShowQr((v) => !v)}
          className="btn btn-ghost"
          type="button"
          aria-expanded={showQr}
        >
          <Icon name="qr" size={16} />
          {showQr ? "إخفاء QR" : "كود QR"}
        </button>
      )}

      {showQr && qrDataUrl && (
        <div className="w-full pt-4">
          <div className="inline-block border border-rule bg-white p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrDataUrl}
              alt={`كود QR لرابط ${title}`}
              width={168}
              height={168}
            />
          </div>
          <p className="mt-3 text-[12px] text-ink-3">
            امسح الكود للانتقال إلى الصفحة مباشرة.
          </p>
        </div>
      )}
    </div>
  );
}

/* -------------------------- message form ------------------------ */

type MsgState = { status: "idle" | "sending" | "ok" | "error"; message?: string };

export function MessageForm({
  slug,
  allowAnonymous,
}: {
  slug: string;
  allowAnonymous: boolean;
}) {
  const [anon, setAnon] = useState(allowAnonymous);
  const [state, setState] = useState<MsgState>({ status: "idle" });
  const [remaining, setRemaining] = useState(800);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          senderName: fd.get("senderName") ?? undefined,
          body: String(fd.get("body") ?? ""),
          anonymous: fd.get("anonymous") === "on",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState({ status: "error", message: data.error ?? "تعذّر الإرسال." });
        return;
      }
      setState({ status: "ok", message: data.message });
      form.reset();
      setRemaining(800);
    } catch {
      setState({ status: "error", message: "تعذّر الاتصال. حاول مجددًا." });
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {allowAnonymous && (
        <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px]">
          <input
            type="checkbox"
            name="anonymous"
            checked={anon}
            onChange={(e) => setAnon(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          إرسال كرسالة مجهولة
        </label>
      )}

      {!anon && (
        <input
          name="senderName"
          className="field"
          placeholder="اسمك (سيظهر لصاحب الصفحة)"
          maxLength={60}
        />
      )}

      <textarea
        name="body"
        required
        rows={4}
        maxLength={800}
        onChange={(e) => setRemaining(800 - e.target.value.length)}
        placeholder="اكتب رسالتك هنا…"
        className="field resize-y"
      />
      <div className="flex items-center justify-between">
        <span className="num text-[11px] text-ink-3">{remaining} حرف متبقٍ</span>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={state.status === "sending"}
        >
          {state.status === "sending" ? "جارٍ الإرسال…" : "إرسال الرسالة"}
          <Icon name="send" size={15} />
        </button>
      </div>

      {state.status === "ok" && (
        <p role="status" className="flex items-start gap-2 border border-accent bg-accent/8 p-3 text-[13px] leading-7">
          <Icon name="check" size={16} className="mt-1 shrink-0 text-accent" />
          {state.message}
        </p>
      )}
      {state.status === "error" && (
        <p role="alert" className="flex items-start gap-2 border border-accent bg-accent/8 p-3 text-[13px] leading-7">
          <Icon name="alert" size={16} className="mt-1 shrink-0 text-accent" />
          {state.message}
        </p>
      )}
    </form>
  );
}

/* ------------------------ question form ------------------------- */

export function AnswerForm({ slug }: { slug: string }) {
  const [state, setState] = useState<MsgState>({ status: "idle" });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/messages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: slug,
          senderName: fd.get("senderName") ?? undefined,
          answer: String(fd.get("answer") ?? ""),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState({ status: "error", message: data.error ?? "تعذّر الإرسال." });
        return;
      }
      setState({ status: "ok", message: data.message });
      form.reset();
    } catch {
      setState({ status: "error", message: "تعذّر الاتصال. حاول مجددًا." });
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <input name="senderName" className="field" placeholder="اسمك (اختياري)" maxLength={60} />
      <textarea
        name="answer"
        required
        rows={5}
        maxLength={800}
        placeholder="اكتب إجابتك…"
        className="field resize-y"
      />
      <button type="submit" className="btn btn-primary" disabled={state.status === "sending"}>
        {state.status === "sending" ? "جارٍ الإرسال…" : "إرسال الإجابة"}
        <Icon name="send" size={15} />
      </button>

      {state.status === "ok" && (
        <p role="status" className="flex items-start gap-2 border border-accent bg-accent/8 p-3 text-[13px] leading-7">
          <Icon name="check" size={16} className="mt-1 shrink-0 text-accent" />
          {state.message}
        </p>
      )}
      {state.status === "error" && (
        <p role="alert" className="flex items-start gap-2 border border-accent bg-accent/8 p-3 text-[13px] leading-7">
          <Icon name="alert" size={16} className="mt-1 shrink-0 text-accent" />
          {state.message}
        </p>
      )}
    </form>
  );
}


/* --------------------------- report page ------------------------ */

const REASONS: [string, string][] = [
  ["abuse", "محتوى مسيء أو مهين"],
  ["impersonation", "انتحال شخصية"],
  ["scam", "احتيال أو رابط مشبوه"],
  ["privacy", "نشر بيانات شخصية"],
  ["other", "سبب آخر"],
];

export function ReportButton({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("abuse");
  const [details, setDetails] = useState("");
  const [state, setState] = useState<{ status: "idle" | "sending" | "ok" | "error"; text?: string }>({
    status: "idle",
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ status: "sending" });
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, reason, details: details || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState({ status: "error", text: data.error ?? "تعذّر إرسال البلاغ." });
        return;
      }
      setState({ status: "ok", text: data.message });
      setDetails("");
    } catch {
      setState({ status: "error", text: "تعذّر الاتصال. حاول مجددًا." });
    }
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-[12px] underline underline-offset-4 opacity-60 hover:opacity-100"
        aria-expanded={open}
      >
        الإبلاغ عن هذه الصفحة
      </button>

      {open && (
        <form onSubmit={submit} className="mt-4 space-y-3 border border-current/20 p-4">
          <label className="block text-[12.5px] font-bold">
            سبب البلاغ
            <select
              className="field mt-2"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              {REASONS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <textarea
            className="field"
            rows={3}
            maxLength={500}
            placeholder="تفاصيل إضافية (اختياري)"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
          <button
            type="submit"
            className="btn btn-ghost"
            disabled={state.status === "sending" || state.status === "ok"}
          >
            {state.status === "sending" ? "جارٍ الإرسال…" : "إرسال البلاغ"}
          </button>
          {state.text && (
            <p
              role={state.status === "error" ? "alert" : "status"}
              className="text-[12.5px] leading-7"
            >
              {state.text}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
