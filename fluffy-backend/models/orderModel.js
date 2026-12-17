import mongoose from 'mongoose';
import { hideFields } from './plugins.js';

/** Arabic statuses are the ones in use; English ones remain valid for older records. */
export const ORDER_STATUSES = {
  pending: 'قيد الانتظار',
  processing: 'جاري التجهيز',
  shipped: 'تم الشحن',
  delivered: 'تم التوصيل',
  cancelled: 'ملغي',
};
const LEGACY_STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
export const CANCELLED_STATUSES = [ORDER_STATUSES.cancelled, 'Cancelled'];
export const PENDING_STATUSES = [ORDER_STATUSES.pending, 'Pending'];

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    productName: String,
    image: String,
    color: String,
    size: String,
    quantity: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    /** The product's cost when the order was placed, so profit stays right if the cost changes later. Staff only. */
    unitCost: { type: Number, min: 0, select: false },
  },
  // unitCost is for profit reports only: never send it in an answer (it is still in memory right after an order is placed).
  { _id: false, toJSON: hideFields('unitCost') },
);

/** The delivery address field by field, so the courier gets everything they need. */
const addressDetailsSchema = new mongoose.Schema(
  {
    area: { type: String, trim: true, maxlength: 100 },
    street: { type: String, trim: true, maxlength: 150 },
    building: { type: String, trim: true, maxlength: 30 },
    floor: { type: String, trim: true, maxlength: 20 },
    apartment: { type: String, trim: true, maxlength: 20 },
    landmark: { type: String, trim: true, maxlength: 150 },
    notes: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false },
);

/** One readable line built from the detailed address, kept in `address` for emails and older screens. */
export function formatAddress(details) {
  const parts = [
    details.street,
    details.building && `Building ${details.building}`,
    details.floor && `Floor ${details.floor}`,
    details.apartment && `Apt ${details.apartment}`,
    details.area,
  ].filter(Boolean);
  return parts.join(', ') + (details.landmark ? ` — Landmark: ${details.landmark}` : '');
}

const orderSchema = new mongoose.Schema(
  {
    /** The signed-in customer who placed the order; empty for guest checkout. */
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    addressDetails: addressDetailsSchema,
    governorate: String,
    items: { type: [orderItemSchema], validate: (items) => items.length > 0 },
    subtotal: { type: Number, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, min: 0 },
    status: {
      type: String,
      enum: [...Object.values(ORDER_STATUSES), ...LEGACY_STATUSES],
      default: ORDER_STATUSES.pending,
    },
    /** SHA-256 of the one-time token that lets an anonymous customer cancel their own order. */
    cancelTokenHash: { type: String, select: false },
    cancelTokenExpires: { type: Date, select: false },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true, toJSON: hideFields('cancelTokenHash', 'cancelTokenExpires') },
);

/** Customer-facing (English) names for the stored statuses. */
export const STATUS_LABELS = {
  [ORDER_STATUSES.pending]: 'Pending',
  [ORDER_STATUSES.processing]: 'Being prepared',
  [ORDER_STATUSES.shipped]: 'Shipped',
  [ORDER_STATUSES.delivered]: 'Delivered',
  [ORDER_STATUSES.cancelled]: 'Cancelled',
  Pending: 'Pending',
  Processing: 'Being prepared',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

/** Short reference shown to customers, e.g. #A1B2C3. */
export const orderReference = (order) => `#${String(order._id).slice(-6).toUpperCase()}`;

// Newest-first lists (dashboard, analytics date ranges) and each customer's own orders.
orderSchema.index({ createdAt: -1 });
orderSchema.index({ user: 1, createdAt: -1 });

const Order = mongoose.model('Order', orderSchema);
export default Order;
