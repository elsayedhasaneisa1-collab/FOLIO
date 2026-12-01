import type { Design } from "./design";

/* ================================================================
   Template presets. Each one is a genuinely different layout engine,
   not a recolour: `layout` drives the renderer's structure.
   ================================================================ */

export type TemplateLayout =
  | "editorial"
  | "terminal"
  | "bento"
  | "timeline"
  | "hud"
  | "mono";

export type TemplatePreset = {
  slug: string;
  name: string;
  nameAr: string;
  category: string;
  description: string;
  layout: TemplateLayout;
  design: Partial<Design>;
};

const base = (over: Partial<Design>): Partial<Design> => over;

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    slug: "minimal",
    name: "Minimal",
    nameAr: "مينيمال",
    category: "minimal",
    description:
      "عمود واحد، مساحات واسعة، وخطوط شعرية. للحضور الهادئ الذي يترك الأثر.",
    layout: "mono",
    design: base({
      theme: {
        mode: "light",
        secondary: "#8b5cf6",
        heroTemplate: "solar",
        accent: "#161311",
        font: "tajawal",
        radius: 0,
        grain: true,
        density: "airy",
      },
      social: { display: "labels", size: "sm", align: "start", gap: 16, items: [] },
    }),
  },
  {
    slug: "developer",
    name: "Developer",
    nameAr: "مطوّر",
    category: "tech",
    description:
      "تخطيط مستوحى من واجهات الطرفية: مونوسبيس، حدود حادة، وأقسام مرقّمة.",
    layout: "terminal",
    design: base({
      theme: {
        mode: "dark",
        secondary: "#8b5cf6",
        heroTemplate: "solar",
        accent: "#3ddc84",
        font: "space",
        radius: 2,
        grain: true,
        density: "compact",
      },
      social: { display: "icons", size: "sm", align: "start", gap: 10, items: [] },
    }),
  },
  {
    slug: "designer",
    name: "Designer",
    nameAr: "مصمّم",
    category: "creative",
    description:
      "شبكة bento غير متماثلة ومساحات بيضاء محسوبة، مثل مجلة تصميم مطبوعة.",
    layout: "bento",
    design: base({
      theme: {
        mode: "light",
        secondary: "#8b5cf6",
        heroTemplate: "solar",
        accent: "#c2506a",
        font: "reem",
        radius: 22,
        grain: true,
        density: "cozy",
      },
      social: { display: "icons", size: "md", align: "center", gap: 16, items: [] },
    }),
  },
  {
    slug: "student",
    name: "Student",
    nameAr: "طالب",
    category: "education",
    description:
      "خط زمني رأسي لمحطات الدراسة والإنجازات، بحواف دفتر مسطّر.",
    layout: "timeline",
    design: base({
      theme: {
        mode: "light",
        secondary: "#8b5cf6",
        heroTemplate: "solar",
        accent: "#2f6f8f",
        font: "tajawal",
        radius: 10,
        grain: true,
        density: "cozy",
      },
      social: { display: "labels", size: "sm", align: "start", gap: 12, items: [] },
    }),
  },
  {
    slug: "gamer",
    name: "Gamer",
    nameAr: "جيمر",
    category: "gaming",
    description:
      "واجهة HUD داكنة بزوايا مشطوفة، أرقام جدولية، وتوهج خفيف مضبوط.",
    layout: "hud",
    design: base({
      theme: {
        mode: "dark",
        secondary: "#8b5cf6",
        heroTemplate: "solar",
        accent: "#e0563b",
        font: "space",
        radius: 4,
        grain: false,
        density: "compact",
      },
      social: { display: "icons", size: "md", align: "end", gap: 14, items: [] },
    }),
  },
  {
    slug: "cyberpunk",
    name: "Cyberpunk",
    nameAr: "سايبربانك",
    category: "creative",
    description:
      "شبكة أعصاب، تدرّجات حادّة، وعناوين بتزويق رقمي — للأصوات الصاخبة.",
    layout: "hud",
    design: base({
      theme: {
        mode: "dark",
        secondary: "#8b5cf6",
        heroTemplate: "solar",
        accent: "#f2c14e",
        font: "space",
        radius: 0,
        grain: false,
        density: "compact",
      },
      intro: { enabled: true, kind: "split" },
      social: { display: "labels", size: "md", align: "start", gap: 10, items: [] },
    }),
  },
];

export const templateLayoutOf = (slug: string): TemplateLayout =>
  (TEMPLATE_PRESETS.find((t) => t.slug === slug)?.layout ?? "mono");

/** Preset → full Design, filling gaps with the neutral base. */
export function mergeTemplate(
  slug: string,
  current: Design,
  baseDesign: Design
): Design {
  const preset = TEMPLATE_PRESETS.find((t) => t.slug === slug);
  if (!preset) return current;
  return {
    ...baseDesign,
    ...current,
    theme: { ...baseDesign.theme, ...preset.design.theme, ...current.theme, accent: preset.design.theme?.accent ?? current.theme.accent },
    intro: { ...baseDesign.intro, ...preset.design.intro, ...current.intro },
    social: {
      ...baseDesign.social,
      ...current.social,
      items: current.social?.items ?? [],
    },
    profile: { ...baseDesign.profile, ...current.profile },
    blocks: current.blocks?.length ? current.blocks : baseDesign.blocks,
  };
}

export const DEMO_PAGES = [
  {
    slug: "nour",
    name: "نور الشريف",
    tagline: "مطوّرة واجهات · القاهرة",
    template: "developer",
  },
  {
    slug: "malak",
    name: "ملك عبد الرحمن",
    tagline: "مصمّمة هوية بصرية · الإسكندرية",
    template: "designer",
  },
  {
    slug: "youssef",
    name: "يوسف حمدي",
    tagline: "طالب هندسة · المنصورة",
    template: "student",
  },
  {
    slug: "lina",
    name: "لينا فاروق",
    tagline: "فنانة رقمية · أسيوط",
    template: "cyberpunk",
  },
  {
    slug: "omar",
    name: "عمر الشناوي",
    tagline: "صانع محتوى ألعاب · طنطا",
    template: "gamer",
  },
  {
    slug: "sara",
    name: "سارة مصطفى",
    tagline: "كاتبة محتوى · أسوان",
    template: "minimal",
  },
];
