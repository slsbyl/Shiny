import { api, unwrap } from "@/lib/api";

export const vtoApi = {
  tryOn: async (input: { humanImage: string; productImage: string; category?: string }) =>
    unwrap<{ resultImage: string }>(await api.post("/vto", input, { timeout: 180_000 })).resultImage,
};
