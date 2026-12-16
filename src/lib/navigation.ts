/** Main navigation from the mockup: NEW IN · DRESSES · TOPS · SALE. */
export const NAV_ITEMS = [
  { label: "New In", to: "/shop?filter=new", match: (q: URLSearchParams) => q.get("filter") === "new" },
  { label: "Dresses", to: "/shop?category=dresses", match: (q: URLSearchParams) => q.get("category") === "dresses" },
  { label: "Tops", to: "/shop?category=tops", match: (q: URLSearchParams) => q.get("category") === "tops" },
  { label: "Sale", to: "/shop?filter=sale", match: (q: URLSearchParams) => q.get("filter") === "sale" },
];
