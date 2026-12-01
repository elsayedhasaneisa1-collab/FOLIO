import type { Block, BlockType } from "@/lib/design";

/**
 * Ready-made sections. One tap adds a section that is already filled with
 * sample Arabic text, so a non-technical user only has to replace the words.
 * Every preset uses the same safe block types as the manual "add section"
 * list — no HTML, no scripts.
 */

export type BlockPreset = {
  id: string;
  label: string;
  hint: string;
  icon: string;
  group: "basic" | "work" | "contact";
};

type Item = {
  title?: string;
  text?: string;
  meta?: string;
  value?: string;
  level?: number;
};

type Def = BlockPreset & {
  type: BlockType;
  title: string;
  subtitle?: string;
  body?: string;
  items?: Item[];
  columns?: 1 | 2 | 3;
  tone?: "paper" | "ink" | "accent" | "brass";
  align?: "start" | "center" | "end";
};

const DEFS: Def[] = [
  {
    id: "intro",
    label: "من أنا",
    hint: "فقرة تعريفية جاهزة",
    icon: "user",
    group: "basic",
    type: "about",
    title: "من أنا",
    subtitle: "تعريف سريع بيا وبشغلي",
    body:
      "أنا [اسمك]، [مهنتك] بخبرة [عدد] سنين. بساعد [نوع العملاء] في [اللي بتقدمه]. " +
      "شغلي بيعتمد على الجودة والالتزام بالمواعيد. تواصل معايا وأنا أرد في أسرع وقت.",
  },
  {
    id: "skills",
    label: "مهاراتي",
    hint: "4 مهارات بنسب إتقان",
    icon: "spark",
    group: "basic",
    type: "skills",
    title: "مهاراتي",
    items: [
      { title: "المهارة الأولى", level: 90 },
      { title: "المهارة الثانية", level: 80 },
      { title: "المهارة الثالثة", level: 70 },
      { title: "المهارة الرابعة", level: 60 },
    ],
  },
  {
    id: "journey",
    label: "رحلتي",
    hint: "خط زمني للدراسة والخبرات",
    icon: "award",
    group: "basic",
    type: "achievements",
    title: "رحلتي",
    items: [
      { title: "أحدث وظيفة أو شهادة", text: "اكتب سطر عن اللي عملته", meta: "2025" },
      { title: "المحطة اللي قبلها", text: "اكتب سطر عن اللي عملته", meta: "2023" },
      { title: "البداية", text: "اكتب سطر عن اللي عملته", meta: "2021" },
    ],
  },
  {
    id: "works",
    label: "أعمالي",
    hint: "3 كروت مشاريع",
    icon: "grid",
    group: "work",
    type: "projects",
    title: "أعمالي",
    subtitle: "نماذج من شغلي",
    columns: 3,
    items: [
      { title: "اسم المشروع الأول", text: "وصف قصير للمشروع ونتيجته", meta: "شوف المشروع" },
      { title: "اسم المشروع الثاني", text: "وصف قصير للمشروع ونتيجته", meta: "شوف المشروع" },
      { title: "اسم المشروع الثالث", text: "وصف قصير للمشروع ونتيجته", meta: "شوف المشروع" },
    ],
  },
  {
    id: "numbers",
    label: "أرقامي",
    hint: "أرقام كبيرة تبني الثقة",
    icon: "chart",
    group: "work",
    type: "stats",
    title: "أرقامي",
    columns: 3,
    tone: "ink",
    align: "center",
    items: [
      { title: "عميل سعيد", value: "100+" },
      { title: "مشروع منفّذ", value: "50+" },
      { title: "سنين خبرة", value: "5" },
    ],
  },
  {
    id: "prices",
    label: "الأسعار والباقات",
    hint: "3 باقات بأسعارها",
    icon: "layers",
    group: "work",
    type: "stats",
    title: "الأسعار",
    subtitle: "اختار الباقة المناسبة ليك",
    columns: 3,
    tone: "accent",
    align: "center",
    items: [
      { title: "باقة أساسية", value: "500 ج" },
      { title: "باقة متوسطة", value: "1000 ج" },
      { title: "باقة كاملة", value: "2000 ج" },
    ],
  },
  {
    id: "order",
    label: "اطلب الخدمة",
    hint: "أزرار واتساب وتليجرام",
    icon: "link",
    group: "contact",
    type: "links",
    title: "اطلب خدمتك دلوقتي",
    subtitle: "كلمني وأرد عليك في أسرع وقت",
    tone: "brass",
    align: "center",
    items: [
      { title: "كلمني على واتساب" },
      { title: "راسلني على تليجرام" },
    ],
  },
  {
    id: "message",
    label: "ابعتلي رسالة",
    hint: "صندوق رسائل داخل الصفحة",
    icon: "mail",
    group: "contact",
    type: "messages",
    title: "ابعتلي رسالة",
    subtitle: "اكتب سؤالك أو طلبك هنا",
  },
];

export const PRESET_GROUPS: Record<BlockPreset["group"], string> = {
  basic: "عنّي",
  work: "شغلي",
  contact: "التواصل",
};

export const BLOCK_PRESETS: BlockPreset[] = DEFS.map(
  ({ id, label, hint, icon, group }) => ({ id, label, hint, icon, group })
);

/** Builds a fresh block (new ids every time) from a preset id. */
export function buildPreset(id: string, uid: () => string): Block | null {
  const d = DEFS.find((x) => x.id === id);
  if (!d) return null;
  return {
    id: `b_${uid()}`,
    type: d.type,
    visible: true,
    title: d.title,
    subtitle: d.subtitle ?? "",
    body: d.body ?? "",
    items: (d.items?.length ? d.items : [{ title: "عنصر جديد" }]).map((it) => ({
      id: `i_${uid()}`,
      title: it.title ?? "",
      text: it.text ?? "",
      meta: it.meta,
      value: it.value,
      level: it.level,
      url: "",
    })),
    style: {
      align: d.align ?? "start",
      padding: "md",
      tone: d.tone ?? "paper",
      rule: true,
      columns: d.columns ?? 2,
    },
  } as Block;
}
