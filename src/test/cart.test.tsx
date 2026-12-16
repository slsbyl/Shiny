import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { CartProvider, useCart } from "@/context/CartContext";

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;
const line = { productId: "p1", productName: "Dress", price: 890, size: "M", color: "#ECAFB7", quantity: 1, stock: 3 };

describe("CartContext", () => {
  beforeEach(() => localStorage.clear());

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
