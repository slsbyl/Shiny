import { isCancelled } from "@/lib/constants";
import type { Order, Product } from "@/types";

/**
 * Simple, explainable forecasts for the owner dashboard. No external AI: just
 * averages and counts over the store's own data, so every number can be traced.
 */

export interface Insights {
  revenueForecast: number;
  monthsOfData: number;
  topProduct: Product | null;
  topColor: { value: string; share: number } | null;
  topSize: { value: string; share: number } | null;
  atRisk: Product[];
}

const GROWTH = 1.05;
const LOW_STOCK = 15;

const monthKey = (value?: string) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? `${date.getFullYear()}-${date.getMonth()}` : null;
};

const leader = (counts: Map<string, number>) => {
  let total = 0;
  let bestKey = "";
  let bestQty = 0;
  for (const [key, qty] of counts) {
    total += qty;
    if (qty > bestQty) {
      bestKey = key;
      bestQty = qty;
    }
  }
  return bestKey && total > 0 ? { value: bestKey, share: Math.round((bestQty / total) * 100) } : null;
};

export const computeInsights = (
  orders: Order[],
  products: Product[],
  now = new Date(),
): Insights => {
  const since = new Date(now);
  since.setMonth(since.getMonth() - 3);

  const monthly = new Map<string, number>();
  const addRevenue = (date: string | undefined, amount: number) => {
    const key = monthKey(date);
    if (!key || !date || new Date(date) < since) return;
    monthly.set(key, (monthly.get(key) ?? 0) + (Number(amount) || 0));
  };
  orders.filter((o) => !isCancelled(o.status)).forEach((o) => addRevenue(o.createdAt ?? o.date, o.totalAmount));

  const values = [...monthly.values()];
  const average = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

  const colors = new Map<string, number>();
  const sizes = new Map<string, number>();
  const bump = (map: Map<string, number>, key: string | undefined, qty: number) => {
    const k = key?.trim();
    if (k && qty > 0) map.set(k, (map.get(k) ?? 0) + qty);
  };
  orders
    .filter((o) => !isCancelled(o.status))
    .forEach((o) =>
      o.items?.forEach((item) => {
        bump(colors, item.color, item.quantity);
        bump(sizes, item.size, item.quantity);
      }),
    );

  const bySales = [...products].sort((a, b) => (b.soldCount ?? 0) - (a.soldCount ?? 0));
  const atRisk = products
    .filter((p) => p.stock > 0 && p.stock <= LOW_STOCK && (p.soldCount ?? 0) > 0)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, 3);

  return {
    revenueForecast: Math.round(average * GROWTH),
    monthsOfData: values.length,
    topProduct: bySales[0] && (bySales[0].soldCount ?? 0) > 0 ? bySales[0] : null,
    topColor: leader(colors),
    topSize: leader(sizes),
    atRisk,
  };
};
