import express from 'express';
import { getShippingRates, updateShippingRates } from '../controllers/shippingController.js';
import { protect, requireStaff } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { shippingRatesSchema } from '../validators/schemas.js';

const router = express.Router();

router.get('/', getShippingRates);
router.put('/', protect, requireStaff, validate(shippingRatesSchema), updateShippingRates);

export default router;
