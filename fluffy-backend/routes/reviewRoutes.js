import express from 'express';
import { deleteReview, updateReview } from '../controllers/reviewController.js';
import { protect } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { updateReviewSchema } from '../validators/schemas.js';

// Listing and writing reviews live under /products/:id/reviews (see productRoutes.js).
const router = express.Router();

router.patch('/:id', protect, validateObjectId, validate(updateReviewSchema), updateReview);
router.delete('/:id', protect, validateObjectId, deleteReview);

export default router;
