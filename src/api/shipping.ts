import { api, unwrap } from "@/lib/api";
import type { ShippingInfo } from "@/types";

export const shippingApi = {
  get: async () => unwrap<ShippingInfo>(await api.get("/shipping-rates")),
  save: async (rates: Record<string, number>) => unwrap<ShippingInfo>(await api.put("/shipping-rates", { rates })),
};
