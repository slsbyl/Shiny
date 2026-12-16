import Notification from '../models/notificationModel.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

export const getMyNotifications = asyncHandler(async (req, res) => {
  const { unread, limit } = req.validated.query;
  const filter = { user: req.user._id, ...(unread === 'true' ? { read: false } : {}) };
  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ status: 'success', data: { notifications, unreadCount } });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { read: true },
    { new: true },
  );
  // Someone else's notification is reported as missing, so ids cannot be probed.
  if (!notification) throw new AppError(404, 'Notification not found.');
  res.json({ status: 'success', data: { notification } });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const { modifiedCount } = await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ status: 'success', data: { updated: modifiedCount } });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const deleted = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) throw new AppError(404, 'Notification not found.');
  res.status(204).end();
});
