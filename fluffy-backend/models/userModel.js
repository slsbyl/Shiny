import mongoose from 'mongoose';
import { hideFields, passwordPlugin } from './plugins.js';
import { hashToken, randomToken } from '../utils/tokens.js';

export const USER_ROLES = ['owner', 'admin', 'customer'];
export const STAFF_ROLES = ['owner', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 30 },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'customer' },
    /**
     * false until the sign-up code is entered. Accounts created before codes existed have no value
     * and count as confirmed, which is why there is no default (see `isEmailVerified`).
     */
    emailVerified: Boolean,
    /** Opted in to "new in" emails. Only an explicit true counts. */
    marketingEmails: Boolean,
    passwordChangedAt: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: hideFields('password', 'passwordChangedAt', 'passwordResetToken', 'passwordResetExpires'),
  },
);

userSchema.plugin(passwordPlugin);

const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;

/** Creates a single-use reset token; only its SHA-256 hash is stored. Returns the raw token. */
userSchema.methods.createPasswordResetToken = function createPasswordResetToken() {
  const resetToken = randomToken(32);
  this.passwordResetToken = hashToken(resetToken);
  this.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  return resetToken;
};

userSchema.methods.isEmailVerified = function isEmailVerified() {
  return this.emailVerified !== false;
};

const User = mongoose.model('User', userSchema);
export default User;
