import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CheckCheck, Package, Star, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationsApi } from "@/api/notifications";
import { useAuth } from "@/context/AuthContext";
import { queryKeys } from "@/hooks/useCatalog";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/types";

/** How often the bell asks for new notifications (short polling) while the tab is open. */
const POLL_MS = 60_000; // once a minute, and only while the tab is open (keeps free-plan API usage low)

const iconFor = (type: AppNotification["type"]) => (type === "new_review" ? Star : Package);

/** The header bell: unread count, and a panel of the latest notifications. Signed-in store accounts only. */
const NotificationBell = ({ buttonClassName, iconClassName }: { buttonClassName: string; iconClassName: string }) => {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = queryKeys.notifications(user?._id ?? "");

  const { data } = useQuery({
    queryKey: key,
    enabled: Boolean(user),
    queryFn: notificationsApi.list,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const notifications = data?.notifications ?? [];
  const unread = data?.unreadCount ?? 0;

  const refresh = () => queryClient.invalidateQueries({ queryKey: key });
  const markRead = useMutation({ mutationFn: notificationsApi.markRead, onSuccess: refresh });
  const markAll = useMutation({ mutationFn: notificationsApi.markAllRead, onSuccess: refresh });
  const remove = useMutation({ mutationFn: notificationsApi.remove, onSuccess: refresh });

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const openNotification = (notification: AppNotification) => {
    if (!notification.read) markRead.mutate(notification._id);
    setOpen(false);
    if (notification.link?.startsWith("/")) navigate(notification.link);
  };

  return (
    <div ref={wrapper} className="relative">
      <button
        type="button"
        className={buttonClassName}
        onClick={() => setOpen((value) => !value)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-testid="notification-bell"
      >
        <Bell size={22} strokeWidth={1.5} className={iconClassName} />
        {unread > 0 && (
          <span
            key={unread}
            data-testid="notification-count"
            className="absolute -right-0.5 -top-0.5 grid h-[1.125rem] min-w-[1.125rem] animate-bump place-items-center rounded-full bg-rose px-1 font-body text-[0.625rem] font-bold leading-none text-white"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Notifications"
            data-testid="notification-panel"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute right-0 top-[calc(100%+0.6rem)] z-50 w-[22rem] origin-top-right border border-ink/10 bg-paper shadow-elevated"
          >
            <div className="flex items-center justify-between border-b border-ink/10 px-5 py-3.5">
              <p className="eyebrow text-[0.72rem] tracking-[0.24em]">Notifications</p>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markAll.mutate()}
                  className="flex items-center gap-1.5 font-body text-[0.7rem] text-ink/60 hover:text-ink"
                  data-testid="notifications-read-all"
                >
                  <CheckCheck size={14} /> Mark all read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="px-5 py-10 text-center font-serif text-base text-ink/55">You're all caught up.</p>
            ) : (
              <ul className="max-h-[24rem] overflow-y-auto">
                {notifications.map((notification) => {
                  const Icon = iconFor(notification.type);
                  return (
                    <li key={notification._id} className="group relative border-b border-ink/5 last:border-0" data-testid="notification-item">
                      <button
                        type="button"
                        onClick={() => openNotification(notification)}
                        className={cn(
                          "flex w-full gap-3.5 px-5 py-3.5 pr-10 text-left transition-colors hover:bg-blush/30",
                          !notification.read && "bg-blush/20",
                        )}
                      >
                        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blush">
                          <Icon size={14} strokeWidth={1.5} />
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 font-serif text-[0.95rem] font-semibold leading-snug text-ink">
                            {notification.title}
                            {!notification.read && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose" aria-label="unread" />}
                          </span>
                          {notification.message && <span className="block font-serif text-[0.85rem] leading-snug text-ink/65">{notification.message}</span>}
                          <span className="mt-0.5 block font-body text-[0.65rem] text-ink/40">{timeAgo(notification.createdAt)}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => remove.mutate(notification._id)}
                        aria-label="Dismiss notification"
                        data-testid="notification-dismiss"
                        className="absolute right-3 top-3.5 grid h-6 w-6 place-items-center rounded-full text-ink/35 opacity-0 transition-opacity hover:bg-blush hover:text-ink focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <X size={13} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default NotificationBell;
