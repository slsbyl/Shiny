import { accountKey, isObject, readJson, removeKey, STORAGE_KEYS, writeJson } from "@/lib/storage";

/** The most recent order placed from this browser by this account (or by a guest), kept so it can be cancelled within the window. */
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

const keyFor = (accountId?: string | null) => accountKey(STORAGE_KEYS.lastOrder, accountId);

export const readLastOrder = (accountId?: string | null): LastOrder | null => {
  const order = readJson(keyFor(accountId), isLastOrder);
  if (order && Date.now() - order.placedAt > CANCEL_WINDOW_MS) {
    removeKey(keyFor(accountId));
    return null;
  }
  return order;
};

export const saveLastOrder = (order: LastOrder, accountId?: string | null) => writeJson(keyFor(accountId), order);
export const clearLastOrder = (accountId?: string | null) => removeKey(keyFor(accountId));
