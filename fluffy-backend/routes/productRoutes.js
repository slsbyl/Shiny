import express from 'express';
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getProductsForStaff,
  getProductImage,
  getProductById,
  updateProduct,
} from '../controllers/productController.js';
import { createReview, getProductReviews } from '../controllers/reviewController.js';
import { protect, requireStaff } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { createProductSchema, createReviewSchema, productQuerySchema, updateProductSchema } from '../validators/schemas.js';

const router = express.Router();

const reviewLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many reviews from this device. Please try again later.' });

router.get('/', validate(productQuerySchema, 'query'), getAllProducts);
router.get('/manage', protect, requireStaff, getProductsForStaff);
router.get('/:id', validateObjectId, getProductById);
router.get('/:id/image', validateObjectId, getProductImage);

router.get('/:id/reviews', validateObjectId, getProductReviews);
router.post('/:id/reviews', reviewLimiter, protect, validateObjectId, validate(createReviewSchema), createReview);

router.post('/', protect, requireStaff, validate(createProductSchema), createProduct);
router.put('/:id', protect, requireStaff, validateObjectId, validate(updateProductSchema), updateProduct);
router.delete('/:id', protect, requireStaff, validateObjectId, deleteProduct);

export default router;
