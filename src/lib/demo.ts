import { designSchema, type Design } from "@/lib/design";

/**
 * Built-in demo content for the inspiration gallery.
 * These are sample pages created by FOLIO for preview only —
 * they never expose any real user's data.
 */
export function demoDesign(
  template: string,
  who: { name: string; tagline: string }
): Design {
  const accentMap: Record<string, string> = {
    minimal: "#161311",
    developer: "#3ddc84",
    designer: "#c2506a",
    student: "#2f6f8f",
    gamer: "#e0563b",
    cyberpunk: "#f2c14e",
  };

  return designSchema.parse({
    profile: {
      name: who.name,
      tagline: who.tagline,
      bio: "هذه صفحة تجريبية من معرض الإلهام في FOLIO. المحتوى هنا نموذجي، مصمَّم ليُريك ما يمكنك بناءه على صفحتك الخاصة.",
      avatarUrl: "",
      coverUrl: "",
    },
    theme: {
      accent: accentMap[template] ?? "#d2452b",
      mode: template === "developer" || template === "gamer" || template === "cyberpunk" ? "dark" : "light",
      radius: template === "designer" ? 22 : 2,
      density: template === "minimal" ? "airy" : "cozy",
    },
    social: {
      display: "icons",
      size: "md",
      align: "start",
      gap: 12,
      items: [
        { id: "s1", platform: "github", url: "https://github.com/" },
        { id: "s2", platform: "linkedin", url: "https://www.linkedin.com/" },
        { id: "s3", platform: "instagram", url: "https://www.instagram.com/" },
      ],
    },
    blocks: [
      {
        id: "d_about",
        type: "about",
        title: "نبذة عني",
        body: "أعمل على تحويل الأفكار إلى منتجات رقمية تُستخدم فعلًا. أهتم بالتفاصيل الصغيرة، بالسرعة، وتجربة الاستخدام على الموبايل.",
        items: [],
      },
      {
        id: "d_skills",
        type: "skills",
        title: "المهارات",
        items: [
          { id: "k1", title: "التصميم والهوية", level: 92 },
          { id: "k2", title: "تطوير الواجهات", level: 86 },
          { id: "k3", title: "كتابة المحتوى", level: 74 },
        ],
      },
      {
        id: "d_projects",
        type: "projects",
        title: "مشاريع مختارة",
        subtitle: "ثلاثة أعمال تلخّص طريقة عملي.",
        items: [
          {
            id: "p1",
            title: "منصة تعليمية",
            text: "واجهة عربية بالكامل مع وضع ليلي وسرعة تحميل عالية.",
            url: "https://example.com/",
            meta: "زيارة المشروع",
          },
          {
            id: "p2",
            title: "هوية مقهى",
            text: "نظام بصري متكامل من الشعار إلى قائمة الطعام.",
            url: "https://example.com/",
            meta: "زيارة المشروع",
          },
          {
            id: "p3",
            title: "تطبيق لياقة",
            text: "تتبّع التمارين مع رسوم بيانية واضحة ومحفّزة.",
            url: "https://example.com/",
            meta: "زيارة المشروع",
          },
        ],
      },
      {
        id: "d_stats",
        type: "stats",
        title: "أرقام سريعة",
        items: [
          { id: "st1", value: "٣٢", title: "مشروعًا منجزًا" },
          { id: "st2", value: "٥", title: "سنوات خبرة" },
          { id: "st3", value: "١٢", title: "جائزة وشهادة" },
        ],
      },
      {
        id: "d_links",
        type: "important",
        title: "روابط مهمة",
        items: [
          { id: "rl1", title: "السيرة الذاتية", text: "ملف PDF محدَّث", url: "https://example.com/" },
          { id: "rl2", title: "المدونة", text: "مقالات وأفكار", url: "https://example.com/" },
        ],
      },
    ],
  });
}
