import mongoose from 'mongoose';
import { hideFields } from './plugins.js';

export const REVIEW_TEXT = { min: 10, max: 600 };

const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    /** The author's name when the review was written (accounts can be renamed or deleted). */
    name: { type: String, required: true, trim: true, maxlength: 80 },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    text: { type: String, required: true, trim: true, minlength: REVIEW_TEXT.min, maxlength: REVIEW_TEXT.max },
    /** True when the author had a (not cancelled) order containing this product when reviewing. */
    verifiedBuyer: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: hideFields() },
);

// One review per customer per product: a second one is an edit, not a new review.
reviewSchema.index({ product: 1, user: 1 }, { unique: true });

const Review = mongoose.model('Review', reviewSchema);
export default Review;
