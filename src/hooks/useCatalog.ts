import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Product } from "@/types";
import { productsApi } from "@/api/products";
import { shippingApi } from "@/api/shipping";
import { DEFAULT_FREE_SHIPPING_THRESHOLD } from "@/lib/constants";

export const queryKeys = {
  products: ["products"] as const,
  product: (id: string) => ["products", id] as const,
  shipping: ["shipping-rates"] as const,
  orders: ["orders"] as const,
  /** Per-account data is keyed by the account id, so nothing carries over when someone else signs in. */
  myOrders: (userId: string) => ["orders", "mine", userId] as const,
  reviews: (productId: string) => ["reviews", productId] as const,
  notifications: (userId: string) => ["notifications", userId] as const,
  staffProducts: ["products", "manage"] as const,
  analytics: (range: string) => ["analytics", range] as const,
};

/** The whole catalogue, cached and shared by every storefront page. */
export const useProducts = () =>
  useQuery({ queryKey: queryKeys.products, queryFn: productsApi.list, staleTime: 60_000 });

export const useProduct = (id: string | undefined) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.product(id ?? ""),
    queryFn: () => productsApi.get(id as string),
    enabled: Boolean(id),
    staleTime: 60_000,
    // Coming from a product list, show the piece at once while its full record loads.
    placeholderData: () => queryClient.getQueryData<Product[]>(queryKeys.products)?.find((product) => product._id === id),
  });
};

export const useShippingInfo = () => {
  const query = useQuery({ queryKey: queryKeys.shipping, queryFn: shippingApi.get, staleTime: 5 * 60_000 });
  return {
    ...query,
    rates: query.data?.rates ?? {},
    freeShippingThreshold: query.data?.freeShippingThreshold ?? DEFAULT_FREE_SHIPPING_THRESHOLD,
  };
};
