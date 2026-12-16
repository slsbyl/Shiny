import crypto from 'node:crypto';
import EmailCode from '../models/emailCodeModel.js';
import { AppError } from '../utils/AppError.js';
import { renderVerificationCode, sendEmail } from './emailService.js';

export const CODE_TTL_MINUTES = 10;
export const RESEND_COOLDOWN_SECONDS = 60;
export const MAX_ATTEMPTS = 5;

const hashCode = (email, purpose, code) => crypto.createHash('sha256').update(`${purpose}:${email}:${code}`).digest('hex');

/**
 * Emails a fresh 6-digit code, replacing any earlier one for the same email and purpose.
 * Refuses to send again within a minute, so the endpoint cannot be used to flood an inbox.
 */
export async function sendCode(email, purpose, name) {
  const existing = await EmailCode.findOne({ email, purpose });
  if (existing) {
    const wait = Math.ceil((existing.sentAt.getTime() + RESEND_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000);
    if (wait > 0) throw new AppError(429, `Please wait ${wait} seconds before asking for a new code.`, 'CODE_COOLDOWN');
  }

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const now = new Date();
  await EmailCode.findOneAndUpdate(
    { email, purpose },
    { codeHash: hashCode(email, purpose, code), attempts: 0, sentAt: now, expiresAt: new Date(now.getTime() + CODE_TTL_MINUTES * 60_000) },
    { upsert: true, setDefaultsOnInsert: true },
  );

  const sent = await sendEmail({ to: email, ...renderVerificationCode({ name, code, purpose, minutes: CODE_TTL_MINUTES }), meta: { code, purpose } });
  if (!sent) {
    await EmailCode.deleteOne({ email, purpose });
    throw new AppError(503, "We couldn't send the email right now. Please try again in a few minutes.", 'EMAIL_UNAVAILABLE');
  }
}

/**
 * Checks a code. A wrong code counts as an attempt; after 5 the code is void and a new one is needed.
 * `consume: false` keeps the code (for example until the order is really placed); call `consumeCode` after.
 */
export async function checkCode(email, purpose, code, { consume = true } = {}) {
  const record = await EmailCode.findOne({ email, purpose });
  if (!record || record.expiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'This code has expired. Ask for a new one.', 'CODE_EXPIRED');
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    throw new AppError(400, 'Too many wrong codes. Ask for a new one.', 'CODE_EXPIRED');
  }

  const expected = Buffer.from(record.codeHash, 'hex');
  const given = Buffer.from(hashCode(email, purpose, String(code)), 'hex');
  if (!crypto.timingSafeEqual(expected, given)) {
    record.attempts += 1;
    await record.save();
    const left = MAX_ATTEMPTS - record.attempts;
    throw new AppError(400, left ? `That code isn't right. ${left} attempt(s) left.` : 'Too many wrong codes. Ask for a new one.', left ? 'CODE_INVALID' : 'CODE_EXPIRED');
  }
  if (consume) await record.deleteOne();
}

export const consumeCode = (email, purpose) => EmailCode.deleteOne({ email, purpose });
