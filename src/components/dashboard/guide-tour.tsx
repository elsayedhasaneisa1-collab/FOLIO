"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { TOUR_STEPS } from "@/lib/guide-content";

export const TOUR_EVENT = "folio:tour";
const key = (userId: string) => `folio_tour_v1_${userId}`;

function readSeen(userId: string): string | null {
  try {
    return localStorage.getItem(key(userId));
  } catch {
    return null;
  }
}
function markSeen(userId: string, value: "done" | "skipped") {
  try {
    localStorage.setItem(key(userId), value);
  } catch {
    /* storage can be blocked (private mode) — the tour just won't be remembered */
  }
}

/** Button that (re)starts the interactive tour from anywhere in the dashboard. */
export function TourButton({ className = "btn btn-primary" }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(TOUR_EVENT))}
    >
      <Icon name="play" size={16} />
      ابدأ الجولة التفاعلية
    </button>
  );
}

type Box = { top: number; left: number; width: number; height: number };

/** The first element with this data-tour id that is actually on screen. */
function findTarget(id: string | undefined): HTMLElement | null {
  if (!id) return null;
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`);
  for (const el of Array.from(nodes)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

const CARD_W = 360;

export function GuideTour({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [vp, setVp] = useState({ w: 1024, h: 768 });
  const primaryRef = useRef<HTMLButtonElement>(null);
  const step = TOUR_STEPS[idx];
  const last = idx === TOUR_STEPS.length - 1;

  /* auto-start once for people who have never seen it */
  useEffect(() => {
    if (readSeen(userId)) return;
    const t = setTimeout(() => {
      setIdx(0);
      setOpen(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [userId]);

  /* manual start */
  useEffect(() => {
    const start = () => {
      setIdx(0);
      setOpen(true);
    };
    window.addEventListener(TOUR_EVENT, start);
    return () => window.removeEventListener(TOUR_EVENT, start);
  }, []);

  const measure = useCallback(() => {
    setVp({ w: window.innerWidth, h: window.innerHeight });
    const el = findTarget(step?.target);
    if (!el) {
      setBox(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [step]);

  /* bring the target into view, then keep the spotlight in sync */
  useEffect(() => {
    if (!open) return;
    const el = findTarget(step?.target);
    if (el) el.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });

    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [open, idx, step, measure]);

  useEffect(() => {
    if (open) primaryRef.current?.focus();
  }, [open, idx]);

  const close = useCallback(
    (how: "done" | "skipped") => {
      markSeen(userId, how);
      setOpen(false);
    },
    [userId]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close("skipped");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open || !step) return null;

  const isMobile = vp.w < 640;
  const PAD = 6;

  let cardStyle: React.CSSProperties;
  if (isMobile) {
    const atBottomHalf = box ? box.top > vp.h * 0.5 : false;
    cardStyle = atBottomHalf
      ? { left: 12, right: 12, top: 12 }
      : { left: 12, right: 12, bottom: 12 };
  } else if (box) {
    const H = 280;
    const clampTop = (t: number) => Math.min(Math.max(12, t), Math.max(12, vp.h - H - 12));
    if (box.left - CARD_W - 16 >= 12) {
      cardStyle = { width: CARD_W, left: box.left - CARD_W - 16, top: clampTop(box.top) };
    } else if (box.left + box.width + 16 + CARD_W <= vp.w - 12) {
      cardStyle = { width: CARD_W, left: box.left + box.width + 16, top: clampTop(box.top) };
    } else {
      cardStyle = {
        width: CARD_W,
        left: Math.min(Math.max(12, box.left), vp.w - CARD_W - 12),
        top: clampTop(box.top + box.height + 16),
      };
    }
  } else {
    cardStyle = {
      width: CARD_W,
      left: (vp.w - CARD_W) / 2,
      top: Math.max(12, vp.h / 2 - 140),
    };
  }

  return (
    <div className="fixed inset-0 z-[90]" role="presentation">
      {/* dimmed backdrop; the spotlight is a hole cut with a huge shadow */}
      {box ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed border-2 border-accent"
          style={{
            top: box.top - PAD,
            left: box.left - PAD,
            width: box.width + PAD * 2,
            height: box.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(12,10,9,0.66)",
            transition: "top .2s, left .2s, width .2s, height .2s",
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[rgba(12,10,9,0.66)]" />
      )}

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="fixed border border-rule-strong bg-surface p-5 shadow-2xl"
        style={cardStyle}
      >
        <div className="flex items-center gap-3">
          <span className="num text-[11px] font-bold text-ink-3">
            {idx + 1} / {TOUR_STEPS.length}
          </span>
          <div className="flex flex-1 gap-1" aria-hidden="true">
            {TOUR_STEPS.map((s, i) => (
              <span
                key={s.id}
                className="h-[3px] flex-1"
                style={{ background: i <= idx ? "var(--accent)" : "var(--line)" }}
              />
            ))}
          </div>
          <button
            type="button"
            className="text-[12px] text-ink-3 underline underline-offset-4 hover:text-ink"
            onClick={() => close("skipped")}
          >
            تخطي
          </button>
        </div>

        <h2 id="tour-title" className="display mt-4 text-[1.25rem] font-bold leading-snug">
          {step.title}
        </h2>
        <p className="mt-2 text-[13.5px] leading-7 text-ink-2">{step.body}</p>

        <div className="mt-5 flex items-center gap-2">
          {idx > 0 && (
            <button type="button" className="btn btn-ghost !py-2 text-[13px]" onClick={() => setIdx((i) => i - 1)}>
              السابق
            </button>
          )}
          <button
            ref={primaryRef}
            type="button"
            className="btn btn-primary ms-auto !py-2 text-[13px]"
            onClick={() => (last ? close("done") : setIdx((i) => i + 1))}
          >
            {last ? "إنهاء" : "التالي"}
          </button>
        </div>
      </div>
    </div>
  );
}
