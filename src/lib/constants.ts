export const GOVERNORATES = [
  "القاهرة",
  "الجيزة",
  "الإسكندرية",
  "الدقهلية",
  "البحر الأحمر",
  "البحيرة",
  "الفيوم",
  "الغربية",
  "الإسماعيلية",
  "المنوفية",
  "المنيا",
  "القليوبية",
  "الوادي الجديد",
  "السويس",
  "أسوان",
  "أسيوط",
  "بني سويف",
  "بورسعيد",
  "دمياط",
  "الشرقية",
  "جنوب سيناء",
  "كفر الشيخ",
  "مطروح",
  "الأقصر",
  "قنا",
  "شمال سيناء",
  "سوهاج",
] as const;

export const COUNTRY_CODES = [
  { code: "+20", label: "مصر 🇪🇬" },
  { code: "+966", label: "السعودية" },
  { code: "+971", label: "الإمارات" },
  { code: "+965", label: "الكويت" },
  { code: "+974", label: "قطر" },
  { code: "+973", label: "البحرين" },
  { code: "+968", label: "عُمان" },
  { code: "+962", label: "الأردن" },
  { code: "+961", label: "لبنان" },
  { code: "+964", label: "العراق" },
  { code: "+212", label: "المغرب" },
  { code: "+213", label: "الجزائر" },
  { code: "+216", label: "تونس" },
  { code: "+249", label: "السودان" },
  { code: "+44", label: "المملكة المتحدة" },
  { code: "+1", label: "الولايات المتحدة" },
  { code: "+49", label: "ألمانيا" },
  { code: "+33", label: "فرنسا" },
  { code: "+90", label: "تركيا" },
] as const;

/** Conservative, documented rules for usernames. */
export const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._-]{2,28})[a-z0-9]$/;

export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "folio",
  "api",
  "www",
  "app",
  "dashboard",
  "studio",
  "login",
  "signup",
  "privacy",
  "terms",
  "settings",
  "support",
  "help",
  "billing",
  "q",
  "preview",
  "static",
  "assets",
  "null",
  "undefined",
]);

export const PASSWORD_MIN = 8;

export const MAX_MESSAGE_LENGTH = 800;
export const MAX_ANSWER_LENGTH = 800;

export const BADGES: Record<string, { title: string; note: string }> = {
  first_page: { title: "أول صفحة", note: "أنشأت صفحتك الأولى ونشرتها." },
  first_project: { title: "أول مشروع", note: "أضفت أول مشروع إلى صفحتك." },
  visits_100: { title: "أول 100 زيارة", note: "وصلت صفحتك إلى 100 زيارة." },
  ten_messages: { title: "عشر رسائل", note: "استقبلت عشر رسائل من الزوّار." },
  template_author: { title: "مصمم قوالب", note: "قُبل قالبك في معرض القوالب." },
};
