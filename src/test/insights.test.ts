import { describe, expect, it } from "vitest";
import { computeInsights } from "@/lib/insights";
import type { Order, Product } from "@/types";

const now = new Date("2026-06-15T12:00:00Z");
const order = (createdAt: string, totalAmount: number, status = "قيد الانتظار", items: Order["items"] = []): Order => ({
  _id: createdAt,
  customerName: "A",
  phone: "0100",
  address: "Cairo",
  items,
  shippingFee: 0,
  totalAmount,
  status,
  createdAt,
});

describe("computeInsights", () => {
  it("averages recent monthly revenue, ignores cancelled orders and adds 5% growth", () => {
    const orders = [
      order("2026-05-02T10:00:00Z", 1000),
      order("2026-06-01T10:00:00Z", 2000),
      order("2026-06-03T10:00:00Z", 9999, "ملغي"),
      order("2025-01-01T10:00:00Z", 50000), // too old
    ];
    const result = computeInsights(orders, [], now);
    expect(result.monthsOfData).toBe(2);
    expect(result.revenueForecast).toBe(Math.round(1500 * 1.05));
  });

  it("finds the most requested colour and size, ignoring cancelled orders", () => {
    const line = (quantity: number, size: string, color: string) => ({ productId: "p", productName: "x", quantity, price: 10, size, color });
    const orders = [
      order("2026-06-01T10:00:00Z", 100, "قيد الانتظار", [line(3, "M", "Blush"), line(1, "L", "Ivory")]),
      order("2026-06-02T10:00:00Z", 100, "ملغي", [line(9, "L", "Ivory")]),
    ];
    const result = computeInsights(orders, [], now);
    expect(result.topColor).toEqual({ value: "Blush", share: 75 });
    expect(result.topSize).toEqual({ value: "M", share: 75 });
  });

  it("flags fast sellers that are running low", () => {
    const products: Product[] = [
      { _id: "a", name: "Safe", price: 1, stock: 40, soldCount: 10 },
      { _id: "b", name: "Low", price: 1, stock: 3, soldCount: 20 },
      { _id: "c", name: "Unsold", price: 1, stock: 2, soldCount: 0 },
    ];
    const result = computeInsights([], products, now);
    expect(result.atRisk.map((p) => p.name)).toEqual(["Low"]);
    expect(result.topProduct?.name).toBe("Low");
  });
});
