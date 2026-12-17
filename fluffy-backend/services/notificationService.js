import mongoose from 'mongoose';
import Notification from '../models/notificationModel.js';
import User, { STAFF_ROLES } from '../models/userModel.js';
import { orderReference, STATUS_LABELS } from '../models/orderModel.js';

/**
 * Notifications never block or break the action that caused them: failures are logged and swallowed,
 * so an order is placed even if its notification could not be stored.
 */
async function safely(task, what) {
  try {
    await task();
  } catch (err) {
    console.error(`[notifications] Could not create ${what}:`, err.message);
  }
}

export function notifyUser(userId, notification) {
  if (!userId) return Promise.resolve();
  return safely(() => Notification.create({ user: userId, ...notification }), notification.type);
}

export function notifyStaff(notification) {
  return safely(async () => {
    const staff = await User.find({ role: mongoose.trusted({ $in: STAFF_ROLES }) }).select('_id').lean();
    if (staff.length) await Notification.insertMany(staff.map(({ _id }) => ({ user: _id, ...notification })));
  }, notification.type);
}

export async function notifyOrderPlaced(order) {
  const reference = orderReference(order);
  // Count pieces, not order lines: two of the same dress are "2 pieces".
  const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
  await Promise.all([
    notifyUser(order.user, {
      type: 'order_placed',
      title: `Order ${reference} received`,
      message: `Thank you! We are preparing your ${pieces === 1 ? 'piece' : `${pieces} pieces`}.`,
      link: '/account',
    }),
    notifyStaff({
      type: 'new_order',
      title: `New order ${reference}`,
      message: `${order.customerName} ordered ${order.totalAmount} EGP.`,
      link: '/owner',
    }),
  ]);
}

export function notifyOrderStatus(order) {
  const cancelled = STATUS_LABELS[order.status] === 'Cancelled';
  return notifyUser(order.user, {
    type: cancelled ? 'order_cancelled' : 'order_status',
    title: `Order ${orderReference(order)} ${cancelled ? 'cancelled' : `is ${STATUS_LABELS[order.status]?.toLowerCase() ?? 'updated'}`}`,
    message: cancelled ? 'Any stock you reserved has been released.' : `Status: ${STATUS_LABELS[order.status] ?? order.status}.`,
    link: '/account',
  });
}

export function notifyNewReview(review, productName) {
  return notifyStaff({
    type: 'new_review',
    title: `New ${review.rating}-star review`,
    message: `${review.name} reviewed "${productName}".`.slice(0, 300),
    link: `/product/${review.product}`,
  });
}
