import express from 'express';
import {
  deleteNotification,
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/auth.js';
import { validate, validateObjectId } from '../middleware/validate.js';
import { notificationQuerySchema } from '../validators/schemas.js';

const router = express.Router();

router.use(protect);
router.get('/', validate(notificationQuerySchema, 'query'), getMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', validateObjectId, markNotificationRead);
router.delete('/:id', validateObjectId, deleteNotification);

export default router;
