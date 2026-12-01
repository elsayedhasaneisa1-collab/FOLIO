"use client";

import { useEffect, useState } from "react";
import type { AvatarItem } from "@/lib/avatars";

/**
 * The shared avatar picker. Loads `/api/avatars` (built-in JSON list plus any
 * avatars the admin added) once, then filters by group on the client.
 * Choosing a group says nothing about who the user is — it's only a filter.
 */
export function AvatarLibrary({
  current,
  onPick,
}: {
  current: string;
  onPick: (url: string) => void;
}) {
  const [items, setItems] = useState<AvatarItem[] | null>(null);
  const [groups, setGroups] = useState<Record<string, string>>({});
  const [group, setGroup] = useState("all");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/avatars")
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setItems(d.items ?? []);
        setGroups(d.groups ?? {});
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  if (failed) {
    return <p className="text-[12px] text-accent">تعذّر تحميل مكتبة الصور. حاول لاحقًا.</p>;
  }
  if (!items) {
    return <p className="text-[12px] text-ink-3">جارٍ تحميل الصور…</p>;
  }

  const present = Object.entries(groups).filter(([k]) =>
    items.some((i) => i.group === k)
  );
  const shown = items.filter((i) => group === "all" || i.group === group);

  return (
    <div>
      <div className="no-bar mb-3 flex gap-1 overflow-x-auto">
        {[["all", "الكل"], ...present].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setGroup(k)}
            aria-pressed={group === k}
            className={`shrink-0 whitespace-nowrap px-3 py-2 text-[12px] font-semibold ${
              group === k ? "tab-active" : "text-ink-3 hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-[12px] text-ink-3">لا توجد صور في هذه المجموعة بعد.</p>
      ) : (
        <div className="grid grid-cols-5 gap-2">
          {shown.map((it) => (
            <button
              key={it.id}
              type="button"
              title={it.label}
              aria-label={it.label}
              aria-pressed={current === it.url}
              onClick={() => onPick(it.url)}
              className="aspect-square overflow-hidden border-2 transition-transform hover:scale-105"
              style={{
                borderColor: current === it.url ? "var(--accent)" : "var(--line)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={it.url}
                alt=""
                width={96}
                height={96}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
