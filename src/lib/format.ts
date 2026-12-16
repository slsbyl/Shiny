const egp = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** 1050 → "1,050 EGP" (the mockup's price style). */
export const formatPrice = (amount: number | undefined | null) => `${egp.format(Number(amount) || 0)} EGP`;

export const isOnSale = (product: { price: number; compareAtPrice?: number }) =>
  typeof product.compareAtPrice === "number" && product.compareAtPrice > product.price;

export const shortId = (id: string) => id.slice(-6).toUpperCase();

export const formatDate = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "3 hours ago", "yesterday", "just now". */
export const timeAgo = (value?: string, now = Date.now()) => {
  const time = value ? new Date(value).getTime() : NaN;
  if (Number.isNaN(time)) return "";
  const seconds = Math.round((time - now) / 1000);
  for (const [unit, size] of STEPS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.trunc(seconds / size), unit);
  }
  return "just now";
};

const ARABIC_COLOURS: Record<string, string> = {
  "أحمر": "red", "احمر": "red", "أزرق": "blue", "ازرق": "blue", "أخضر": "green", "اخضر": "green",
  "أسود": "black", "اسود": "black", "أبيض": "white", "ابيض": "white", "أصفر": "yellow", "اصفر": "yellow",
  "برتقالي": "orange", "وردي": "pink", "بمبي": "pink", "بنفسجي": "purple", "رمادي": "gray", "رصاصي": "gray",
  "بني": "brown", "كحلي": "navy", "بيج": "beige", "ذهبي": "gold", "فضي": "silver",
  blush: "#ECAFB7", ivory: "#FFFFF0",
};

/** A CSS colour for a swatch. Only hex codes and plain names are passed to CSS. */
export const swatchColor = (name: string) => {
  const trimmed = name.trim();
  const mapped = ARABIC_COLOURS[trimmed] ?? ARABIC_COLOURS[trimmed.toLowerCase()] ?? trimmed;
  return /^#[0-9a-f]{3,8}$/i.test(mapped) || /^[a-z]{3,20}$/i.test(mapped) ? mapped : "transparent";
};

/** A readable label for a colour value that may be a hex code. */
export const colorLabel = (value: string) => {
  const known: Record<string, string> = { "#ecafb7": "Blush", "#ffffff": "White", "#f5d5d8": "Rose", "#c98a93": "Leopard" };
  return known[value.toLowerCase()] ?? value;
};
