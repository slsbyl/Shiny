/**
 * Meta (Facebook and Instagram) Pixel. Off unless VITE_META_PIXEL_ID is set.
 * It tells Meta which products people view, add to the bag and buy, so catalogue ads
 * ("Shop now" carousels) can show each person the pieces they looked at.
 */
type Fbq = ((...args: unknown[]) => void) & { queue?: unknown[][]; loaded?: boolean; version?: string; callMethod?: (...args: unknown[]) => void; push?: unknown };

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

const PIXEL_ID = (import.meta.env.VITE_META_PIXEL_ID as string | undefined)?.trim() ?? "";
let started = false;

function start() {
  if (started || !/^\d{5,20}$/.test(PIXEL_ID) || typeof window === "undefined") return false;
  started = true;
  const fbq: Fbq = (...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue!.push(args);
  };
  fbq.queue = [];
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  window.fbq = fbq;
  window._fbq = fbq;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  fbq("init", PIXEL_ID);
  return true;
}

function track(event: string, data?: Record<string, unknown>) {
  if (!start() && !started) return;
  window.fbq?.("track", event, data);
}

export const pixel = {
  pageView: () => track("PageView"),
  viewProduct: (id: string, price: number) => track("ViewContent", { content_ids: [id], content_type: "product", value: price, currency: "EGP" }),
  addToBag: (id: string, price: number, quantity: number) =>
    track("AddToCart", { content_ids: [id], content_type: "product", value: price * quantity, currency: "EGP" }),
  purchase: (ids: string[], total: number) => track("Purchase", { content_ids: ids, content_type: "product", value: total, currency: "EGP" }),
};
