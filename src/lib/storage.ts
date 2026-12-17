/**
 * Small, defensive wrappers around localStorage. Anything read back is treated as
 * untrusted (it may be stale, edited by hand, or written by an older version), so
 * every reader validates the shape before using it.
 */

export const readJson = <T>(key: string, isValid: (value: unknown) => value is T): T | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or disabled (private mode): the app keeps working without persistence.
  }
};

export const removeKey = (key: string) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
};

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const STORAGE_KEYS = {
  session: "shiny.session",
  cart: "shiny.cart",
  wishlist: "shiny.wishlist",
  lastOrder: "shiny.lastOrder",
} as const;

/**
 * The storage key for one account's copy of something (bag, wishlist, last order).
 * Each account on a shared device keeps its own; a visitor who is not signed in uses the plain key.
 */
export const accountKey = (base: string, accountId: string | null | undefined) => (accountId ? `${base}:${accountId}` : base);

/** Keys written by earlier builds (Fluffy, and the retired factory portal). They are cleared on startup. */
export const LEGACY_KEYS = ["token", "role", "user", "factory_client", "cart", "shiny.factorySession"];
