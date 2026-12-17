import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { accountKey, isObject, readJson, removeKey, STORAGE_KEYS, writeJson } from "@/lib/storage";
import { useAuth } from "@/context/AuthContext";

/**
 * The cart lives in the browser. Prices stored here are for display only: the server
 * re-prices every line from the database when the order is placed.
 */

export interface CartItem {
  productId: string;
  productName: string;
  price: number;
  image?: string;
  size?: string;
  color?: string;
  quantity: number;
  /** Stock when the item was added; used to cap quantities in the UI. */
  stock?: number;
}

const MAX_LINE_QUANTITY = 50;

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  addItem: (item: CartItem) => void;
  removeItem: (item: Pick<CartItem, "productId" | "size" | "color">) => void;
  updateQuantity: (item: Pick<CartItem, "productId" | "size" | "color">, quantity: number) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

const isCartItem = (value: unknown): value is CartItem =>
  isObject(value) &&
  typeof value.productId === "string" &&
  typeof value.productName === "string" &&
  typeof value.price === "number" &&
  Number.isFinite(value.price) &&
  typeof value.quantity === "number" &&
  Number.isInteger(value.quantity) &&
  value.quantity > 0;

const isCartItems = (value: unknown): value is CartItem[] => Array.isArray(value) && value.every(isCartItem);

const sameLine = (a: Pick<CartItem, "productId" | "size" | "color">, b: Pick<CartItem, "productId" | "size" | "color">) =>
  a.productId === b.productId && (a.size ?? "") === (b.size ?? "") && (a.color ?? "") === (b.color ?? "");

const clampQuantity = (quantity: number, stock?: number) => {
  const cap = Math.min(MAX_LINE_QUANTITY, stock && stock > 0 ? stock : MAX_LINE_QUANTITY);
  return Math.max(0, Math.min(Math.floor(quantity), cap));
};

/**
 * The bag of whoever is signed in on this device (each account keeps its own), or of the visitor.
 * Pieces a visitor added before signing in move into that account's bag, so they are not lost on the way to checkout.
 * The provider is mounted again whenever the account changes (see AccountScope), so this runs once per account.
 */
function loadBag(accountId: string | null): CartItem[] {
  const own = readJson(accountKey(STORAGE_KEYS.cart, accountId), isCartItems) ?? [];
  if (!accountId) return own;
  const guest = readJson(STORAGE_KEYS.cart, isCartItems) ?? [];
  if (!guest.length) return own;
  removeKey(STORAGE_KEYS.cart);
  const merged = [...own];
  for (const line of guest) {
    const index = merged.findIndex((existing) => sameLine(existing, line));
    if (index === -1) merged.push(line);
    else merged[index] = { ...merged[index], quantity: clampQuantity(merged[index].quantity + line.quantity, line.stock) };
  }
  return merged;
}

export const CartProvider = ({ children }: { children: ReactNode }) => {
  const accountId = useAuth().user?._id ?? null;
  const [items, setItems] = useState<CartItem[]>(() => loadBag(accountId));

  useEffect(() => {
    writeJson(accountKey(STORAGE_KEYS.cart, accountId), items);
  }, [items, accountId]);

  const addItem = useCallback((incoming: CartItem) => {
    setItems((current) => {
      const index = current.findIndex((line) => sameLine(line, incoming));
      if (index === -1) {
        const quantity = clampQuantity(incoming.quantity, incoming.stock);
        return quantity > 0 ? [...current, { ...incoming, quantity }] : current;
      }
      return current.map((line, i) =>
        i === index ? { ...line, stock: incoming.stock, quantity: clampQuantity(line.quantity + incoming.quantity, incoming.stock) } : line,
      );
    });
  }, []);

  const removeItem = useCallback((target: Pick<CartItem, "productId" | "size" | "color">) => {
    setItems((current) => current.filter((line) => !sameLine(line, target)));
  }, []);

  const updateQuantity = useCallback((target: Pick<CartItem, "productId" | "size" | "color">, quantity: number) => {
    setItems((current) =>
      current
        .map((line) => (sameLine(line, target) ? { ...line, quantity: clampQuantity(quantity, line.stock) } : line))
        .filter((line) => line.quantity > 0),
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      itemCount: items.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: items.reduce((sum, line) => sum + line.price * line.quantity, 0),
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    }),
    [items, addItem, removeItem, updateQuantity, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within a CartProvider");
  return context;
};
