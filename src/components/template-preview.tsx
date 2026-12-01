/**
 * Tiny CSS-drawn previews of each template layout.
 * These are the real structural grammar of the templates, shrunk down —
 * not screenshots and not the same card with a different colour.
 */
export function TemplatePreview({
  layout,
  accent = "#d2452b",
  dark = false,
  height = 168,
}: {
  layout: "editorial" | "terminal" | "bento" | "timeline" | "hud" | "mono";
  accent?: string;
  dark?: boolean;
  height?: number;
}) {
  const bg = dark ? "#12100d" : "#fbf8f2";
  const fg = dark ? "#f4efe6" : "#161311";
  const line = dark ? "rgba(244,239,230,0.22)" : "rgba(22,19,17,0.18)";

  const bar = (w: string, o = 1, h = 5) => (
    <span
      style={{
        display: "block",
        height: h,
        width: w,
        background: fg,
        opacity: o,
      }}
    />
  );

  return (
    <div
      className="relative w-full overflow-hidden"
      style={{ height, background: bg, color: fg }}
      aria-hidden="true"
    >
      {/* shared masthead */}
      <div className="flex items-center gap-2 px-4 pt-4">
        <span style={{ width: 16, height: 16, background: accent }} />
        <span style={{ width: 54 }}>{bar("100%", 0.85, 6)}</span>
      </div>

      {layout === "mono" && (
        <div className="px-4 pt-5">
          {bar("62%", 1, 12)}
          <div className="mt-3 space-y-1.5">{bar("46%", 0.4)}{bar("38%", 0.4)}</div>
          <div className="mt-5 h-px w-full" style={{ background: line }} />
          <div className="mt-4 flex gap-2">
            <span style={{ width: 22, height: 22, border: `1px solid ${accent}` }} />
            <span style={{ width: 22, height: 22, border: `1px solid ${line}` }} />
            <span style={{ width: 22, height: 22, border: `1px solid ${line}` }} />
          </div>
        </div>
      )}

      {layout === "editorial" && (
        <div className="px-4 pt-4">
          <div
            className="absolute inset-x-0"
            style={{ top: 46, height: 22, background: accent, opacity: 0.9 }}
          />
          <div className="relative mt-8">
            {bar("72%", 1, 13)}
            <div className="mt-6 grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-1.5">
                  {bar("100%", 0.5)}
                  {bar("86%", 0.3)}
                  {bar("70%", 0.3)}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {layout === "terminal" && (
        <div className="px-4 pt-4 font-mono">
          <div className="border p-2.5" style={{ borderColor: line }}>
            <div className="flex gap-1.5">
              <span style={{ width: 6, height: 6, borderRadius: 9, background: accent }} />
              <span style={{ width: 6, height: 6, borderRadius: 9, background: line }} />
              <span style={{ width: 6, height: 6, borderRadius: 9, background: line }} />
            </div>
            <div className="mt-2.5 space-y-1.5">
              {bar("72%", 0.85)}
              {bar("52%", 0.5)}
              {bar("84%", 0.5)}
            </div>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="border p-2" style={{ borderColor: line }}>{bar("80%", 0.6)}</div>
            <div className="border p-2" style={{ borderColor: line }}>{bar("80%", 0.6)}</div>
          </div>
        </div>
      )}

      {layout === "bento" && (
        <div className="grid grid-cols-3 gap-2 px-4 pt-4">
          <div className="col-span-2 rounded-xl p-3" style={{ background: accent, opacity: 0.92 }}>
            <span style={{ display: "block", height: 6, width: "55%", background: "#fff" }} />
            <span className="mt-2 block" style={{ display: "block", height: 5, width: "80%", background: "#fff", opacity: 0.7 }} />
          </div>
          <div className="rounded-xl border p-3" style={{ borderColor: line }}>{bar("100%", 0.5)}</div>
          <div className="rounded-xl border p-3" style={{ borderColor: line }}>{bar("100%", 0.5)}</div>
          <div className="col-span-2 rounded-xl border p-3" style={{ borderColor: line }}>{bar("62%", 0.5)}</div>
        </div>
      )}

      {layout === "timeline" && (
        <div className="px-4 pt-5">
          <div className="relative space-y-3 border-r-2 pr-4" style={{ borderColor: accent }}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="relative">
                <span
                  className="absolute -right-[21px] top-1"
                  style={{ width: 8, height: 8, borderRadius: 9, background: accent }}
                />
                {bar(i === 0 ? "60%" : i === 1 ? "48%" : "54%", 0.75)}
                <span className="mt-1.5 block" style={{ display: "block", height: 4, width: "72%", background: fg, opacity: 0.3 }} />
              </div>
            ))}
          </div>
        </div>
      )}

      {layout === "hud" && (
        <div className="relative px-4 pt-4">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(${fg} 1px, transparent 1px), linear-gradient(90deg, ${fg} 1px, transparent 1px)`,
              backgroundSize: "18px 18px",
              opacity: 0.08,
            }}
          />
          <div className="relative flex items-end gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <span
                key={i}
                style={{
                  width: 10,
                  height: [22, 34, 28, 44, 30][i],
                  background: accent,
                  opacity: 0.85,
                }}
              />
            ))}
            <div className="ms-auto border p-2" style={{ borderColor: accent, clipPath: "polygon(0 0, 100% 0, 100% 72%, 72% 100%, 0 100%)" }}>
              {bar("58px", 0.9)}
            </div>
          </div>
          <div className="relative mt-4 grid grid-cols-2 gap-2">
            <div className="border p-2" style={{ borderColor: line }}>{bar("70%", 0.5)}</div>
            <div className="border p-2" style={{ borderColor: line }}>{bar("70%", 0.5)}</div>
          </div>
        </div>
      )}

      {/* registration mark */}
      <span
        className="spin-slow absolute bottom-3 left-3"
        style={{ width: 14, height: 14, border: `1px solid ${accent}`, borderRadius: 9, opacity: 0.7 }}
      />
    </div>
  );
}
