import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CartProvider, useCart } from "@/context/CartContext";
import { AccountScope, AuthProvider, useAuth } from "@/context/AuthContext";
import { useWishlist, WishlistProvider } from "@/context/WishlistContext";
import type { Session } from "@/api/auth";

// No server in unit tests: checking a stored session simply keeps it.
vi.mock("@/api/auth", () => ({ authApi: { me: () => Promise.reject(new Error("offline")) } }));

let queryClient: QueryClient;
/** The same nesting as App.tsx: the bag and wishlist live inside the account scope. */
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <AccountScope>
        <CartProvider>
          <WishlistProvider>{children}</WishlistProvider>
        </CartProvider>
      </AccountScope>
    </AuthProvider>
  </QueryClientProvider>
);
const session = (id: string, name: string): Session => ({ token: `token-${id}`, user: { _id: id, name, email: `${id}@shiny.local`, role: "customer" } });
const useShop = () => ({ cart: useCart(), wishlist: useWishlist(), auth: useAuth() });
const line = { productId: "p1", productName: "Dress", price: 890, size: "M", color: "#ECAFB7", quantity: 1, stock: 3 };

describe("CartContext", () => {
  beforeEach(() => {
    localStorage.clear();
    queryClient = new QueryClient();
  });

  it("merges identical lines and never exceeds stock", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(line));
    act(() => result.current.addItem({ ...line, quantity: 5 }));
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(3);
    expect(result.current.subtotal).toBe(2670);
  });

  it("keeps different sizes as separate lines and removes lines at zero", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(line));
    act(() => result.current.addItem({ ...line, size: "L" }));
    expect(result.current.itemCount).toBe(2);
    act(() => result.current.updateQuantity(line, 0));
    expect(result.current.items.map((i) => i.size)).toEqual(["L"]);
  });

  it("ignores a tampered cart in storage", () => {
    localStorage.setItem("shiny.cart", JSON.stringify([{ productId: 1, price: "free" }]));
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.items).toEqual([]);
  });
});

describe("two accounts on one device (each keeps its own data)", () => {
  beforeEach(() => {
    localStorage.clear();
    queryClient = new QueryClient();
  });

  it("gives every account its own bag and wishlist", () => {
    const { result } = renderHook(useShop, { wrapper });
    act(() => result.current.auth.signIn(session("a", "Sara Ali")));
    act(() => result.current.cart.addItem(line));
    act(() => void result.current.wishlist.toggle("p9"));

    act(() => result.current.auth.signOut());
    expect(result.current.cart.items).toEqual([]);
    expect(result.current.wishlist.ids).toEqual([]);

    act(() => result.current.auth.signIn(session("b", "Mona Hassan")));
    expect(result.current.cart.items).toEqual([]);
    expect(result.current.wishlist.ids).toEqual([]);
    act(() => result.current.cart.addItem({ ...line, productId: "p2" }));

    act(() => result.current.auth.signIn(session("a", "Sara Ali")));
    expect(result.current.cart.items.map((i) => i.productId)).toEqual(["p1"]);
    expect(result.current.wishlist.ids).toEqual(["p9"]);
  });

  it("moves a visitor's bag into the account that signs in, and leaves nothing behind for the next visitor", () => {
    const { result } = renderHook(useShop, { wrapper });
    act(() => result.current.cart.addItem(line));
    act(() => result.current.auth.signIn(session("a", "Sara Ali")));
    expect(result.current.cart.items.map((i) => i.productId)).toEqual(["p1"]);
    act(() => result.current.auth.signOut());
    expect(result.current.cart.items).toEqual([]);
  });

  it("drops notifications and orders loaded for the previous account", () => {
    const { result } = renderHook(useShop, { wrapper });
    act(() => result.current.auth.signIn(session("a", "Sara Ali")));
    queryClient.setQueryData(["notifications"], [{ title: "Order received" }]);
    queryClient.setQueryData(["orders", "mine"], [{ _id: "o1" }]);
    act(() => result.current.auth.signIn(session("b", "Mona Hassan")));
    expect(queryClient.getQueryData(["notifications"])).toBeUndefined();
    expect(queryClient.getQueryData(["orders", "mine"])).toBeUndefined();
  });

  it("keeps the loaded data when the same account signs in again", () => {
    const { result } = renderHook(useShop, { wrapper });
    act(() => result.current.auth.signIn(session("a", "Sara Ali")));
    queryClient.setQueryData(["notifications"], [{ title: "Order received" }]);
    act(() => result.current.auth.signIn(session("a", "Sara Ali")));
    expect(queryClient.getQueryData(["notifications"])).toHaveLength(1);
  });
});
