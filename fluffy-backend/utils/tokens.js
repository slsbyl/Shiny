import crypto from 'node:crypto';

/** SHA-256 hex digest, used to store one-time tokens without keeping the raw value. */
export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/** Signed, never-expiring token for the one-click unsubscribe link in marketing emails. */
export function unsubscribeToken(userId, secret) {
  return crypto.createHmac('sha256', secret).update(`unsubscribe:${userId}`).digest('hex').slice(0, 40);
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}
