import { z } from 'zod';
import { REVIEW_TEXT } from '../models/reviewModel.js';
import mongoose from 'mongoose';
import { EGYPT_GOVERNORATES } from '../constants/governorates.js';
import { ORDER_STATUSES } from '../models/orderModel.js';

const MAX_IMAGE_CHARS = 7_000_000; // ~5 MB binary once base64-encoded
const DATA_IMAGE = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const SAFE_URL = /^(https:\/\/[^\s"'<>]+|\/[\w\-./]+)$/;
const HEX_OR_NAME_COLOR = /^(#[0-9a-fA-F]{3,8}|[\p{L} \-]{1,30})$/u;

const text = (max) => z.string().trim().min(1).max(max);
const optionalText = (max) => z.string().trim().max(max).optional();
const money = z.number().finite().min(0).max(10_000_000);
const count = z.number().int().min(0).max(1_000_000);

export const objectId = z.string().refine((value) => mongoose.isValidObjectId(value), 'must be a valid id');
export const email = z.string().trim().toLowerCase().max(254).email();
export const password = z.string().min(8, 'must be at least 8 characters').max(128);
export const phone = z.string().trim().min(5).max(30).regex(/^[+\d\s()-]+$/, 'must be a phone number');

export const dataImage = z.string().max(MAX_IMAGE_CHARS).regex(DATA_IMAGE, 'must be a PNG, JPEG, WebP or GIF image');
export const imageRef = z.string().max(MAX_IMAGE_CHARS).refine(
  (value) => DATA_IMAGE.test(value) || SAFE_URL.test(value),
  'must be an uploaded image or an https URL',
);
const color = z.string().trim().max(30).regex(HEX_OR_NAME_COLOR, 'must be a colour name or hex code');
const label = z.string().trim().min(1).max(20);
const governorate = z.enum(EGYPT_GOVERNORATES);

// ---------- Auth ----------
export const signupSchema = z.object({
  name: text(80),
  email,
  password,
  phone: phone.optional().or(z.literal('')),
  marketingEmails: z.boolean().optional(),
});

export const emailCode = z.string().trim().regex(/^\d{6}$/, 'must be the 6-digit code from the email');
export const verifyEmailSchema = z.object({ email, code: emailCode });
export const resendCodeSchema = z.object({ email });
export const preferencesSchema = z.object({ marketingEmails: z.boolean() });
export const unsubscribeSchema = z.object({ u: objectId, t: z.string().regex(/^[a-f0-9]{40}$/, 'invalid link') });

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, passwordConfirm: z.string() })
  .refine((data) => data.password === data.passwordConfirm, { message: 'Passwords do not match.', path: ['passwordConfirm'] });

export const resetTokenParams = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/, 'invalid reset link') });

// ---------- Products ----------
const measurement = z.string().trim().max(20).optional();
/** A product's own size guide: one row per size, body measurements as the owner writes them. */
const sizeChartSchema = z.object({
  rows: z
    .array(z.object({ size: label, bust: measurement, waist: measurement, hips: measurement, length: measurement }))
    .min(1)
    .max(15),
  note: optionalText(300),
});

const productFields = {
  name: text(120),
  price: money,
  compareAtPrice: money.nullable().optional(),
  costPrice: money.nullable().optional(),
  description: optionalText(2000),
  image: imageRef.optional(),
  images: z.array(imageRef).max(8).optional(),
  category: optionalText(60),
  sizes: z.array(label).max(15).optional(),
  colors: z.array(color).max(20).optional(),
  stock: count.optional(),
  /** Pieces per colour; null goes back to a single stock figure for the whole product. */
  colorStock: z
    .record(color, count)
    .refine((value) => Object.keys(value).length <= 20, 'at most 20 colours')
    .nullable()
    .optional(),
  /** null removes the product's size guide. */
  sizeChart: sizeChartSchema.nullable().optional(),
  isBestSeller: z.boolean().optional(),
  isNewArrival: z.boolean().optional(),
};

export const createProductSchema = z.object({
  ...productFields,
  /** Email the piece to customers who opted in to "new in" emails. */
  notifySubscribers: z.boolean().optional(),
});
export const updateProductSchema = z.object(productFields).partial();

export const productQuerySchema = z.object({ category: z.string().trim().max(60).optional() });

// ---------- Orders ----------
// Checkout rules. The website's checkout form (src/lib/checkoutRules.ts) applies the same ones before it sends anything.

/** Eastern Arabic digits (٠١٢ / ۰۱۲) typed on Arabic keyboards become 0-9, so "٠١٠٠..." is a valid phone. */
export const toLatinDigits = (value) =>
  typeof value === 'string' ? value.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf)) : value;
const digitsFirst = (schema) => z.preprocess((value) => (typeof value === 'string' ? toLatinDigits(value).trim() : value), schema);

/** Egyptian mobile: 010, 011, 012 or 015 then 8 digits; +20 / 0020 in front is fine. Stored as 01XXXXXXXXX. */
const EGYPT_MOBILE = /^(?:(?:\+20|0020)1[0125]\d{8}|01[0125]\d{8})$/;
export const egyptMobile = z
  .preprocess(
    (value) => (typeof value === 'string' ? toLatinDigits(value).replace(/[\s().-]/g, '') : value),
    z.string().regex(EGYPT_MOBILE, 'must be an Egyptian mobile number: 11 digits starting with 010, 011, 012 or 015'),
  )
  .transform((value) => `0${value.slice(-10)}`);

/** First and last name at least: two words of 2+ letters each; letters, spaces, apostrophes, dots and hyphens only. */
const personName = z
  .string()
  .trim()
  .max(100)
  .transform((value) => value.replace(/\s+/g, ' '))
  .refine((value) => /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(value), 'must contain letters only')
  .refine((value) => value.split(' ').filter((word) => (word.match(/\p{L}/gu) ?? []).length >= 2).length >= 2, 'must be your first and last name');

/** A house number: 1-99999 with no leading zero, optionally one letter after it (12A, 12أ). */
const houseNumber = (max) => digitsFirst(z.string().max(max).regex(/^[1-9]\d{0,4}[A-Za-zء-ي]?$/, 'must be a number, like 12 or 12A'));
/** Floor: 0-99 (0 = ground) or the word ground / أرضي. */
const FLOOR = /^(?:[1-9]?\d|g|ground|أرضي|ارضي)$/i;

export const addressDetailsSchema = z.object({
  area: text(100).refine((value) => (value.match(/\p{L}/gu) ?? []).length >= 2, 'must name the city or area'),
  street: text(150).refine((value) => /[\p{L}\d٠-٩]/u.test(value), 'must be a street name or number'),
  building: houseNumber(30),
  floor: digitsFirst(z.string().max(20).refine((value) => value === '' || FLOOR.test(value), 'must be a number from 0 (ground) to 99')).optional(),
  apartment: digitsFirst(z.string().max(20).refine((value) => value === '' || /^[1-9]\d{0,3}[A-Za-zء-ي]?$/.test(value), 'must be a number, like 5 or 5B')).optional(),
  landmark: optionalText(150),
  notes: optionalText(300),
});

export const createOrderSchema = z.object({
  customerName: personName,
  email,
  phone: egyptMobile,
  /** Either the detailed address (the website sends this) or a single line (older clients). */
  addressDetails: addressDetailsSchema.optional(),
  address: text(500).optional(),
  governorate,
  /** The code emailed by POST /orders/email-code. Not needed when signed in with a confirmed account and the same email. */
  emailCode: emailCode.optional(),
  items: z
    .array(
      z.object({
        productId: objectId,
        size: z.string().trim().max(20).optional(),
        color: z.string().trim().max(30).optional(),
        quantity: z.number().int().min(1).max(50),
      }),
    )
    .min(1)
    .max(50),
}).refine((order) => order.addressDetails || order.address, { message: 'Please enter the delivery address.', path: ['addressDetails'] });

export const orderEmailCodeSchema = z.object({ email, name: optionalText(100) });

export const cancelOrderSchema = z.object({ cancelToken: z.string().regex(/^[a-f0-9]{48}$/).optional() });

export const orderStatusSchema = z.object({ status: z.enum(Object.values(ORDER_STATUSES)) });

// ---------- Reviews ----------
const reviewFields = {
  rating: z.number().int('must be a whole number of stars').min(1).max(5),
  text: z.string().trim().min(REVIEW_TEXT.min, `must be at least ${REVIEW_TEXT.min} characters`).max(REVIEW_TEXT.max),
};
export const createReviewSchema = z.object(reviewFields);
export const updateReviewSchema = z
  .object(reviewFields)
  .partial()
  .refine((body) => body.rating !== undefined || body.text !== undefined, 'send a rating or a text to change');

// ---------- Analytics ----------
export const analyticsQuerySchema = z.object({ range: z.enum(['7d', '30d', '90d', '12m', 'all']).default('30d') });

// ---------- Notifications ----------
export const notificationQuerySchema = z.object({
  unread: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// ---------- Shipping ----------
export const shippingRatesSchema = z.object({
  rates: z
    .record(z.string(), money)
    .refine((rates) => Object.keys(rates).every((key) => EGYPT_GOVERNORATES.includes(key)), 'unknown governorate'),
});

// ---------- Virtual try-on ----------
export const tryOnSchema = z.object({
  humanImage: dataImage,
  productImage: dataImage,
  category: z.string().trim().max(60).optional(),
});
