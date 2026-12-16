/**
 * Short-lived memory cache for the public catalogue. Most visits read the same product list, so
 * this saves most catalogue reads on the free database tier. Any change to products (edits, stock
 * after an order, new ratings) clears it, so shoppers never see stale stock for long.
 */
const TTL_MS = 60_000;
const MAX_ENTRIES = 50;
const entries = new Map();

export async function cached(key, load) {
  const hit = entries.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await load();
  if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value);
  entries.set(key, { value, expires: Date.now() + TTL_MS });
  return value;
}

export function clearProductCache() {
  entries.clear();
}
