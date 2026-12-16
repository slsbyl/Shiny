import { isOnSale } from "@/lib/format";
import type { Product } from "@/types";

export const normalise = (value: string) => value.trim().toLowerCase();

export const filterProducts = (
  products: Product[],
  { category, filter, query, sort }: { category?: string; filter?: string; query?: string; sort?: string },
) => {
  let list = products;
  if (category) list = list.filter((p) => normalise(p.category ?? "") === normalise(category));
  if (filter === "new") list = list.filter((p) => p.isNewArrival);
  if (filter === "sale") list = list.filter(isOnSale);
  if (filter === "best") list = list.filter((p) => p.isBestSeller);
  if (query) {
    const words = normalise(query).split(/\s+/).filter(Boolean);
    list = list.filter((p) => {
      const haystack = normalise(`${p.name} ${p.category ?? ""} ${p.description ?? ""}`);
      return words.every((word) => haystack.includes(word));
    });
  }
  if (sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
  if (sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
  return list;
};
