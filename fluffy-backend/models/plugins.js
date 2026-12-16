import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;
const BCRYPT_PATTERN = /^\$2[aby]\$\d{2}\$/;

/** Removes the given fields (and `__v`) whenever a document is serialised to JSON. */
export function hideFields(...fields) {
  return {
    transform(doc, ret) {
      for (const field of fields) delete ret[field];
      delete ret.__v;
      return ret;
    },
  };
}

/**
 * Adds bcrypt password hashing, verification and "password changed" tracking to a schema
 * that has a `password` field (selected: false) and a `passwordChangedAt` field.
 */
export function passwordPlugin(schema) {
  schema.pre('save', async function hashPassword() {
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
    if (!this.isNew) this.passwordChangedAt = new Date();
  });

  /**
   * Checks a candidate password. Legacy records that still hold a plaintext password are
   * compared in constant time and transparently upgraded to a bcrypt hash.
   * Requires the document to have been loaded with `.select('+password')`.
   */
  schema.methods.verifyPassword = async function verifyPassword(candidate) {
    if (typeof candidate !== 'string' || !this.password) return false;
    if (BCRYPT_PATTERN.test(this.password)) return bcrypt.compare(candidate, this.password);

    const stored = Buffer.from(this.password);
    const given = Buffer.from(candidate);
    const matches = stored.length === given.length && crypto.timingSafeEqual(stored, given);
    if (matches) {
      this.password = candidate;
      this.markModified('password'); // same value as before, so force the hashing hook to run
      await this.save({ validateBeforeSave: false });
    }
    return matches;
  };

  /**
   * True if the password changed after a token issued at `issuedAtSeconds`.
   * JWT `iat` has 1-second resolution, so a token issued in the same second as the change stays valid
   * (that is the fresh token handed out right after a reset).
   */
  schema.methods.changedPasswordAfter = function changedPasswordAfter(issuedAtSeconds) {
    if (!this.passwordChangedAt) return false;
    return Math.floor(this.passwordChangedAt.getTime() / 1000) > issuedAtSeconds;
  };
}
