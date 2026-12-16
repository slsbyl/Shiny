import mongoose from 'mongoose';
import { hideFields } from './plugins.js';

export const NOTIFICATION_TYPES = ['order_placed', 'order_status', 'order_cancelled', 'new_order', 'new_review'];
const KEEP_FOR_DAYS = 90;

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, trim: true, maxlength: 300 },
    /** An in-app path such as /account; never an external URL. */
    link: { type: String, trim: true, maxlength: 200, match: /^\/[\w\-./]*$/ },
    read: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: hideFields() },
);

notificationSchema.index({ user: 1, createdAt: -1 });
// Old notifications clean themselves up.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: KEEP_FOR_DAYS * 24 * 60 * 60 });

const Notification = mongoose.model('Notification', notificationSchema);
export default Notification;
