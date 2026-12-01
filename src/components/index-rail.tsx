"use client";

import { useEffect, useState } from "react";

/**
 * Right-anchored vertical index rail (RTL), carrying tracked small-caps
 * section numbers — borrowed from the running head of a printed catalogue.
 */
export function IndexRail({
  sections,
}: {
  sections: { id: string; label: string }[];
}) {
  const [active, setActive] = useState(sections[0]?.id);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.5] }
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [sections]);

  return (
    <aside
      className="fixed end-5 top-1/2 z-40 hidden -translate-y-1/2 2xl:block"
      aria-label="فهرس الأقسام"
    >
      <ul className="space-y-3">
        {sections.map((s, i) => {
          const on = active === s.id;
          return (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="group flex items-center gap-3 transition-opacity"
                style={{ opacity: on ? 1 : 0.42 }}
              >
                <span
                  className="label tabular-nums"
                  style={{ color: on ? "var(--accent)" : "var(--text-3)" }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  aria-hidden="true"
                  className="h-px transition-all duration-300"
                  style={{
                    width: on ? 34 : 18,
                    background: on ? "var(--accent)" : "var(--line-strong)",
                  }}
                />
                <span className="text-[12px] text-ink-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                  {s.label}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
