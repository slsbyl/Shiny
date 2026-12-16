import { api, unwrap } from "@/lib/api";
import type { AppNotification } from "@/types";

export const notificationsApi = {
  list: async () =>
    unwrap<{ notifications: AppNotification[]; unreadCount: number }>(await api.get("/notifications", { params: { limit: 20 } })),
  markRead: async (id: string) =>
    unwrap<{ notification: AppNotification }>(await api.patch(`/notifications/${encodeURIComponent(id)}/read`)).notification,
  markAllRead: async () => {
    await api.patch("/notifications/read-all");
  },
  remove: async (id: string) => {
    await api.delete(`/notifications/${encodeURIComponent(id)}`);
  },
};
