import { z } from "zod";

/* ================================================================
   Structured page design model.
   Everything a page can contain is data with an allow-list of shapes.
   Raw HTML / JavaScript is never accepted, stored or rendered.
   FIX: Solar removed + secondary purple removed (FOLIO identity only)
   ================================================================ */

export const BLOCK_TYPES = [
  "about",
  "skills",
  "projects",
  "links",
  "gallery",
  "video",
  "achievements",
  "stats",
  "messages",
  "important",
] as const;

export type BlockType = (typeof BLOCK_TYPES)[number];

export const BLOCK_META: Record<
  BlockType,
  { label: string; hint: string; icon: string }
> = {
  about: { label: "نبذة عني", hint: "فقرة تعريفية قصيرة + صورة", icon: "user" },
  skills: { label: "المهارات", hint: "قائمة مهارات بنِسَب إتقان", icon: "spark" },
  projects: { label: "المشاريع", hint: "كروت مشاريع بروابط وصور", icon: "grid" },
  links: { label: "روابط مهمة", hint: "أزرار روابط للسيرة أو المتجر", icon: "link" },
  gallery: { label: "معرض الصور", hint: "شبكة صور خفيفة", icon: "image" },
  video: { label: "فيديو مضمن", hint: "YouTube أو Vimeo فقط", icon: "play" },
  achievements: {
    label: "الدراسة والإنجازات",
    hint: "خط زمني للشهادات والمحطات",
    icon: "award",
  },
  stats: { label: "إحصائيات شخصية", hint: "أرقام كبيرة بعناوين", icon: "chart" },
  messages: { label: "الرسائل والأسئلة", hint: "صندوق استقبال الرسائل", icon: "mail" },
  important: {
    label: "روابط التواصل",
    hint: "أيقونات السوشيال المنظمة",
    icon: "share",
  },
};

export const SOCIAL_PLATFORMS = [
  "instagram",
  "facebook",
  "tiktok",
  "youtube",
  "telegram",
  "whatsapp",
  "github",
  "linkedin",
  "x",
  "discord",
  "custom",
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const PLATFORM_LABEL: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  github: "GitHub",
  linkedin: "LinkedIn",
  x: "X",
  discord: "Discord",
  custom: "رابط مخصص",
};

/* ------------------------------ zod ---------------------------- */

const safeText = (max: number) => z.string().max(max).trim();

/** Only https:// URLs leave the editor. No javascript:, data: or html. */
export const httpsUrl = z
  .string()
  .max(600)
  .trim()
  .refine(
    (v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "الرابط يجب أن يبدأ بـ https://" }
  );

/** Images may be remote https URLs or local bundled assets (never data:/js:). */
const LOCAL_IMAGE_RE =
  /^\/?[A-Za-z0-9_\-.\/]+\.(?:jpg|jpeg|png|webp|gif|avif)(?:\?[A-Za-z0-9_=&\-]+)?$/;
/** Bundled avatar artwork (SVG is only allowed from our own /avatars folder). */
const BUNDLED_AVATAR_RE = /^\/avatars\/[A-Za-z0-9_.-]{1,80}\.(?:svg|png|webp|jpe?g|avif)$/;

export const imageUrl = z
  .string()
  .max(600)
  .trim()
  .refine(
    (v) => {
      if (!v) return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:";
      } catch {
        return LOCAL_IMAGE_RE.test(v) || BUNDLED_AVATAR_RE.test(v);
      }
    },
    { message: "الصورة يجب أن تكون رابط https أو ملف صورة داخل المنصة." }
  );

/**
 * Bundled avatars are stored as contact sheets and cropped in CSS.
 * `/images/avatars-youth.jpg?tile=4` → sheet + tile index.
 */
export function parseAvatar(url: string): { src: string; tile: number | null } {
  const m = url.match(/^(.*)\?tile=(\d+)$/);
  if (m) return { src: m[1], tile: Number(m[2]) };
  return { src: url, tile: null };
}

/** Renders a bundled contact-sheet tile as a square CSS crop. */
export function avatarStyle(
  url: string,
  size: number,
  radius: number
): { style: React.CSSProperties; src: string; tile: number | null } {
  const { src, tile } = parseAvatar(url);
  if (tile === null) {
    return { src, tile: null, style: { width: size, height: size, borderRadius: radius } };
  }
  return {
    src,
    tile,
    style: {
      width: size,
      height: size,
      borderRadius: radius,
      backgroundImage: `url(${src})`,
      backgroundSize: "300% 300%",
      backgroundPosition: `${(tile % 3) * 50}% ${Math.floor(tile / 3) * 50}%`,
    },
  };
}

export const blockItemSchema = z.object({
  id: z.string().max(40),
  title: safeText(90).optional(),
  text: safeText(900).optional(),
  url: httpsUrl.optional(),
  image: imageUrl.optional(),
  meta: safeText(70).optional(),
  value: safeText(24).optional(),
  level: z.number().min(0).max(100).optional(),
});

export const blockStyleSchema = z.object({
  align: z.enum(["start", "center", "end"]).default("start"),
  padding: z.enum(["sm", "md", "lg"]).default("md"),
  tone: z.enum(["paper", "ink", "accent", "brass"]).default("paper"),
  rule: z.boolean().default(true),
  columns: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
});

export const blockSchema = z.object({
  id: z.string().max(40),
  type: z.enum(BLOCK_TYPES),
  visible: z.boolean().default(true),
  title: safeText(90).default(""),
  subtitle: safeText(180).optional(),
  body: safeText(1600).optional(),
  embed: httpsUrl.optional(),
  items: z.array(blockItemSchema).max(24).default([]),
  style: blockStyleSchema.prefault({}),
});

export const socialItemSchema = z.object({
  id: z.string().max(40),
  platform: z.enum(SOCIAL_PLATFORMS),
  url: httpsUrl,
  label: safeText(40).optional(),
});

export const designSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  profile: z
    .object({
      name: safeText(60).default(""),
      tagline: safeText(140).default(""),
      bio: safeText(900).default(""),
      avatarUrl: imageUrl.default(""),
      coverUrl: imageUrl.default(""),
      coverVideoUrl: z.string().max(600).trim().default("").refine((v) => {
        if (!v) return true;
        try { const u = new URL(v); return u.protocol === "https:" && /\.(mp4|webm)$/i.test(u.pathname); } catch { return false; }
      }, { message: "فيديو الغلاف لازم يكون رابط HTTPS مباشر بصيغة MP4 أو WebM." }),
    })
    .prefault({}),
  theme: z
    .object({
      mode: z.enum(["light", "dark", "auto"]).default("light"),
      accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#d2452b"),
      secondary: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#b8912f"),
      pageBackground: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      heroTemplate: z.enum(["luxury", "glass", "creative", "none"]).default("none"),
      font: z
        .enum(["tajawal", "reem", "space"])
        .default("tajawal"),
      radius: z.number().min(0).max(28).default(2),
      grain: z.boolean().default(true),
      density: z.enum(["compact", "cozy", "airy"]).default("cozy"),
    })
    .prefault({}),
  intro: z
    .object({
      enabled: z.boolean().default(false),
      kind: z.enum(["none", "fade", "split", "rings"]).default("none"),
    })
    .prefault({}),
  social: z
    .object({
      display: z.enum(["icons", "labels"]).default("icons"),
      size: z.enum(["sm", "md", "lg"]).default("md"),
      align: z.enum(["start", "center", "end"]).default("start"),
      gap: z.number().min(0).max(48).default(12),
      items: z.array(socialItemSchema).max(14).default([]),
    })
    .prefault({}),
  blocks: z.array(blockSchema).max(30).default([]),
});

export type BlockItem = z.infer<typeof blockItemSchema>;
export type Block = z.infer<typeof blockSchema>;
export type SocialItem = z.infer<typeof socialItemSchema>;
export type Design = z.infer<typeof designSchema>;

export const emptyDesign = (): Design =>
  designSchema.parse({
    profile: { name: "", tagline: "", bio: "" },
    blocks: [
      {
        id: "b_about",
        type: "about",
        title: "نبذة عني",
        body: "اكتب هنا من أنت، وماذا تفعل، وما الذي يجعلك مميزًا.",
        items: [],
      },
      {
        id: "b_links",
        type: "important",
        title: "روابطي",
        items: [
          {
            id: "l1",
            title: "سيرتي الذاتية",
            text: "ملف PDF",
            url: "https://example.com/cv",
          },
        ],
      },
    ],
  });

/* ------------------------ embed allow-list ---------------------- */

const EMBED_HOSTS = [
  "www.youtube.com",
  "youtube.com",
  "youtu.be",
  "player.vimeo.com",
  "vimeo.com",
];

export function toEmbedUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (!EMBED_HOSTS.includes(u.hostname)) return null;
    if (u.hostname.includes("youtu")) {
      const id =
        u.searchParams.get("v") ??
        (u.hostname === "youtu.be" ? u.pathname.slice(1) : u.pathname.split("/").pop());
      if (!id || id.length > 20) return null;
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    const m = u.pathname.match(/\/(\d{6,})/);
    return m ? `https://player.vimeo.com/video/${m[1]}` : null;
  } catch {
    return null;
  }
}

/** Strip anything that could be markup — we render text nodes only. */
export function plainText(input: string, max = 500): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .slice(0, max)
    .trim();
}
