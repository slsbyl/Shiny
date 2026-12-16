import express from 'express';
import { getAnalytics } from '../controllers/analyticsController.js';
import { protect, requireStaff } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { analyticsQuerySchema } from '../validators/schemas.js';

const router = express.Router();

router.get('/', protect, requireStaff, validate(analyticsQuerySchema, 'query'), getAnalytics);

export default router;
