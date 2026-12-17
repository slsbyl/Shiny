import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const env = process.env;

export const isProduction = env.NODE_ENV === 'production' || Boolean(env.RAILWAY_ENVIRONMENT);
export const isTest = env.NODE_ENV === 'test';

const LOCAL_FRONTENDS = ['http://localhost:8080', 'http://localhost:5173', 'http://localhost:3000'];

function resolveJwtSecret() {
  if (env.JWT_SECRET) {
    if (env.JWT_SECRET.length < 32 && !isTest) {
      console.warn('[config] JWT_SECRET is shorter than 32 characters. Use a long random value.');
    }
    return env.JWT_SECRET;
  }
  if (isProduction) {
    throw new Error('JWT_SECRET must be set in production.');
  }
  if (!isTest) {
    console.warn('[config] JWT_SECRET is not set: using a random secret, so sessions reset on every restart.');
  }
  return crypto.randomBytes(48).toString('hex');
}

const MAX_SESSION_DAYS = 30;
const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 };

/** Session lifetime such as "7d" or "12h", capped at 30 days so a stolen token cannot live for months. */
function resolveJwtExpiry() {
  const value = (env.JWT_EXPIRES_IN || '7d').trim();
  const match = /^(\d+)([smhd])$/.exec(value);
  const seconds = match ? Number(match[1]) * UNIT_SECONDS[match[2]] : NaN;
  if (seconds > 0 && seconds <= MAX_SESSION_DAYS * UNIT_SECONDS.d) return value;
  if (!isTest) console.warn(`[config] JWT_EXPIRES_IN "${value}" is invalid or longer than ${MAX_SESSION_DAYS} days; using 7d.`);
  return '7d';
}

function resolveDatabaseUrl() {
  const url = env.DATABASE_URL || env.MONGODB_URI || env.MONGO_URL;
  if (url) return url;
  if (isProduction) throw new Error('DATABASE_URL must be set in production.');
  return 'mongodb://127.0.0.1:27017/shiny';
}

function splitList(value) {
  return (value || '')
    .split(',')
    .map((item) => item.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

if (isProduction && !env.FRONTEND_URL) {
  console.warn('[config] FRONTEND_URL is not set: the website will not be allowed to call this API, and email links will be wrong.');
}
const frontendUrl = (env.FRONTEND_URL || LOCAL_FRONTENDS[0]).replace(/\/$/, '');

if (isProduction && env.RATE_LIMIT === 'off') {
  console.warn('[config] RATE_LIMIT=off: request limits are disabled. Use this only on a test environment.');
}

export const config = Object.freeze({
  port: Number(env.PORT) || 3000,
  databaseUrl: resolveDatabaseUrl(),
  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: resolveJwtExpiry(),
  frontendUrl,
  corsOrigins: [
    ...new Set([
      frontendUrl,
      ...splitList(env.CORS_ORIGINS),
      ...(isProduction ? [] : LOCAL_FRONTENDS),
    ]),
  ],
  trustProxy: env.TRUST_PROXY !== undefined ? Number(env.TRUST_PROXY) : isProduction ? 1 : 0,
  /**
   * EmailJS sends through the shop's own Gmail over HTTPS (free: 200 emails a month, no domain, works on
   * Render's free plan, which blocks SMTP). When it is set up it is used first; then Brevo, then Resend.
   */
  emailJs: {
    serviceId: env.EMAILJS_SERVICE_ID || '',
    templateId: env.EMAILJS_TEMPLATE_ID || '',
    publicKey: env.EMAILJS_PUBLIC_KEY || '',
    privateKey: env.EMAILJS_PRIVATE_KEY || '',
  },
  /** Brevo (free: 300 emails a day, any recipient, no domain needed); Resend is the fallback. */
  brevoApiKey: env.BREVO_API_KEY || '',
  resendApiKey: env.RESEND_API_KEY || '',
  emailFrom: env.EMAIL_FROM || 'Shiny <onboarding@resend.dev>',
  /** Public address of this API, used for links and product photos inside emails. */
  apiPublicUrl: (env.API_PUBLIC_URL || `http://localhost:${Number(env.PORT) || 3000}`).replace(/\/$/, ''),
  huggingFaceApiKey: env.HUGGINGFACE_API_KEY || '',
  /**
   * Product photos go to Cloudinary when this is set (cloudinary://<key>:<secret>@<cloud>), so the
   * database keeps only short URLs. Without it (local demo, tests) photos stay inside the product.
   */
  cloudinaryUrl: env.CLOUDINARY_URL || '',
  freeShippingThreshold: Number(env.FREE_SHIPPING_THRESHOLD) || 2000,
  /** RATE_LIMIT=off turns the request limits off (for automated test runs only; keep them on in production). */
  rateLimitEnabled: !isTest && env.RATE_LIMIT !== 'off',
  /**
   * TEST_HOOKS=on (local demo only, never in production) adds GET /api/v1/test-hooks/outbox so
   * automated UI and API tests can read the email codes and reset links that were "sent".
   */
  testHooks: !isProduction && env.TEST_HOOKS === 'on',
  /** VTO_STUB=on (local demo only) answers try-on requests without calling the external AI service. */
  vtoStub: !isProduction && env.VTO_STUB === 'on',
});
