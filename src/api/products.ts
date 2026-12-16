import { api, unwrap } from "@/lib/api";
import type { Product, ProductInput } from "@/types";

export const productsApi = {
  list: async () => unwrap<{ products: Product[] }>(await api.get("/products")).products,
  /** Staff list: includes each product's cost price. */
  manage: async () => unwrap<{ products: Product[] }>(await api.get("/products/manage")).products,
  get: async (id: string) => unwrap<{ product: Product }>(await api.get(`/products/${encodeURIComponent(id)}`)).product,
  create: async (input: ProductInput) => unwrap<{ product: Product }>(await api.post("/products", input)).product,
  update: async (id: string, input: Partial<ProductInput>) =>
    unwrap<{ product: Product }>(await api.put(`/products/${encodeURIComponent(id)}`, input)).product,
  remove: async (id: string) => {
    await api.delete(`/products/${encodeURIComponent(id)}`);
  },
};
