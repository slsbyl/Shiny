/** Values shared with the API. Keep in sync with fluffy-backend/constants and models. */

export const EGYPT_GOVERNORATES = [
  "القاهرة", "الجيزة", "الإسكندرية", "الدقهلية", "البحر الأحمر", "البحيرة", "الفيوم",
  "الغربية", "الإسماعيلية", "المنوفية", "المنيا", "القليوبية", "الوادي الجديد",
  "السويس", "أسوان", "أسيوط", "بني سويف", "بورسعيد", "دمياط", "الشرقية",
  "جنوب سيناء", "شمال سيناء", "سوهاج", "قنا", "كفر الشيخ", "مطروح", "الأقصر",
] as const;

/** Retail order statuses: stored value → English label. */
export const ORDER_STATUSES = [
  { value: "قيد الانتظار", label: "Pending", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  { value: "جاري التجهيز", label: "Being prepared", tone: "bg-sky-50 text-sky-800 border-sky-200" },
  { value: "تم الشحن", label: "Shipped", tone: "bg-violet-50 text-violet-800 border-violet-200" },
  { value: "تم التوصيل", label: "Delivered", tone: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  { value: "ملغي", label: "Cancelled", tone: "bg-rose-50 text-rose-800 border-rose-200" },
] as const;

const LEGACY_ORDER_STATUS: Record<string, string> = {
  Pending: "قيد الانتظار",
  Processing: "جاري التجهيز",
  Shipped: "تم الشحن",
  Delivered: "تم التوصيل",
  Cancelled: "ملغي",
};

export const orderStatusInfo = (status: string) => {
  const normalised = LEGACY_ORDER_STATUS[status] ?? status;
  return ORDER_STATUSES.find((s) => s.value === normalised) ?? ORDER_STATUSES[0];
};

export const isCancelled = (status: string) => orderStatusInfo(status).label === "Cancelled";

export const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"] as const;

export const DEFAULT_CATEGORIES = ["Dresses", "Tops", "Skirts", "Bottoms", "Outerwear", "Knitwear"];

/** Fallback used until the API answers; the server value always wins. */
export const DEFAULT_FREE_SHIPPING_THRESHOLD = 1000;

export const SOCIAL_LINKS = {
  instagram: "https://www.instagram.com/shiny248711",
  facebook: "https://www.facebook.com/share/1GMRqtgQoy/",
  tiktok: "https://www.tiktok.com/@shiny248711",
} as const;
