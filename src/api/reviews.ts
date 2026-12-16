import { api, unwrap } from "@/lib/api";
import type { Review, ReviewInput, ReviewSummary } from "@/types";

export const reviewsApi = {
  list: async (productId: string) =>
    unwrap<{ reviews: Review[]; summary: ReviewSummary }>(await api.get(`/products/${encodeURIComponent(productId)}/reviews`)),
  create: async (productId: string, input: ReviewInput) =>
    unwrap<{ review: Review }>(await api.post(`/products/${encodeURIComponent(productId)}/reviews`, input)).review,
  update: async (id: string, input: Partial<ReviewInput>) =>
    unwrap<{ review: Review }>(await api.patch(`/reviews/${encodeURIComponent(id)}`, input)).review,
  remove: async (id: string) => {
    await api.delete(`/reviews/${encodeURIComponent(id)}`);
  },
};
