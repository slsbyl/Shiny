import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { accountKey, readJson, removeKey, STORAGE_KEYS, writeJson } from "@/lib/storage";
import { useAuth } from "@/context/AuthContext";

/** Hearted products, kept on this device for each account (or the visitor) separately. */

interface WishlistContextValue {
  ids: string[];
  has: (productId: string) => boolean;
  toggle: (productId: string) => boolean;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

const MAX_ITEMS = 200;
const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === "string" && id.length <= 64);

/** This account's hearts, plus any a visitor added before signing in (they move into the account). */
function loadHearts(accountId: string | null): string[] {
  const own = readJson(accountKey(STORAGE_KEYS.wishlist, accountId), isIdList) ?? [];
  if (!accountId) return own;
  const guest = readJson(STORAGE_KEYS.wishlist, isIdList) ?? [];
  if (!guest.length) return own;
  removeKey(STORAGE_KEYS.wishlist);
  return [...guest.filter((id) => !own.includes(id)), ...own].slice(0, MAX_ITEMS);
}

export const WishlistProvider = ({ children }: { children: ReactNode }) => {
  const accountId = useAuth().user?._id ?? null;
  const [ids, setIds] = useState<string[]>(() => loadHearts(accountId));

  useEffect(() => writeJson(accountKey(STORAGE_KEYS.wishlist, accountId), ids), [ids, accountId]);

  const has = useCallback((productId: string) => ids.includes(productId), [ids]);

  const toggle = useCallback(
    (productId: string) => {
      const adding = !ids.includes(productId);
      setIds((current) =>
        current.includes(productId) ? current.filter((id) => id !== productId) : [productId, ...current].slice(0, MAX_ITEMS),
      );
      return adding;
    },
    [ids],
  );

  const value = useMemo(() => ({ ids, has, toggle }), [ids, has, toggle]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error("useWishlist must be used within a WishlistProvider");
  return context;
};
