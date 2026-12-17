import express from 'express';
import { cancelOrder, createOrder, deleteOrder, getAllOrders, getMyOrders, setOrderStatus } from '../controllers/orderController.js';
import { optionalAuth, protect, requireStaff } from '../middleware/auth.js';
import { rateLimit } from '../middleware/security.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { cancelOrderSchema, createOrderSchema, orderStatusSchema } from '../validators/schemas.js';

const router = express.Router();

const checkoutLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15, message: 'Too many orders from this device. Please try again later.' });

// Signed-in customers get the order linked to their account; guests can still check out.
router.post('/', checkoutLimiter, optionalAuth, validate(createOrderSchema), createOrder);
router.post('/:id/cancel', checkoutLimiter, validateObjectId, optionalAuth, validate(cancelOrderSchema), cancelOrder);

router.get('/mine', protect, getMyOrders);
router.get('/', protect, requireStaff, getAllOrders);
router.patch('/:id/status', protect, requireStaff, validateObjectId, validate(orderStatusSchema), setOrderStatus);
router.delete('/:id', protect, requireStaff, validateObjectId, deleteOrder);

export default router;
