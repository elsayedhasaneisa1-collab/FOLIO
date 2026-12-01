"use client";

import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";

/* ================================================================
   Visual effects for the PUBLISHED page only.
   - No extra dependencies (custom canvas 3D, CSS 3D tilt, framer-motion).
   - Every effect respects prefers-reduced-motion and pauses off-screen.
   - Arabic text is only ever split by WORD, never by letter.
   ================================================================ */

/** Scoped CSS (fx-* names) so nothing leaks into the rest of the site. */
export const FX_CSS = `
@keyframes fx-drift-a{0%,100%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(6%,8%,0) scale(1.12)}}
@keyframes fx-drift-b{0%,100%{transform:translate3d(0,0,0) scale(1.05)}50%{transform:translate3d(-8%,-6%,0) scale(0.94)}}
@keyframes fx-shine{0%{background-position:0% 50%}100%{background-position:200% 50%}}
@keyframes fx-sweep{0%{transform:translateX(-120%)}60%,100%{transform:translateX(320%)}}
@keyframes fx-pulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(2.6);opacity:0}}
@property --fx-a{syntax:"<angle>";inherits:false;initial-value:0deg}
@keyframes fx-angle{to{--fx-a:360deg}}
@keyframes fx-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
.fx-name{background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:fx-shine 7s linear infinite}
.fx-sweep{position:absolute;inset:0;width:38%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:fx-sweep 2.6s ease-in-out infinite}
.fx-ring{animation:fx-angle 5s linear infinite}
.fx-card{transform-style:preserve-3d;transition:transform .18s ease-out,box-shadow .25s ease,border-color .25s ease;will-change:transform}
.fx-glare{position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .25s ease;background:radial-gradient(420px circle at var(--mx,50%) var(--my,50%),var(--fx-glare,rgba(255,255,255,.22)),transparent 55%)}
.fx-card:hover .fx-glare{opacity:1}
.fx-link{transition:transform .22s ease,background-color .22s ease,border-color .22s ease,box-shadow .22s ease}
.fx-link:hover{transform:translateX(-4px)}
.fx-link .fx-arrow{display:inline-block;transition:transform .22s ease}
.fx-link:hover .fx-arrow{transform:translate(-4px,-4px)}
@media (prefers-reduced-motion: reduce){
  .fx-name,.fx-sweep,.fx-ring{animation:none!important}
  .fx-card{transition:none}
}
`;

/* -------------------------- helpers ------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [210, 69, 43];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Slightly lighter shade of a hex colour (for gradients). */
export function lighten(hex: string, amt = 0.28): string {
  const [r, g, b] = hexToRgb(hex);
  const f = (c: number) => Math.round(c + (255 - c) * amt);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function useCanAnimate() {
  const reduce = useReducedMotion();
  return !reduce;
}

/* ----------------------- scroll progress ------------------------- */

export function ScrollProgress({ accent }: { accent: string }) {
  const { scrollYProgress } = useScroll();
  const x = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-right"
      style={{
        scaleX: x,
        background: `linear-gradient(270deg, ${accent}, ${lighten(accent, 0.45)})`,
        boxShadow: `0 0 12px ${accent}`,
      }}
    />
  );
}

/* ---------------------- hero ambient backdrop -------------------- */

export function Aurora({ accent }: { accent: string }) {
  const [r, g, b] = hexToRgb(accent);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute -right-[15%] -top-[25%] h-[70%] w-[65%] rounded-full"
        style={{
          background: `radial-gradient(closest-side, rgba(${r},${g},${b},.34), transparent)`,
          animation: "fx-drift-a 16s ease-in-out infinite",
        }}
      />
      <div
        className="absolute -bottom-[30%] -left-[10%] h-[75%] w-[60%] rounded-full"
        style={{
          background:
            "radial-gradient(closest-side, rgba(184,145,47,.26), transparent)",
          animation: "fx-drift-b 20s ease-in-out infinite",
        }}
      />
      {/* engineering dot-grid, fades toward the bottom */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(currentColor 1px, transparent 1px)",
          backgroundSize: "26px 26px",
          opacity: 0.09,
          WebkitMaskImage: "linear-gradient(180deg,#000 10%,transparent 85%)",
          maskImage: "linear-gradient(180deg,#000 10%,transparent 85%)",
        }}
      />
    </div>
  );
}

/* --------------------------- 3D canvas --------------------------- */

type V3 = [number, number, number];

const PHI = (1 + Math.sqrt(5)) / 2;
const ICO: V3[] = (
  [
    [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
    [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
    [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
  ] as V3[]
).map(([x, y, z]) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l] as V3;
});
// An icosahedron's edges are exactly the vertex pairs at the minimum distance.
const ICO_EDGES: [number, number][] = (() => {
  const out: [number, number][] = [];
  let min = Infinity;
  for (let i = 0; i < ICO.length; i++)
    for (let j = i + 1; j < ICO.length; j++)
      min = Math.min(min, Math.hypot(ICO[i][0] - ICO[j][0], ICO[i][1] - ICO[j][1], ICO[i][2] - ICO[j][2]));
  for (let i = 0; i < ICO.length; i++)
    for (let j = i + 1; j < ICO.length; j++) {
      const d = Math.hypot(ICO[i][0] - ICO[j][0], ICO[i][1] - ICO[j][1], ICO[i][2] - ICO[j][2]);
      if (Math.abs(d - min) < 1e-6) out.push([i, j]);
    }
  return out;
})();

function rot(p: V3, ax: number, ay: number): V3 {
  const [x, y, z] = p;
  const cy = Math.cos(ay), sy = Math.sin(ay);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  const cx = Math.cos(ax), sx = Math.sin(ax);
  const y2 = y * cx - z1 * sx;
  const z2 = y * sx + z1 * cx;
  return [x1, y2, z2];
}

/**
 * A light, interactive 3D "network" drawn on a canvas: a rotating wireframe
 * icosahedron, a counter-rotating inner shell and orbiting nodes joined by
 * lines. Follows the pointer / touch, pauses off-screen and when the tab is
 * hidden, and is skipped entirely on reduced-motion or very weak devices.
 */
export function Hero3D({ accent, color }: { accent: string; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const canAnimate = useCanAnimate();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const weak =
      (nav.hardwareConcurrency ?? 8) <= 2 ||
      (nav.deviceMemory ?? 8) <= 1 ||
      nav.connection?.saveData === true;
    const still = !canAnimate || weak;

    const [ar, ag, ab] = hexToRgb(accent);
    const [fr, fg, fb] = hexToRgb(color);
    const rgbA = (a: number) => `rgba(${ar},${ag},${ab},${a})`;
    const rgbF = (a: number) => `rgba(${fr},${fg},${fb},${a})`;

    // orbiting nodes (deterministic so SSR/CSR and re-renders look identical)
    const N = 34;
    const nodes: { p: V3; s: number }[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      const u = rnd() * 2 - 1;
      const t = rnd() * Math.PI * 2;
      const r = 1.35 + rnd() * 0.75;
      const k = Math.sqrt(1 - u * u);
      nodes.push({ p: [r * k * Math.cos(t), r * u, r * k * Math.sin(t)], s: 0.6 + rnd() * 0.8 });
    }

    let w = 0, h = 0, dpr = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (still) draw(0);
    });
    ro.observe(canvas);

    // pointer / touch parallax (relative to the viewport, not the canvas)
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    let t0 = 0;
    function draw(time: number) {
      const t = time / 1000;
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      const scrollSpin = (window.scrollY || 0) * 0.0025;
      const ay = t * 0.32 + cx * 0.9 + scrollSpin;
      const ax = t * 0.18 + cy * 0.6 + 0.35;

      ctx!.clearRect(0, 0, w, h);
      const size = Math.min(w, h) * 0.34;
      const ox = w * 0.5;
      const oy = h * 0.5;
      const F = 3.4; // perspective distance

      const project = (p: V3) => {
        const s = F / (F + p[2]);
        return { x: ox + p[0] * size * s, y: oy + p[1] * size * s, s, z: p[2] };
      };

      // soft core glow
      const glow = ctx!.createRadialGradient(ox, oy, 0, ox, oy, size * 1.5);
      glow.addColorStop(0, rgbA(0.2));
      glow.addColorStop(1, rgbA(0));
      ctx!.fillStyle = glow;
      ctx!.fillRect(0, 0, w, h);

      // projected nodes first so lines can reference them
      const pn = nodes.map((n) => {
        const a = ay * n.s;
        const q = project(rot(n.p, ax * 0.7 * n.s, a));
        return q;
      });

      // network lines between close nodes
      ctx!.lineWidth = 1;
      for (let i = 0; i < pn.length; i++) {
        for (let j = i + 1; j < pn.length; j++) {
          const dx = pn[i].x - pn[j].x;
          const dy = pn[i].y - pn[j].y;
          const d = Math.hypot(dx, dy);
          const max = size * 0.78;
          if (d < max) {
            ctx!.strokeStyle = rgbF((1 - d / max) * 0.22 * Math.min(pn[i].s, pn[j].s));
            ctx!.beginPath();
            ctx!.moveTo(pn[i].x, pn[i].y);
            ctx!.lineTo(pn[j].x, pn[j].y);
            ctx!.stroke();
          }
        }
      }

      // outer wireframe (accent)
      const outer = ICO.map((v) => project(rot(v, ax, ay)));
      ctx!.lineWidth = 1.4;
      for (const [i, j] of ICO_EDGES) {
        const depth = (outer[i].s + outer[j].s) / 2;
        ctx!.strokeStyle = rgbA(0.25 + (depth - 0.8) * 0.9);
        ctx!.beginPath();
        ctx!.moveTo(outer[i].x, outer[i].y);
        ctx!.lineTo(outer[j].x, outer[j].y);
        ctx!.stroke();
      }

      // inner shell counter-rotating
      const inner = ICO.map((v) => project(rot([v[0] * 0.55, v[1] * 0.55, v[2] * 0.55], -ax * 1.3, -ay * 1.5)));
      ctx!.lineWidth = 1;
      ctx!.strokeStyle = rgbF(0.2);
      for (const [i, j] of ICO_EDGES) {
        ctx!.beginPath();
        ctx!.moveTo(inner[i].x, inner[i].y);
        ctx!.lineTo(inner[j].x, inner[j].y);
        ctx!.stroke();
      }

      // vertices + nodes as glowing dots
      for (const q of outer) {
        ctx!.fillStyle = rgbA(0.9);
        ctx!.beginPath();
        ctx!.arc(q.x, q.y, 2.4 * q.s, 0, Math.PI * 2);
        ctx!.fill();
      }
      for (const q of pn) {
        ctx!.fillStyle = rgbF(0.55 * q.s);
        ctx!.beginPath();
        ctx!.arc(q.x, q.y, 1.7 * q.s, 0, Math.PI * 2);
        ctx!.fill();
      }
    }

    if (still) {
      draw(2000);
      return () => {
        ro.disconnect();
        window.removeEventListener("pointermove", onMove);
      };
    }

    let raf = 0;
    let visible = true;
    const loop = (now: number) => {
      if (!t0) t0 = now;
      draw(now - t0 + 1500);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!raf && visible && document.visibilityState === "visible") raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        visible ? start() : stop();
      },
      { threshold: 0 }
    );
    io.observe(canvas);
    const onVis = () => (document.visibilityState === "visible" ? start() : stop());
    document.addEventListener("visibilitychange", onVis);
    start();

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [accent, color, canAnimate]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

/* ----------------------------- 3D tilt --------------------------- */

/**
 * Card that tilts toward the pointer in 3D with a moving highlight.
 * Desktop (mouse) only — touch devices and reduced-motion get a plain card.
 */
export function TiltCard({
  children,
  className = "",
  style,
  max = 7,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const canAnimate = useCanAnimate();

  useEffect(() => {
    setEnabled(canAnimate && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  }, [canAnimate]);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || !enabled) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.transform = `perspective(900px) rotateX(${((0.5 - py) * max).toFixed(2)}deg) rotateY(${((px - 0.5) * max).toFixed(2)}deg) translateY(-3px)`;
    el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
  };
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={`fx-card relative ${className}`}
      style={style}
    >
      {children}
      {enabled && <span aria-hidden="true" className="fx-glare" />}
    </div>
  );
}

/* --------------------------- count-up ---------------------------- */

/** Animates a number from 0 to `to` once it scrolls into view. */
function useCountTo(to: number, inView: boolean, canAnimate: boolean, delay = 0, duration = 1.6) {
  const [v, setV] = useState(canAnimate ? 0 : to);
  useEffect(() => {
    if (!canAnimate) {
      setV(to);
      return;
    }
    if (!inView) return;
    const c = animate(0, to, {
      duration,
      delay,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (x) => setV(x),
    });
    return () => c.stop();
  }, [to, inView, canAnimate, delay, duration]);
  return v;
}

/**
 * Animated stat value. "100+" → counts 0→100 then shows "+", "500 ج" keeps the
 * currency. Values that don't start with Latin digits are shown as typed.
 */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const canAnimate = useCanAnimate();

  const m = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/.exec(value ?? "");
  const target = m ? parseFloat(m[2].replace(/,/g, "")) : 0;
  const decimals = m && m[2].includes(".") ? m[2].split(".")[1].length : 0;
  const commas = !!m && m[2].includes(",");
  const v = useCountTo(target, inView && !!m, canAnimate && !!m);

  if (!m) return <span ref={ref}>{value}</span>;
  const shown = commas
    ? v.toLocaleString("en-US", { maximumFractionDigits: decimals, minimumFractionDigits: decimals })
    : v.toFixed(decimals);
  return (
    <span ref={ref}>
      {m[1]}
      {shown}
      {m[3]}
    </span>
  );
}

/* --------------------------- skill bar --------------------------- */

const RANKS: [number, string][] = [
  [90, "خبير"],
  [75, "متقدم"],
  [50, "متوسط"],
  [0, "مبتدئ"],
];

/**
 * Progress bar that fills up gradually from 0 to the level the owner chose,
 * with the percentage counting along, a moving shine and a glowing tip.
 */
export function SkillBar({
  label,
  level,
  accent,
  index,
}: {
  label: string;
  level: number;
  accent: string;
  index: number;
}) {
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const canAnimate = useCanAnimate();
  const target = Math.min(100, Math.max(0, level));
  const v = useCountTo(target, inView, canAnimate, 0.15 + index * 0.14, 1.7);
  const rank = (RANKS.find(([min]) => target >= min) ?? RANKS[RANKS.length - 1])[1];
  const done = Math.round(v) >= target;

  return (
    <li ref={ref}>
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[15px] font-semibold">{label}</span>
        <span className="flex items-baseline gap-2">
          <span
            className="label text-[10px] transition-opacity duration-500"
            style={{ color: accent, opacity: done ? 1 : 0 }}
          >
            {rank}
          </span>
          <span className="num text-[13px] font-bold tabular-nums" style={{ color: accent }}>
            {Math.round(v)}%
          </span>
        </span>
      </div>

      <div
        className="relative mt-2.5 h-[10px] w-full overflow-hidden rounded-full"
        style={{ background: "rgba(127,127,127,.18)" }}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={target}
      >
        <div
          className="relative h-full overflow-hidden rounded-full"
          style={{
            width: `${v}%`,
            background: `linear-gradient(270deg, ${accent}, ${lighten(accent, 0.38)})`,
            boxShadow: done ? `0 0 14px ${accent}` : "none",
            transition: "box-shadow .5s ease",
          }}
        >
          {!done && canAnimate && <span className="fx-sweep" aria-hidden="true" />}
        </div>
        {/* decile ticks, like a measuring scale */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(90deg, transparent 0, transparent calc(10% - 1px), rgba(0,0,0,.18) calc(10% - 1px), rgba(0,0,0,.18) 10%)",
          }}
        />
      </div>
    </li>
  );
}

/* ----------------------- word-by-word reveal --------------------- */

/** Reveals text word by word (never per letter, so Arabic shaping stays intact). */
export function WordReveal({
  text,
  className = "",
  style,
  delay = 0,
  step = 0.06,
}: {
  text: string;
  className?: string;
  style?: React.CSSProperties;
  delay?: number;
  step?: number;
}) {
  const canAnimate = useCanAnimate();
  const words = text.split(/\s+/).filter(Boolean);
  if (!canAnimate) return <span className={className} style={style}>{text}</span>;
  return (
    <span className={className} style={style} aria-label={text}>
      {words.map((w, i) => (
        <motion.span
          key={i}
          aria-hidden="true"
          className="inline-block"
          initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.55, delay: delay + i * step, ease: [0.16, 0.84, 0.24, 1] }}
        >
          {w}
          {i < words.length - 1 ? "\u00A0" : ""}
        </motion.span>
      ))}
    </span>
  );
}

/* ----------------------- window chrome (IDE) --------------------- */

/** Editor-window frame used for the skills block — a developer-style card. */
export function WindowFrame({
  file,
  accent,
  children,
}: {
  file: string;
  accent: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="overflow-hidden rounded-xl"
      style={{
        border: "1px solid rgba(127,127,127,.35)",
        background: "rgba(127,127,127,.07)",
        boxShadow: "0 18px 40px -22px rgba(0,0,0,.45)",
      }}
    >
      <div
        className="flex items-center gap-2 px-4 py-2.5"
        style={{ borderBottom: "1px solid rgba(127,127,127,.25)", background: "rgba(127,127,127,.08)" }}
      >
        <span className="flex gap-1.5" aria-hidden="true">
          <i className="block h-2.5 w-2.5 rounded-full" style={{ background: "#ff5f57" }} />
          <i className="block h-2.5 w-2.5 rounded-full" style={{ background: "#febc2e" }} />
          <i className="block h-2.5 w-2.5 rounded-full" style={{ background: "#28c840" }} />
        </span>
        <span className="num ms-2 text-[11px] opacity-70" dir="ltr" style={{ color: accent }}>
          {file}
        </span>
      </div>
      <div className="p-5 md:p-7">{children}</div>
    </div>
  );
}

/* ----------------------- section label tag ----------------------- */

export const SECTION_TAG: Record<string, string> = {
  about: "about",
  skills: "skills",
  projects: "projects",
  links: "links",
  gallery: "gallery",
  video: "video",
  achievements: "timeline",
  stats: "metrics",
  messages: "contact",
  important: "social",
};
