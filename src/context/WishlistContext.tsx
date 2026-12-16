import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { readJson, STORAGE_KEYS, writeJson } from "@/lib/storage";

/** Hearted products, kept on this device only. */

interface WishlistContextValue {
  ids: string[];
  has: (productId: string) => boolean;
  toggle: (productId: string) => boolean;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

const MAX_ITEMS = 200;
const isIdList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((id) => typeof id === "string" && id.length <= 64);

export const WishlistProvider = ({ children }: { children: ReactNode }) => {
  const [ids, setIds] = useState<string[]>(() => readJson(STORAGE_KEYS.wishlist, isIdList) ?? []);

  useEffect(() => writeJson(STORAGE_KEYS.wishlist, ids), [ids]);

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
