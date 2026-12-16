import mongoose from 'mongoose';

export const CODE_PURPOSES = ['signup', 'order'];

/** A one-time code sent by email. Only a hash of the code is stored, and MongoDB deletes it once expired. */
const emailCodeSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    purpose: { type: String, required: true, enum: CODE_PURPOSES },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

emailCodeSchema.index({ email: 1, purpose: 1 }, { unique: true });
emailCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const EmailCode = mongoose.model('EmailCode', emailCodeSchema);
export default EmailCode;
