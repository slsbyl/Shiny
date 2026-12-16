import { describe, expect, it } from "vitest";
import { filterProducts } from "@/lib/catalog";
import { formatPrice, isOnSale, swatchColor } from "@/lib/format";
import type { Product } from "@/types";

const product = (overrides: Partial<Product>): Product => ({ _id: Math.random().toString(36).slice(2), name: "Piece", price: 100, stock: 5, ...overrides });

const catalogue = [
  product({ name: "Blush Satin Mini Dress", category: "Dresses", price: 890, isNewArrival: true, isBestSeller: true }),
  product({ name: "Ruffle Strap Top", category: "Tops", price: 550, isNewArrival: true }),
  product({ name: "Leopard Midi Skirt", category: "Skirts", price: 750, compareAtPrice: 950 }),
  product({ name: "Satin Midi Dress", category: "Dresses", price: 1050, compareAtPrice: 1290 }),
];

describe("filterProducts", () => {
  it("filters by category case-insensitively", () => {
    expect(filterProducts(catalogue, { category: "dresses" }).map((p) => p.name)).toEqual(["Blush Satin Mini Dress", "Satin Midi Dress"]);
  });

  it("returns only discounted pieces for the sale filter", () => {
    expect(filterProducts(catalogue, { filter: "sale" }).map((p) => p.name)).toEqual(["Leopard Midi Skirt", "Satin Midi Dress"]);
  });

  it("supports new-in and best-seller filters", () => {
    expect(filterProducts(catalogue, { filter: "new" })).toHaveLength(2);
    expect(filterProducts(catalogue, { filter: "best" })).toHaveLength(1);
  });

  it("matches every search word against name and category", () => {
    expect(filterProducts(catalogue, { query: "satin dress" }).map((p) => p.name)).toEqual(["Blush Satin Mini Dress", "Satin Midi Dress"]);
    expect(filterProducts(catalogue, { query: "skirts" })).toHaveLength(1);
    expect(filterProducts(catalogue, { query: "nothing-like-this" })).toHaveLength(0);
  });

  it("sorts by price without mutating the input", () => {
    const before = catalogue.map((p) => p.name);
    expect(filterProducts(catalogue, { sort: "price-asc" }).map((p) => p.price)).toEqual([550, 750, 890, 1050]);
    expect(filterProducts(catalogue, { sort: "price-desc" })[0].price).toBe(1050);
    expect(catalogue.map((p) => p.name)).toEqual(before);
  });
});

describe("format helpers", () => {
  it("formats prices like the mockup", () => {
    expect(formatPrice(890)).toBe("890 EGP");
    expect(formatPrice(1050)).toBe("1,050 EGP");
    expect(formatPrice(undefined)).toBe("0 EGP");
  });

  it("detects sales only when the original price is higher", () => {
    expect(isOnSale({ price: 750, compareAtPrice: 950 })).toBe(true);
    expect(isOnSale({ price: 750, compareAtPrice: 750 })).toBe(false);
    expect(isOnSale({ price: 750 })).toBe(false);
  });

  it("only passes safe values to CSS colours", () => {
    expect(swatchColor("#ECAFB7")).toBe("#ECAFB7");
    expect(swatchColor("وردي")).toBe("pink");
    expect(swatchColor("red; background:url(x)")).toBe("transparent");
  });
});
