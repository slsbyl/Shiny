import mongoose from 'mongoose';
import Review from '../models/reviewModel.js';
import Product from '../models/productModel.js';
import Order, { CANCELLED_STATUSES } from '../models/orderModel.js';
import { STAFF_ROLES } from '../models/userModel.js';
import { notifyNewReview } from '../services/notificationService.js';
import { clearProductCache } from '../services/productCache.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const MAX_LISTED = 100;

async function summarise(productId) {
  const [stats] = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)) } },
    { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
  ]);
  return { count: stats?.count ?? 0, average: stats ? Math.round(stats.average * 10) / 10 : 0 };
}

/** Keeps the product's star rating (shown on product cards) in step with its reviews. */
async function refreshRating(productId) {
  const { count, average } = await summarise(productId);
  await Product.updateOne({ _id: productId }, count ? { rating: average, reviews: count } : { $unset: { rating: 1, reviews: 1 } });
  clearProductCache();
}

export const getProductReviews = asyncHandler(async (req, res) => {
  if (!(await Product.exists({ _id: req.params.id }))) throw new AppError(404, 'Product not found.');
  const [reviews, summary] = await Promise.all([
    Review.find({ product: req.params.id }).sort({ createdAt: -1 }).limit(MAX_LISTED),
    summarise(req.params.id),
  ]);
  res.json({ status: 'success', data: { reviews, summary } });
});

export const createReview = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).select('name');
  if (!product) throw new AppError(404, 'Product not found.');
  if (await Review.exists({ product: product._id, user: req.user._id })) {
    throw new AppError(409, 'You have already reviewed this piece. Edit your review instead.');
  }

  const verifiedBuyer = Boolean(
    await Order.exists({
      user: req.user._id,
      'items.productId': product._id,
      status: mongoose.trusted({ $nin: CANCELLED_STATUSES }),
    }),
  );

  let review;
  try {
    review = await Review.create({ ...req.validated.body, product: product._id, user: req.user._id, name: req.user.name, verifiedBuyer });
  } catch (err) {
    // Two simultaneous submissions: the unique index lets only one through.
    if (err?.code === 11000) throw new AppError(409, 'You have already reviewed this piece. Edit your review instead.');
    throw err;
  }
  await refreshRating(product._id);
  notifyNewReview(review, product.name);
  res.status(201).json({ status: 'success', data: { review } });
});

/** Loads a review and checks the signed-in account may change it (its author, or staff when deleting). */
async function findOwnReview(req, { staffMayAct }) {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError(404, 'Review not found.');
  const isAuthor = review.user.equals(req.user._id);
  const isStaff = STAFF_ROLES.includes(req.user.role);
  if (!isAuthor && !(staffMayAct && isStaff)) throw new AppError(403, 'You can only change your own review.');
  return review;
}

export const updateReview = asyncHandler(async (req, res) => {
  const review = await findOwnReview(req, { staffMayAct: false });
  Object.assign(review, req.validated.body);
  await review.save();
  await refreshRating(review.product);
  res.json({ status: 'success', data: { review } });
});

export const deleteReview = asyncHandler(async (req, res) => {
  const review = await findOwnReview(req, { staffMayAct: true });
  await review.deleteOne();
  await refreshRating(review.product);
  res.status(204).end();
});
