import mongoose from 'mongoose';
import { hideFields } from './plugins.js';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    price: { type: Number, required: true, min: 0 },
    /** Original price before a discount. A product is "on sale" when this is above `price`. */
    compareAtPrice: { type: Number, min: 0 },
    /** What one piece costs the store to make or buy. Staff only: never sent to shoppers. */
    costPrice: { type: Number, min: 0, select: false },
    description: { type: String, trim: true, maxlength: 2000 },
    image: String,
    images: [String],
    category: { type: String, trim: true, maxlength: 60 },
    sizes: [String],
    colors: [String],
    stock: { type: Number, default: 0, min: 0 },
    /**
     * Optional pieces left per colour ({ "#ECAFB7": 3, "Black": 5 }). When set, `stock` is their
     * total and each order takes from its colour.
     */
    colorStock: { type: Map, of: { type: Number, min: 0 } },
    /** The product's own size guide (measurements in cm, written by the owner). */
    sizeChart: {
      type: new mongoose.Schema(
        {
          rows: [
            new mongoose.Schema(
              { size: String, bust: String, waist: String, hips: String, length: String },
              { _id: false },
            ),
          ],
          note: String,
        },
        { _id: false },
      ),
      default: undefined,
    },
    isBestSeller: { type: Boolean, default: false },
    isNewArrival: { type: Boolean, default: false },
    /** Average star rating and number of reviews, kept up to date by the review endpoints. */
    rating: Number,
    reviews: Number,
    soldCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, toJSON: hideFields() },
);

productSchema.index({ createdAt: -1 });
productSchema.index({ category: 1, createdAt: -1 });

const Product = mongoose.model('Product', productSchema);
export default Product;
