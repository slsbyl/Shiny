import { isObject, readJson, removeKey, STORAGE_KEYS, writeJson } from "@/lib/storage";

/** The most recent order placed from this browser, kept so it can be cancelled within the window. */
export interface LastOrder {
  id: string;
  cancelToken: string;
  total: number;
  placedAt: number;
}

/** Must match the server's cancel window (fluffy-backend/services/orderService.js). */
export const CANCEL_WINDOW_MS = 60 * 60 * 1000;

const isLastOrder = (value: unknown): value is LastOrder =>
  isObject(value) &&
  typeof value.id === "string" &&
  typeof value.cancelToken === "string" &&
  typeof value.total === "number" &&
  typeof value.placedAt === "number";

export const readLastOrder = (): LastOrder | null => {
  const order = readJson(STORAGE_KEYS.lastOrder, isLastOrder);
  if (order && Date.now() - order.placedAt > CANCEL_WINDOW_MS) {
    removeKey(STORAGE_KEYS.lastOrder);
    return null;
  }
  return order;
};

export const saveLastOrder = (order: LastOrder) => writeJson(STORAGE_KEYS.lastOrder, order);
export const clearLastOrder = () => removeKey(STORAGE_KEYS.lastOrder);
