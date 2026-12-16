import Order from '../models/orderModel.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { STAFF_ROLES } from '../models/userModel.js';
import { cancelOrder as cancelOrderService, placeOrder, updateOrderStatus } from '../services/orderService.js';
import { sendCode } from '../services/emailCodeService.js';

/** The dashboard shows the newest orders; older ones still count in analytics. */
const MAX_DASHBOARD_ORDERS = 1000;

export const getAllOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find().sort({ createdAt: -1 }).limit(MAX_DASHBOARD_ORDERS);
  res.json({ status: 'success', data: { orders } });
});

/** The signed-in customer's own orders, newest first. */
export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ status: 'success', data: { orders } });
});

export const createOrder = asyncHandler(async (req, res) => {
  const { order, cancelToken } = await placeOrder(req.validated.body, { user: req.user });
  res.status(201).json({ status: 'success', data: { order, orderId: order._id, cancelToken } });
});

/** Emails the 6-digit code that confirms a checkout. */
export const sendOrderCode = asyncHandler(async (req, res) => {
  const { email, name } = req.validated.body;
  await sendCode(email, 'order', name);
  res.json({ status: 'success', message: 'We sent a 6-digit code to your email.' });
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const isStaff = Boolean(req.user && STAFF_ROLES.includes(req.user.role));
  const order = await cancelOrderService(req.params.id, { isStaff, cancelToken: req.validated.body.cancelToken });
  res.json({ status: 'success', data: { order } });
});

export const setOrderStatus = asyncHandler(async (req, res) => {
  const order = await updateOrderStatus(req.params.id, req.validated.body.status);
  res.json({ status: 'success', data: { order } });
});

export const deleteOrder = asyncHandler(async (req, res) => {
  const order = await Order.findByIdAndDelete(req.params.id);
  if (!order) throw new AppError(404, 'Order not found.');
  res.status(204).end();
});
