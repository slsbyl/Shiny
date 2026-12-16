/** Shapes returned by the Shiny API (see fluffy-backend/models). */

export type UserRole = "owner" | "admin" | "customer";

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  /** false until the sign-up code is entered; older accounts have no value and count as confirmed. */
  emailVerified?: boolean;
  /** Opted in to "new in" emails. */
  marketingEmails?: boolean;
}

export interface Product {
  _id: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  /** Staff only: what one piece costs the store. */
  costPrice?: number;
  description?: string;
  image?: string;
  images?: string[];
  category?: string;
  sizes?: string[];
  colors?: string[];
  stock: number;
  /** Pieces left per colour, when the owner tracks stock by colour (then `stock` is their total). */
  colorStock?: Record<string, number>;
  /** The piece's own size guide, written by the owner. */
  sizeChart?: SizeChart;
  /** Average star rating and number of reviews. */
  rating?: number;
  reviews?: number;
  soldCount?: number;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  createdAt?: string;
}

export type ProductInput = Omit<Product, "_id" | "soldCount" | "createdAt" | "compareAtPrice" | "costPrice" | "colorStock" | "sizeChart" | "rating" | "reviews"> & {
  compareAtPrice?: number | null;
  colorStock?: Record<string, number> | null;
  /** null removes the size guide. */
  sizeChart?: SizeChart | null;
  costPrice?: number | null;
  /** New products only: email it to customers who opted in to "new in" emails. */
  notifySubscribers?: boolean;
};

export interface OrderItem {
  productId: string;
  productName: string;
  image?: string;
  color?: string;
  size?: string;
  quantity: number;
  price: number;
}

export interface Order {
  _id: string;
  customerName: string;
  email?: string;
  phone: string;
  address: string;
  addressDetails?: AddressDetails;
  governorate?: string;
  items: OrderItem[];
  subtotal?: number;
  shippingFee: number;
  totalAmount: number;
  status: string;
  createdAt?: string;
  date?: string;
}

/** The delivery address field by field (area, street and building are required). */
export interface AddressDetails {
  area: string;
  street: string;
  building: string;
  floor?: string;
  apartment?: string;
  landmark?: string;
  notes?: string;
}

export interface CheckoutInput {
  customerName: string;
  email: string;
  phone: string;
  addressDetails: AddressDetails;
  governorate: string;
  items: { productId: string; size?: string; color?: string; quantity: number }[];
  /** The 6-digit code emailed to confirm the order (not needed for confirmed accounts using their own email). */
  emailCode?: string;
}

export interface PlacedOrder {
  order: Order;
  orderId: string;
  cancelToken: string;
}

export interface ShippingInfo {
  rates: Record<string, number>;
  freeShippingThreshold: number;
}

export interface Review {
  _id: string;
  product: string;
  user: string;
  name: string;
  rating: number;
  text: string;
  verifiedBuyer: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewSummary {
  count: number;
  average: number;
}

export interface ReviewInput {
  rating: number;
  text: string;
}

export type NotificationType = "order_placed" | "order_status" | "order_cancelled" | "new_order" | "new_review";

export interface AppNotification {
  _id: string;
  type: NotificationType;
  title: string;
  message?: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface SizeChartRow {
  size: string;
  bust?: string;
  waist?: string;
  hips?: string;
  length?: string;
}

export interface SizeChart {
  rows: SizeChartRow[];
  note?: string;
}
