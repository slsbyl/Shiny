import { api, unwrap } from "@/lib/api";
import type { CheckoutInput, Order, PlacedOrder } from "@/types";

export const ordersApi = {
  /** Prices, totals and shipping are calculated by the server; only ids and quantities are sent. */
  place: async (input: CheckoutInput) => unwrap<PlacedOrder>(await api.post("/orders", input)),
  /** Emails the 6-digit code that confirms a checkout. */
  sendEmailCode: async (email: string, name?: string) =>
    (await api.post<{ message: string }>("/orders/email-code", { email, name })).data.message,
  cancel: async (id: string, cancelToken?: string) =>
    unwrap<{ order: Order }>(await api.post(`/orders/${encodeURIComponent(id)}/cancel`, cancelToken ? { cancelToken } : {})).order,

  /** The signed-in customer's own orders. */
  mine: async () => unwrap<{ orders: Order[] }>(await api.get("/orders/mine")).orders,

  // Staff only
  list: async () => unwrap<{ orders: Order[] }>(await api.get("/orders")).orders,
  setStatus: async (id: string, status: string) =>
    unwrap<{ order: Order }>(await api.patch(`/orders/${encodeURIComponent(id)}/status`, { status })).order,
  remove: async (id: string) => {
    await api.delete(`/orders/${encodeURIComponent(id)}`);
  },
};
