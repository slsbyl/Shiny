import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Order, { CANCELLED_STATUSES, ORDER_STATUSES, PENDING_STATUSES, STATUS_LABELS, formatAddress } from '../models/orderModel.js';
import Product from '../models/productModel.js';
import { hashToken, randomToken } from '../utils/tokens.js';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { getShippingRates } from './shippingService.js';
import { renderOrderCancelled, renderOrderConfirmation, renderOrderStatus, sendEmail } from './emailService.js';
import { notifyOrderPlaced, notifyOrderStatus } from './notificationService.js';
import { checkCode, consumeCode } from './emailCodeService.js';
import { clearProductCache } from './productCache.js';

const CANCEL_WINDOW_MS = 60 * 60 * 1000;

/** Shipping is free once the products subtotal reaches the configured threshold. */
export function calculateShippingFee(subtotal, governorate, rates) {
  if (subtotal >= config.freeShippingThreshold) return 0;
  return Number(rates[governorate]) || 0;
}

function assertOption(options, value, what, productName) {
  if (!options?.length) return undefined;
  if (!value || !options.includes(value)) {
    throw new AppError(400, `Please choose a valid ${what} for "${productName}".`);
  }
  return value;
}

/** Builds order lines from the catalogue: names, images and prices always come from the database. */
async function priceItems(requestedItems) {
  const ids = [...new Set(requestedItems.map((item) => item.productId))];
  const products = await Product.find({ _id: mongoose.trusted({ $in: ids }) }).select('+costPrice');
  const byId = new Map(products.map((product) => [String(product._id), product]));
  /** "productId|colour" for colours that keep their own stock count. */
  const colorTracked = new Set(
    products.flatMap((product) => [...(product.colorStock?.keys() ?? [])].map((color) => `${product._id}|${color}`)),
  );

  const items = requestedItems.map((item) => {
    const product = byId.get(item.productId);
    if (!product) throw new AppError(404, 'One of the products in your bag is no longer available.');
    return {
      productId: product._id,
      productName: product.name,
      image: product.image?.startsWith('data:') ? undefined : product.image,
      size: assertOption(product.sizes, item.size, 'size', product.name),
      color: assertOption(product.colors, item.color, 'colour', product.name),
      quantity: item.quantity,
      price: product.price,
      unitCost: product.costPrice,
    };
  });
  return { items, colorTracked };
}

/** Order lines summed per product and colour: [{ productId, color, name, quantity }]. */
function stockLines(items) {
  const totals = new Map();
  for (const item of items) {
    if (!item.productId) continue;
    const key = `${item.productId}|${item.color ?? ''}`;
    const line = totals.get(key) ?? { productId: String(item.productId), color: item.color, name: item.productName, quantity: 0 };
    line.quantity += item.quantity;
    totals.set(key, line);
  }
  return [...totals.values()];
}

const colorPath = (color) => `colorStock.${color}`;

async function restoreStock(lines) {
  await Promise.all(
    lines.map(async ({ productId, color, quantity }) => {
      await Product.updateOne({ _id: productId }, { $inc: { stock: quantity, soldCount: -quantity } });
      // The colour's own count goes back too, if the product still keeps stock per colour.
      if (color) {
        await Product.updateOne({ _id: productId, [colorPath(color)]: mongoose.trusted({ $exists: true }) }, { $inc: { [colorPath(color)]: quantity } });
      }
    }),
  );
  clearProductCache();
}

/**
 * Reserves stock with a conditional atomic update per product, so two customers can never
 * buy the same last piece. If any product is short, everything reserved so far is put back.
 */
async function reserveStock(items, colorTracked) {
  const reserved = [];
  for (const line of stockLines(items)) {
    const { productId, color, name, quantity } = line;
    const byColor = Boolean(color) && colorTracked.has(`${productId}|${color}`);
    const updated = await Product.findOneAndUpdate(
      {
        _id: productId,
        stock: mongoose.trusted({ $gte: quantity }),
        ...(byColor ? { [colorPath(color)]: mongoose.trusted({ $gte: quantity }) } : {}),
      },
      { $inc: { stock: -quantity, soldCount: quantity, ...(byColor ? { [colorPath(color)]: -quantity } : {}) } },
      { new: true },
    );
    if (!updated) {
      await restoreStock(reserved);
      throw new AppError(409, `Sorry, there isn't enough stock of "${name}"${byColor ? ' in that colour' : ''} for that quantity.`);
    }
    reserved.push(line);
  }
  clearProductCache();
  return reserved;
}

/** `userId` links the order to the signed-in customer (guest checkout leaves it empty). */
/**
 * A signed-in customer with a confirmed account ordering to their own email has already proved the
 * address. Everyone else confirms it with the emailed code, so orders can't be placed in someone else's name.
 */
async function confirmOrderEmail(input, user) {
  const trusted = Boolean(user && user.emailVerified !== false && user.email === input.email);
  if (trusted) return false;
  if (!input.emailCode) throw new AppError(400, 'Enter the code we email you to confirm your order.', 'EMAIL_CODE_REQUIRED');
  await checkCode(input.email, 'order', input.emailCode, { consume: false });
  return true;
}

export async function placeOrder(input, { user } = {}) {
  const usedCode = await confirmOrderEmail(input, user);
  const { items, colorTracked } = await priceItems(input.items);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = calculateShippingFee(subtotal, input.governorate, await getShippingRates());

  const reserved = await reserveStock(items, colorTracked);
  const cancelToken = randomToken(24);

  let order;
  try {
    order = await Order.create({
      user: user?._id,
      customerName: input.customerName,
      email: input.email,
      phone: input.phone,
      address: input.addressDetails ? formatAddress(input.addressDetails) : input.address,
      addressDetails: input.addressDetails,
      governorate: input.governorate,
      items,
      subtotal,
      shippingFee,
      totalAmount: subtotal + shippingFee,
      cancelTokenHash: hashToken(cancelToken),
      cancelTokenExpires: new Date(Date.now() + CANCEL_WINDOW_MS),
    });
  } catch (err) {
    await restoreStock(reserved);
    throw err;
  }

  // The code is spent only once the order really exists (a sold-out item must not burn it).
  if (usedCode) await consumeCode(input.email, 'order');

  // Fire-and-forget: the customer should not wait for the email provider.
  sendEmail({ to: order.email, ...renderOrderConfirmation(order, { cancelMinutes: CANCEL_WINDOW_MS / 60000 }) });
  notifyOrderPlaced(order);

  return { order, cancelToken };
}

function tokenMatches(order, cancelToken) {
  if (!cancelToken || !order.cancelTokenHash || !order.cancelTokenExpires) return false;
  if (order.cancelTokenExpires.getTime() < Date.now()) return false;
  const expected = Buffer.from(order.cancelTokenHash, 'hex');
  const given = Buffer.from(hashToken(cancelToken), 'hex');
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

/**
 * Cancels an order and returns its stock. Staff can cancel any open order; a customer needs the
 * one-time token they received when ordering, and only while the order is still pending.
 * The status flip is atomic, so stock can never be returned twice.
 */
/** Tells the customer about a status change, in the app and by email (fire-and-forget). */
function announceStatus(order, { byStaff = false } = {}) {
  notifyOrderStatus(order);
  if (!order.email) return;
  const email = CANCELLED_STATUSES.includes(order.status)
    ? renderOrderCancelled(order, { byStaff })
    : renderOrderStatus(order, STATUS_LABELS[order.status]);
  sendEmail({ to: order.email, ...email });
}

/** Why a customer can no longer cancel, in words that match the order's real status (DEF-010). */
function tooLateToCancel(status) {
  const label = STATUS_LABELS[status];
  if (label === 'Shipped') return 'This order is already on its way.';
  if (label === 'Delivered') return 'This order has already been delivered.';
  return 'This order is already being prepared.';
}

export async function cancelOrder(orderId, { isStaff = false, cancelToken } = {}) {
  const order = await Order.findById(orderId).select('+cancelTokenHash +cancelTokenExpires');
  if (!order) throw new AppError(404, 'Order not found.');

  if (!isStaff) {
    if (!tokenMatches(order, cancelToken)) throw new AppError(403, 'This order can no longer be cancelled online.');
    if (!PENDING_STATUSES.includes(order.status)) throw new AppError(409, tooLateToCancel(order.status));
  }

  const cancelled = await Order.findOneAndUpdate(
    { _id: order._id, status: mongoose.trusted({ $nin: CANCELLED_STATUSES }) },
    { status: ORDER_STATUSES.cancelled, $unset: { cancelTokenHash: 1, cancelTokenExpires: 1 } },
    { new: true },
  );
  if (!cancelled) throw new AppError(409, 'This order is already cancelled.');

  await restoreStock(stockLines(cancelled.items));
  announceStatus(cancelled, { byStaff: isStaff });
  return cancelled;
}

export async function updateOrderStatus(orderId, status) {
  if (status === ORDER_STATUSES.cancelled) return cancelOrder(orderId, { isStaff: true });

  const order = await Order.findById(orderId);
  if (!order) throw new AppError(404, 'Order not found.');
  if (CANCELLED_STATUSES.includes(order.status)) {
    throw new AppError(409, 'A cancelled order cannot be reopened. Ask the customer to order again.');
  }
  const changed = order.status !== status;
  order.status = status;
  await order.save();
  if (changed) announceStatus(order);
  return order;
}

/** Statuses whose pieces are still in the shop: deleting such an order puts them back on sale. */
const STILL_IN_SHOP = [ORDER_STATUSES.pending, ORDER_STATUSES.processing, 'Pending', 'Processing'];

/**
 * Deletes an order. An order that was never shipped still holds its pieces, so they go back to
 * stock first (DEF-012: deleting a pending order used to lose them from the shop for good).
 */
export async function deleteOrder(orderId) {
  const order = await Order.findByIdAndDelete(orderId);
  if (!order) throw new AppError(404, 'Order not found.');
  if (STILL_IN_SHOP.includes(order.status)) await restoreStock(stockLines(order.items));
  return order;
}
