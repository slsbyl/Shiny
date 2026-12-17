import Product from '../models/productModel.js';
import { announceNewProduct } from '../services/announcementService.js';
import { deleteUnusedImages, resizedImageUrl, storeImages } from '../services/imageService.js';
import { cached, clearProductCache } from '../services/productCache.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

/** Upper bound on one catalogue answer, so a very large catalogue cannot exhaust memory or bandwidth. */
const MAX_LISTED = 500;
/**
 * Browsers check back every time (stock and ratings stay current), but the ETag turns an unchanged
 * catalogue into an empty "304 Not Modified" answer, so it is downloaded only when it changes.
 */
const CATALOGUE_CACHE = 'no-cache';

/**
 * Per-colour stock: keeps only the product's colours and makes `stock` their total, so every
 * "in stock" check and the dashboard keep working on one number.
 */
function withColorStock(fields) {
  if (!fields.colorStock) return fields;
  const colors = fields.colors;
  const colorStock = Object.fromEntries(Object.entries(fields.colorStock).filter(([key]) => !colors || colors.includes(key)));
  const stock = Object.values(colorStock).reduce((sum, count) => sum + count, 0);
  return { ...fields, colorStock, stock };
}

export const getAllProducts = asyncHandler(async (req, res) => {
  const { category } = req.validated.query;
  // Categories match whatever the letter case ("skirts" finds "Skirts"), like the shop page does (DEF-009).
  const key = category && category.toLowerCase() !== 'all' ? category.toLowerCase() : 'all';
  const products = await cached(`list:${key}`, () =>
    Product.find(key === 'all' ? {} : { category: key })
      .collation({ locale: 'en', strength: 2 })
      .sort({ createdAt: -1 })
      .limit(MAX_LISTED)
      .select('-__v')
      .lean(),
  );
  res.set('Cache-Control', CATALOGUE_CACHE);
  res.json({ status: 'success', data: { products } });
});

/** Staff view of the catalogue, including each product's cost price. */
export const getProductsForStaff = asyncHandler(async (req, res) => {
  const products = await Product.find().select('+costPrice').sort({ createdAt: -1 });
  res.json({ status: 'success', data: { products } });
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await cached(`one:${req.params.id}`, () => Product.findById(req.params.id).select('-__v').lean());
  if (!product) throw new AppError(404, 'Product not found.');
  res.set('Cache-Control', CATALOGUE_CACHE);
  res.json({ status: 'success', data: { product } });
});

export const createProduct = asyncHandler(async (req, res) => {
  const { notifySubscribers, colorStock, sizeChart, ...fields } = req.validated.body;
  const product = await Product.create(
    await storeImages(withColorStock({ ...fields, ...(colorStock ? { colorStock } : {}), ...(sizeChart ? { sizeChart } : {}) })),
  );
  clearProductCache();
  res.status(201).json({ status: 'success', data: { product } });
  if (notifySubscribers) {
    announceNewProduct(product).catch((err) => console.error('[email] Announcement failed:', err.message));
  }
});

const DATA_URL = /^data:(image\/(?:png|jpe?g|webp|gif));base64,(.+)$/;

/** A product's photo as a real image file, so email apps (which block inline data images) can show it. */
export const getProductImage = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('image images').lean();
  const index = Math.min(Number(req.query.i) || 0, 7);
  const source = [product?.image, ...(product?.images ?? [])].filter(Boolean)[index];
  if (!source) throw new AppError(404, 'This product has no photo.');
  // Cloudinary photos: a JPEG of sensible size, which every email app and link preview can show.
  if (/^https:\/\//.test(source)) return res.redirect(302, resizedImageUrl(source, 1200, 'jpg'));

  const match = DATA_URL.exec(source);
  if (!match) throw new AppError(404, 'This product has no photo.');
  res.set({ 'Content-Type': match[1], 'Cache-Control': 'public, max-age=86400', 'Cross-Origin-Resource-Policy': 'cross-origin' });
  res.send(Buffer.from(match[2], 'base64'));
});

export const updateProduct = asyncHandler(async (req, res) => {
  const updates = await storeImages(withColorStock({ ...req.validated.body }));
  const photosChanged = 'image' in updates || 'images' in updates;
  const before = photosChanged ? await Product.findById(req.params.id).select('image images').lean() : null;
  const unset = {};
  // null clears an optional field (no more sale price, cost not known, one stock figure, no size guide).
  for (const field of ['compareAtPrice', 'costPrice', 'colorStock', 'sizeChart']) {
    if (updates[field] === null) {
      delete updates[field];
      unset[field] = 1;
    }
  }
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { ...updates, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
    { new: true, runValidators: true },
  ).select('+costPrice');
  if (!product) throw new AppError(404, 'Product not found.');
  clearProductCache();
  if (before) {
    const kept = new Set([product.image, ...(product.images ?? [])]);
    deleteUnusedImages([before.image, ...(before.images ?? [])].filter((url) => !kept.has(url)));
  }
  res.json({ status: 'success', data: { product } });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new AppError(404, 'Product not found.');
  clearProductCache();
  deleteUnusedImages([product.image, ...(product.images ?? [])]);
  res.status(204).end();
});
