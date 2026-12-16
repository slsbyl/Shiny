import crypto from 'node:crypto';
import Product from '../models/productModel.js';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Product photos on Cloudinary (free plan): the database stores only the photo's URL, Cloudinary
 * serves it from its CDN, already resized and in the lightest format each browser supports.
 */

const FOLDER = 'shiny/products';
/** The largest stored size; bigger originals are scaled down on upload (shop pages never show more). */
const STORED_LIMIT = 'c_limit,w_2000,h_2000';

function parseCloudinaryUrl(value) {
  const match = /^cloudinary:\/\/(\w+):([\w-]+)@([\w-]+)$/.exec(value.trim());
  return match ? { apiKey: match[1], apiSecret: match[2], cloudName: match[3] } : null;
}

const account = config.cloudinaryUrl ? parseCloudinaryUrl(config.cloudinaryUrl) : null;
if (config.cloudinaryUrl && !account) console.error('[images] CLOUDINARY_URL is not in the form cloudinary://key:secret@cloud.');

export const imagesOnCloudinary = () => Boolean(account);

const isDataImage = (value) => typeof value === 'string' && value.startsWith('data:image/');

/** Cloudinary signs requests with SHA-1 over the sorted parameters followed by the secret. */
function signed(params) {
  const timestamp = Math.floor(Date.now() / 1000);
  const all = { ...params, timestamp };
  const toSign = Object.keys(all)
    .sort()
    .map((key) => `${key}=${all[key]}`)
    .join('&');
  const signature = crypto.createHash('sha1').update(toSign + account.apiSecret).digest('hex');
  return new URLSearchParams({ ...all, signature, api_key: account.apiKey });
}

async function callCloudinary(action, params, extra = {}) {
  const body = signed(params);
  for (const [key, value] of Object.entries(extra)) body.set(key, value);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${account.cloudName}/image/${action}`, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(60_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Cloudinary answered ${res.status}`);
  return data;
}

/**
 * Uploads one photo and returns its URL. The name comes from the photo's content, so uploading the
 * same photo twice (or on two products) stores it once.
 */
async function upload(dataUrl) {
  const hash = crypto.createHash('sha256').update(dataUrl).digest('hex').slice(0, 32);
  const result = await callCloudinary(
    'upload',
    { folder: FOLDER, public_id: hash, overwrite: 'false', transformation: STORED_LIMIT },
    { file: dataUrl },
  );
  return result.secure_url;
}

/** Replaces uploaded photos (data URLs) with Cloudinary URLs; URLs are kept as they are. */
export async function storeImages(fields) {
  if (!account) return fields;
  const out = { ...fields };
  try {
    if (isDataImage(out.image)) out.image = await upload(out.image);
    if (Array.isArray(out.images)) {
      out.images = await Promise.all(out.images.map((image) => (isDataImage(image) ? upload(image) : image)));
    }
  } catch (err) {
    console.error('[images] Upload failed:', err.message);
    throw new AppError(502, "The photos couldn't be uploaded. Please try again.");
  }
  return out;
}

/** "https://res.cloudinary.com/<cloud>/image/upload/v123/shiny/products/abc.jpg" -> "shiny/products/abc" */
export function cloudinaryPublicId(url) {
  if (!account || typeof url !== 'string') return null;
  const prefix = `https://res.cloudinary.com/${account.cloudName}/image/upload/`;
  if (!url.startsWith(prefix)) return null;
  const path = url
    .slice(prefix.length)
    .split('/')
    .filter((part) => !/^v\d+$/.test(part) && !part.includes(','))
    .join('/');
  const id = path.replace(/\.[a-z0-9]+$/i, '');
  return id.startsWith(`${FOLDER}/`) ? id : null;
}

/**
 * Deletes photos that no product uses any more (after a product is deleted or its photos change).
 * Runs in the background: a failure only leaves an unused file behind, never breaks the request.
 */
export function deleteUnusedImages(urls) {
  if (!account) return;
  const candidates = [...new Set(urls.filter(Boolean))];
  (async () => {
    for (const url of candidates) {
      const publicId = cloudinaryPublicId(url);
      if (!publicId) continue;
      const stillUsed = (await Product.exists({ image: url })) || (await Product.exists({ images: url }));
      if (stillUsed) continue;
      await callCloudinary('destroy', { public_id: publicId, invalidate: 'true' });
    }
  })().catch((err) => console.error('[images] Clean-up failed:', err.message));
}

/**
 * A Cloudinary photo resized on the fly (f_auto/q_auto pick the lightest format and quality).
 * `format` forces a format for places that need a plain JPEG (emails, link previews, ad catalogues).
 */
export function resizedImageUrl(url, width, format = 'auto') {
  if (!cloudinaryPublicId(url)) return url;
  return url.replace('/image/upload/', `/image/upload/c_limit,w_${width},f_${format},q_auto/`);
}
