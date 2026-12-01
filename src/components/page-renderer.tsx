"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Block, Design, SocialItem } from "@/lib/design";
import { avatarStyle, parseAvatar, toEmbedUrl, PLATFORM_LABEL } from "@/lib/design";
import { SocialIcon } from "./icons";
import { FolioFooter } from "./site-footer";
import {
  CountUp,
  FX_CSS,
  SECTION_TAG,
  ScrollProgress,
  SkillBar,
  TiltCard,
  WindowFrame,
  WordReveal,
} from "./page-fx";

export type PageRenderProps = {
  design: Design;
  layout: "editorial" | "terminal" | "bento" | "timeline" | "hud" | "mono";
  pageUrl: string;
  pageTitle: string;
  /** Owner-only preview chrome. */
  preview?: boolean;
  /** Public visitor id used for the analytics beacon. */
  pageId?: string;
  /** Optional soft copy-protection deterrent. */
  guard?: boolean;
  /** Optional visible watermark on imagery. */
  watermark?: boolean;
  /** Rendered inside the studio's own scroll box (hides the window-level scroll bar). */
  embedded?: boolean;
  /** Extra content rendered above the footer (message form, share bar). */
  children?: React.ReactNode;
};

const PAD: Record<string, string> = { sm: "py-8", md: "py-14", lg: "py-24" };
const DENSITY_GAP: Record<string, string> = {
  compact: "gap-10",
  cozy: "gap-16",
  airy: "gap-24",
};

const fontStack: Record<string, string> = {
  tajawal: "var(--font-tajawal), system-ui, sans-serif",
  reem: "var(--font-reem), serif",
  space: "var(--font-space), monospace",
};

/* ------------------------- motion helper ------------------------ */

function Rise({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18, x: 6 }}
      whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.32, delay, ease: [0.16, 0.84, 0.24, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* --------------------------- socials ---------------------------- */

export function SocialRow({
  social,
  accent,
}: {
  social: Design["social"];
  accent: string;
}) {
  const items = social.items ?? [];
  if (!items.length) return null;
  const size = social.size === "sm" ? 20 : social.size === "lg" ? 32 : 26;
  const justify =
    social.align === "center"
      ? "justify-center"
      : social.align === "end"
        ? "justify-end"
        : "justify-start";

  return (
    <div
      className={`flex flex-wrap items-center ${justify}`}
      style={{ gap: social.gap }}
    >
      {items.map((it: SocialItem) => (
        <a
          key={it.id}
          href={it.url}
          target="_blank"
          rel="noopener noreferrer nofollow ugc"
          className="group inline-flex items-center gap-2.5 transition-transform duration-200 hover:-translate-y-0.5"
          style={{ color: accent }}
          aria-label={it.label || PLATFORM_LABEL[it.platform]}
        >
          <span
            className="inline-flex items-center justify-center transition-colors duration-200"
            style={{
              width: size + 14,
              height: size + 14,
              border: "1px solid currentColor",
              borderRadius: 999,
            }}
          >
            <SocialIcon platform={it.platform} size={size} />
          </span>
          {social.display === "labels" && (
            <span className="text-[13px] font-semibold">
              {it.label || PLATFORM_LABEL[it.platform]}
            </span>
          )}
        </a>
      ))}
    </div>
  );
}

/* --------------------------- blocks ----------------------------- */

function SectionHead({
  block,
  accent,
  index,
  layout,
}: {
  block: Block;
  accent: string;
  index: number;
  layout: PageRenderProps["layout"];
}) {
  const num = String(index + 1).padStart(2, "0");
  const reduce = useReducedMotion();
  return (
    <header className="mb-7">
      {block.style.rule !== false && (
        <motion.div
          aria-hidden="true"
          className="mb-4 h-px w-full origin-right"
          style={{ background: "currentColor", opacity: 0.22 }}
          initial={reduce ? false : { scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 0.9, ease: [0.16, 0.84, 0.24, 1] }}
        />
      )}
      {layout !== "terminal" && (
        <p
          className="num mb-2 text-[11px] tracking-wide opacity-90"
          dir="ltr"
          style={{ color: accent }}
        >
          {`{ ${num} / ${SECTION_TAG[block.type] ?? block.type} }`}
        </p>
      )}
      <div className="flex items-baseline gap-4">
        {layout === "terminal" && (
          <span className="label" style={{ color: accent }}>
            [{num}]
          </span>
        )}
        <h2
          className={`tight-head ${
            layout === "mono" ? "text-2xl md:text-3xl" : "text-xl md:text-2xl"
          } font-extrabold`}
        >
          {block.title}
        </h2>
      </div>
      {block.subtitle && (
        <p className="mt-2 max-w-2xl text-[15px] leading-8 opacity-75">
          {block.subtitle}
        </p>
      )}
    </header>
  );
}

function BlockView({
  block,
  accent,
  index,
  layout,
}: {
  block: Block;
  accent: string;
  index: number;
  layout: PageRenderProps["layout"];
}) {
  const cols = block.style.columns;
  const gridCls =
    cols === 1
      ? "grid-cols-1"
      : cols === 3
        ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
        : "grid-cols-1 sm:grid-cols-2";

  const reduce = useReducedMotion();
  // Highlight colour that stays readable on every section tone.
  const hi =
    block.style.tone === "accent"
      ? "#ffffff"
      : block.style.tone === "brass"
        ? "#1a1206"
        : accent;

  const toneStyle: React.CSSProperties =
    block.style.tone === "ink"
      ? { background: "#161311", color: "#f4efe6" }
      : block.style.tone === "accent"
        ? { background: accent, color: "#fff" }
        : block.style.tone === "brass"
          ? { background: "#b8912f", color: "#1a1206" }
          : {};

  return (
    <section
      id={`sec-${block.id}`}
      className={`${PAD[block.style.padding]} scroll-mt-24`}
      style={block.style.tone !== "paper" ? toneStyle : undefined}
    >
      <div className="mx-auto w-full max-w-5xl px-6">
        <SectionHead
          block={block}
          accent={hi}
          index={index}
          layout={layout}
        />

        {block.type === "about" && (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.2fr_1fr]">
            {block.body && (
              <p className="text-[17px] leading-9 opacity-90">{block.body}</p>
            )}
            {block.items[0]?.image && (
              <img
                src={block.items[0].image}
                alt={block.items[0].title ?? ""}
                loading="lazy"
                className="h-56 w-full object-cover"
                style={{ border: "1px solid var(--line)", opacity: 0.96 }}
              />
            )}
          </div>
        )}

        {block.type === "skills" && (
          <WindowFrame file="skills.ts" accent={hi}>
            <ul className="space-y-6">
              {block.items.map((it, n) => (
                <SkillBar
                  key={it.id}
                  label={it.title ?? ""}
                  level={it.level ?? 0}
                  accent={hi}
                  index={n}
                />
              ))}
            </ul>
          </WindowFrame>
        )}

        {block.type === "projects" && (
          <div className={`grid gap-6 ${gridCls}`} style={{ perspective: "1200px" }}>
            {block.items.map((it, n) => (
              <TiltCard key={it.id} className="h-full">
                <article className="folio-project group relative flex h-full flex-col overflow-hidden">

                  {it.image && (
                    <div className="overflow-hidden">
                      <img
                        src={it.image}
                        alt={it.title ?? ""}
                        loading="lazy"
                        className="h-44 w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <p className="num text-[11px] opacity-70" dir="ltr" style={{ color: hi }}>
                      {`#${String(n + 1).padStart(2, "0")}`}
                    </p>
                    <h3 className="text-[16px] font-bold">{it.title}</h3>
                    {it.text && (
                      <p className="text-[14px] leading-7 opacity-80">{it.text}</p>
                    )}
                    {it.url && (
                      <a
                        href={it.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow ugc"
                        className="mt-auto inline-flex items-center gap-2 pt-3 text-[13px] font-semibold"
                        style={{ color: hi }}
                      >
                        {it.meta ?? "عرض المشروع"}
                        <span aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1">
                          ←
                        </span>
                      </a>
                    )}
                  </div>
                </article>
              </TiltCard>
            ))}
          </div>
        )}

        {(block.type === "links" || block.type === "important") && (
          <div className={`grid gap-3 ${gridCls}`}>
            {block.items.map((it) => {
              const inner = (
                <>
                  <span className="flex-1">
                    <span className="block text-[15px] font-bold">
                      {it.title}
                    </span>
                    {it.text && (
                      <span className="mt-0.5 block text-[12.5px] opacity-70">
                        {it.text}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true" className="fx-arrow opacity-70">
                    ↖
                  </span>
                </>
              );
              return it.url ? (
                <a
                  key={it.id}
                  href={it.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow ugc"
                  className="folio-link fx-link flex items-center gap-4 px-5 py-4"
                  style={{ border: "1px solid var(--line)", background: "var(--surface-2)" }}
                >
                  {inner}
                </a>
              ) : (
                <div
                  key={it.id}
                  className="flex items-center gap-4 px-5 py-4"
                  style={{ border: "1px solid currentColor", opacity: 0.8 }}
                >
                  {inner}
                </div>
              );
            })}
          </div>
        )}

        {block.type === "gallery" && (
          <div className={`grid gap-3 ${gridCls}`}>
            {block.items.map((it) =>
              it.image ? (
                <img
                  key={it.id}
                  src={it.image}
                  alt={it.title ?? ""}
                  loading="lazy"
                  className="h-56 w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                  style={{ border: "1px solid var(--line)" }}
                />
              ) : null
            )}
          </div>
        )}

        {block.type === "video" && (
          <div>
            {toEmbedUrl(block.embed ?? block.items[0]?.url) ? (
              <div className="aspect-video w-full overflow-hidden border border-current/20">
                <iframe
                  src={toEmbedUrl(block.embed ?? block.items[0]?.url)!}
                  title={block.title || "فيديو"}
                  loading="lazy"
                  allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : (
              <p className="text-[14px] opacity-70">
                رابط الفيديو غير مدعوم. الروابط المسموح بها: YouTube وVimeo فقط.
              </p>
            )}
          </div>
        )}

        {block.type === "achievements" && (
          <ol className="relative space-y-8 pr-8">
            <motion.span
              aria-hidden="true"
              className="absolute bottom-1 right-0 top-1 w-[2px] origin-top"
              style={{ background: `linear-gradient(180deg, ${hi}, transparent)` }}
              initial={reduce ? false : { scaleY: 0 }}
              whileInView={{ scaleY: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 1.2, ease: "easeOut" }}
            />
            {block.items.map((it, n) => (
              <motion.li
                key={it.id}
                className="relative"
                initial={reduce ? false : { opacity: 0, x: 26 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.5, delay: n * 0.12, ease: [0.16, 0.84, 0.24, 1] }}
              >
                <span
                  aria-hidden="true"
                  className="absolute -right-[37px] top-2 h-3 w-3 rounded-full"
                  style={{ background: hi, boxShadow: `0 0 10px ${hi}` }}
                />
                {!reduce && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-[37px] top-2 h-3 w-3 rounded-full"
                    style={{ border: `1px solid ${hi}`, animation: "fx-pulse 2.4s ease-out infinite" }}
                  />
                )}
                <p className="num text-[11px] tracking-widest opacity-70" dir="ltr">
                  {it.meta}
                </p>
                <h3 className="mt-1 text-[16px] font-bold">{it.title}</h3>
                {it.text && (
                  <p className="mt-1 text-[14px] leading-7 opacity-80">{it.text}</p>
                )}
              </motion.li>
            ))}
          </ol>
        )}

        {block.type === "stats" && (
          <div className={`grid gap-4 ${gridCls}`} style={{ perspective: "1200px" }}>
            {block.items.map((it) => (
              <TiltCard key={it.id}>
                <div className="folio-project relative overflow-hidden p-6">
                  <span
                    aria-hidden="true"
                    className="absolute -left-8 -top-8 h-28 w-28 rounded-full"
                    style={{ background: `radial-gradient(closest-side, ${hi}40, transparent)` }}
                  />
                  <p
                    className="num relative text-3xl font-bold md:text-5xl"
                    style={{ color: hi }}
                  >
                    <CountUp value={it.value ?? ""} />
                  </p>
                  <p className="label relative mt-2 opacity-80">{it.title}</p>
                </div>
              </TiltCard>
            ))}
          </div>
        )}

        {block.type === "messages" && (
          <p className="text-[15px] leading-8 opacity-80">
            {block.body ??
              "أرسل لي رسالة أو سؤالًا من صفحة الرسائل، وسأرد عليك في أقرب وقت."}
          </p>
        )}
      </div>
    </section>
  );
}

/* ----------------------------- hero ----------------------------- */

function Hero({
  design, layout, accent, fg, bg,
}: { design: Design; layout: PageRenderProps["layout"]; accent: string; fg: string; bg: string;
}) {
  const { profile } = design;
  const template = design.theme.heroTemplate ?? "solar";
  const secondary = design.theme.secondary ?? "#b8912f";
  const isCentered = layout === "bento";
  return (
    <header className={`relative isolate overflow-hidden ${template === "glass" ? "hero-glass" : ""}`}
      style={{ background: design.theme.pageBackground || bg }}>
      <div aria-hidden="true" className={`hero-art hero-art-${template}`} style={{ "--hero-accent": accent, "--hero-secondary": secondary } as React.CSSProperties}>
        {template === "solar" && (
          <div className="solar-system" aria-hidden="true">
            <i className="sun" />
            <i className="orbit orbit-mercury"><b className="planet planet-mercury"><span className="planet-label">Mercury</span></b></i>
            <i className="orbit orbit-venus"><b className="planet planet-venus"><span className="planet-label">Venus</span></b></i>
            <i className="orbit orbit-earth"><b className="planet planet-earth"><span className="planet-label">Earth</span></b></i>
            <i className="orbit orbit-mars"><b className="planet planet-mars"><span className="planet-label">Mars</span></b></i>
            <i className="orbit orbit-jupiter"><b className="planet planet-jupiter"><span className="planet-label">Jupiter</span></b></i>
            <i className="orbit orbit-saturn"><b className="planet planet-saturn"><span className="planet-label">Saturn</span></b></i>
            <i className="orbit orbit-uranus"><b className="planet planet-uranus"><span className="planet-label">Uranus</span></b></i>
            <i className="orbit orbit-neptune"><b className="planet planet-neptune"><span className="planet-label">Neptune</span></b></i>
          </div>
        )}
        {template === "luxury" && <div className="luxury-lines"/>}
        {template === "glass" && <><i className="glass-orb glass-one"/><i className="glass-orb glass-two"/></>}
        {template === "creative" && <><i className="creative-shape shape-one"/><i className="creative-shape shape-two"/><i className="creative-shape shape-three"/></>}
      </div>
      <div className={`relative mx-auto w-full max-w-6xl px-5 pb-12 md:px-8 ${isCentered ? "text-center" : ""}`}>
        <div className={`-mt-16 flex flex-col gap-5 md:-mt-20 ${isCentered ? "items-center" : "items-start"}`}>
          {profile.avatarUrl && (() => {
            const av = avatarStyle(profile.avatarUrl, 176, 999);
            return <div className="relative z-10 rounded-full p-1.5" style={{ background: accent, boxShadow: "4px 4px 0 0 var(--accent-deep, #8e2a19)" }}>
              {av.tile === null ? <img src={av.src} alt={profile.name || "الصورة الشخصية"} draggable={false} className="h-40 w-40 rounded-full border-4 object-cover md:h-52 md:w-52" style={{ borderColor: bg }} /> : <div role="img" aria-label={profile.name || "الصورة الشخصية"} className="h-40 w-40 rounded-full border-4 md:h-52 md:w-52" style={{ ...av.style, width: undefined, height: undefined, borderColor: bg }} />}
            </div>;
          })()}
          <div className="max-w-4xl">
            <p className="label mb-3 inline-flex rounded-full border px-3 py-1.5" style={{ color: accent, borderColor: `${accent}66`, background: `${accent}14` }}>FOLIO · صفحة شخصية</p>
            <h1 className="display text-4xl font-bold leading-tight md:text-6xl" style={{ color: fg }}>{profile.name || "اسمك هنا"}</h1>
            {profile.tagline && <p className="mt-4 text-lg leading-8 opacity-80 md:text-xl"><WordReveal text={profile.tagline} delay={0.2}/></p>}
            {profile.bio && <p className="mt-3 max-w-3xl text-base leading-8 opacity-70">{profile.bio}</p>}
            {(design.social?.items?.length ?? 0) > 0 && <div className="mt-6"><p className="label mb-3" style={{ color: accent }}>روابطي</p><SocialRow social={design.social} accent={accent}/></div>}
          </div>
        </div>
      </div>
    </header>
  );
}

/* ---------------------------- intro ----------------------------- */

function Intro({
  kind,
  name,
  accent,
  onDone,
}: {
  kind: "fade" | "split" | "rings";
  name: string;
  accent: string;
  onDone: () => void;
}) {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(onDone, reduce ? 260 : 1750);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex items-center justify-center"
      style={{ background: "#12100d" }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      onClick={onDone}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onDone()}
      aria-label="تخطي المقدمة"
    >
      {kind === "rings" && (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="absolute rounded-full border"
              style={{
                width: 180 + i * 130,
                height: 180 + i * 130,
                borderColor: accent,
                opacity: 0.18 + i * 0.12,
                animation: `spin ${12 + i * 6}s linear infinite`,
              }}
            />
          ))}
        </div>
      )}
      <motion.p
        className="display relative text-4xl text-white md:text-6xl"
        initial={{ opacity: 0, y: 18, letterSpacing: "0.16em" }}
        animate={{ opacity: 1, y: 0, letterSpacing: "0.02em" }}
        transition={{ duration: 0.75, ease: [0.16, 0.84, 0.24, 1] }}
      >
        {name}
      </motion.p>
      {kind === "split" && (
        <motion.span
          aria-hidden="true"
          className="absolute left-0 right-0 h-[2px]"
          style={{ background: accent }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 1.1, ease: "easeInOut" }}
        />
      )}
    </motion.div>
  );
}

/* ---------------------------- renderer -------------------------- */

export default function PageRenderer({
  design,
  layout,
  pageUrl,
  pageTitle,
  preview = false,
  pageId,
  guard = false,
  watermark = false,
  embedded = false,
  children,
}: PageRenderProps) {
  const accent = design.theme.accent;
  const dark = design.theme.mode === "dark";
  const [introDone, setIntroDone] = useState(!design.intro.enabled);
  const beaconSent = useRef(false);

  const bg = design.theme.pageBackground || (dark ? "#12100d" : "#f7f2ea");
  const fg = dark ? "#f4efe6" : "#161311";

  // Batched analytics beacon — one request per visit, not per scroll.
  useEffect(() => {
    if (preview || !pageId || beaconSent.current) return;
    beaconSent.current = true;
    const payload = JSON.stringify({ pageId, t: Date.now() });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/track", new Blob([payload], { type: "application/json" }));
      } else {
        fetch("/api/track", {
          method: "POST",
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      /* analytics are best-effort and must never block content */
    }
  }, [pageId, preview]);

  // Right-click / drag guard — a soft deterrent only, never a security claim.
  useEffect(() => {
    if (!guard) return;
    const stop = (e: Event) => e.preventDefault();
    const stopImageMenu = (e: Event) => {
      if (e.target instanceof HTMLImageElement || e.target instanceof HTMLVideoElement) e.preventDefault();
    };
    document.addEventListener("contextmenu", stop);
    document.addEventListener("dragstart", stop);
    document.addEventListener("contextmenu", stopImageMenu, true);
    return () => {
      document.removeEventListener("contextmenu", stop);
      document.removeEventListener("dragstart", stop);
      document.removeEventListener("contextmenu", stopImageMenu, true);
    };
  }, [guard]);

  const visibleBlocks = useMemo(
    () => (design.blocks ?? []).filter((b) => b.visible),
    [design.blocks]
  );

  const groups: Block[][] =
    layout === "bento"
      ? chunk(visibleBlocks, 2)
      : layout === "hud"
        ? chunk(visibleBlocks, 3)
        : visibleBlocks.map((b) => [b]);

  return (
    <div
      dir="rtl"
      className="min-h-dvh w-full"
      style={{
        background: bg,
        color: fg,
        fontFamily: fontStack[design.theme.font],
        ["--accent" as string]: accent,
      }}
    >
      <style>{FX_CSS}</style>
      {!embedded && <ScrollProgress accent={accent} />}

      <AnimatePresenceIntro
        enabled={design.intro.enabled && !preview}
        kind={design.intro.kind}
        name={design.profile.name || pageTitle}
        accent={accent}
        done={introDone}
        onDone={() => setIntroDone(true)}
      />

      <section
        className="folio-profile-cover relative flex h-[220px] w-full items-center justify-center overflow-hidden sm:h-[280px] md:h-[340px] lg:h-[400px]"
        aria-label="غلاف الصفحة"
        style={{ background: bg }}
      >
        {design.profile.coverVideoUrl ? (
          <video
            className="h-full w-full object-cover"
            src={design.profile.coverVideoUrl}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={design.profile.coverUrl ? parseAvatar(design.profile.coverUrl).src : undefined}
            controls={false}
          />
        ) : design.profile.coverUrl ? (
          <img
            src={parseAvatar(design.profile.coverUrl).src}
            alt=""
            draggable={false}
            loading="eager"
            fetchPriority="high"
            className="folio-profile-cover-image relative z-[1] h-full w-full object-contain"
          />
        ) : (
          <div
            className={`h-full w-full hero-cover-fallback hero-art-${design.theme.heroTemplate ?? "solar"}`}
            style={{ background: `linear-gradient(120deg, ${accent}33, ${bg} 55%, var(--surface-3, ${bg}))` }}
          />
        )}
        {design.profile.coverVideoUrl && (
          <div aria-hidden="true" className="absolute inset-0" style={{ background: `linear-gradient(180deg, transparent 60%, ${bg} 100%)` }} />
        )}
        {watermark && <span className="pointer-events-none absolute bottom-5 end-6 z-10 rounded-full bg-black/45 px-3 py-1 text-xs text-white/90 backdrop-blur-sm">{design.profile.name || pageTitle} · FOLIO</span>}
      </section>

      <Hero design={design} layout={layout} accent={accent} fg={fg} bg={bg} />

      <main className={`${DENSITY_GAP[design.theme.density]} flex flex-col`}>
        {groups.map((group, gi) => (
          <div
            key={gi}
            className={
              group.length > 1
                ? `grid grid-cols-1 gap-x-10 ${
                    group.length === 3
                      ? "md:grid-cols-3"
                      : "md:grid-cols-2"
                  }`
                : ""
            }
          >
            {group.map((b, bi) => (
              <Rise key={b.id} delay={bi * 0.05}>
                <BlockView
                  block={b}
                  accent={accent}
                  index={visibleBlocks.indexOf(b)}
                  layout={layout}
                />
              </Rise>
            ))}
          </div>
        ))}
      </main>

      {watermark && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
          style={{ opacity: 0.07 }}
        >
          <span
            className="display rotate-[-18deg] text-6xl font-bold md:text-8xl"
            style={{ color: fg }}
          >
            {design.profile.name || pageTitle}
          </span>
        </div>
      )}

      {preview && (
        <div
          className="sticky bottom-0 z-40 border-t px-5 py-3 text-center text-[13px]"
          style={{ background: accent, color: "#fff" }}
        >
          وضع المعاينة — هذه الصفحة لم تُنشر بعد. <strong>لا تشارك الرابط.</strong>
        </div>
      )}

      {children}

      <FolioFooter accent={accent} tone={dark ? "dark" : "light"} />
    </div>
  );
}

function AnimatePresenceIntro(props: {
  enabled: boolean;
  kind: "none" | "fade" | "split" | "rings";
  name: string;
  accent: string;
  done: boolean;
  onDone: () => void;
}) {
  if (!props.enabled || props.done || props.kind === "none") return null;
  return (
    <Intro
      kind={props.kind}
      name={props.name}
      accent={props.accent}
      onDone={props.onDone}
    />
  );
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}
