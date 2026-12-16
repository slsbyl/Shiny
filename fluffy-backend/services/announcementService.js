import mongoose from 'mongoose';
import User from '../models/userModel.js';
import { config } from '../config/env.js';
import { unsubscribeToken } from '../utils/tokens.js';
import { renderNewProduct, sendEmail } from './emailService.js';

const STOP_AFTER_FAILURES = 3;

/**
 * Emails a new product to every confirmed customer who opted in, one at a time so the free email
 * plan's rate is respected. Stops early when the provider keeps refusing (for example the daily limit).
 * Runs in the background; returns a summary for logs and tests.
 */
export async function announceNewProduct(product) {
  const subscribers = await User.find({ marketingEmails: true, emailVerified: mongoose.trusted({ $ne: false }) })
    .select('name email')
    .lean();

  const productUrl = `${config.frontendUrl}/product/${product._id}`;
  const imageUrl = product.image || product.images?.length ? `${config.apiPublicUrl}/api/v1/products/${product._id}/image` : '';
  let sent = 0;
  let failuresInARow = 0;

  for (const user of subscribers) {
    const unsubscribeUrl = `${config.frontendUrl}/unsubscribe?u=${user._id}&t=${unsubscribeToken(user._id, config.jwtSecret)}`;
    const ok = await sendEmail({
      to: user.email,
      ...renderNewProduct({ name: user.name, product, productUrl, imageUrl, unsubscribeUrl }),
      headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
      meta: { productId: String(product._id), unsubscribeUrl },
    });
    if (ok) {
      sent += 1;
      failuresInARow = 0;
    } else if (++failuresInARow >= STOP_AFTER_FAILURES) {
      console.error(`[email] Stopped the "${product.name}" announcement after ${sent} of ${subscribers.length}: the provider keeps refusing.`);
      break;
    }
  }
  console.info(`[email] "${product.name}" announced to ${sent} of ${subscribers.length} subscriber(s).`);
  return { sent, total: subscribers.length };
}
