import express from 'express';
import { tryOn } from '../controllers/vtoController.js';
import { rateLimit } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { tryOnSchema } from '../validators/schemas.js';

const router = express.Router();

// Each request spends paid GPU time on Hugging Face, so it is tightly limited per IP.
const tryOnLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 8, message: 'You have used the try-on a lot. Please wait a few minutes.' });

router.post('/', tryOnLimiter, validate(tryOnSchema), tryOn);

export default router;
