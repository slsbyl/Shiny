import express from 'express';
import {
  forgotPassword,
  getMe,
  login,
  resendSignupCode,
  resetPassword,
  signup,
  unsubscribe,
  updatePreferences,
  verifyEmail,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import {
  forgotPasswordSchema,
  loginSchema,
  preferencesSchema,
  resendCodeSchema,
  resetPasswordSchema,
  resetTokenParams,
  signupSchema,
  unsubscribeSchema,
  verifyEmailSchema,
} from '../validators/schemas.js';

const router = express.Router();

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many attempts. Please wait 15 minutes.' });
const codeLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many code requests. Please try again later.' });
const emailLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 5, message: 'Too many reset requests. Please try again later.' });

router.post('/signup', authLimiter, validate(signupSchema), signup);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), verifyEmail);
router.post('/resend-code', codeLimiter, validate(resendCodeSchema), resendSignupCode);
router.post('/unsubscribe', authLimiter, validate(unsubscribeSchema), unsubscribe);
router.post('/forgot-password', emailLimiter, validate(forgotPasswordSchema), forgotPassword);
router.patch(
  '/reset-password/:token',
  authLimiter,
  validate(resetTokenParams, 'params'),
  validate(resetPasswordSchema),
  resetPassword,
);
router.get('/me', protect, getMe);
router.patch('/me/preferences', protect, validate(preferencesSchema), updatePreferences);

export default router;
