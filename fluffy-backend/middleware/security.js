import { config, isProduction } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/** Hardened response headers for a JSON-only API. */
export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

/** Only origins from the explicit allow-list may call the API from a browser. */
export const corsOptions = {
  origin(origin, callback) {
    if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
    return callback(new AppError(403, 'Origin not allowed.'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
};

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripDangerousKeys(value, depth = 0) {
  if (depth > 20 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripDangerousKeys(item, depth + 1));
  const clean = {};
  for (const [key, inner] of Object.entries(value)) {
    if (key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key)) continue;
    clean[key] = stripDangerousKeys(inner, depth + 1);
  }
  return clean;
}

/** Removes MongoDB operators and prototype-pollution keys from request bodies (defence in depth). */
export function sanitizeBody(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = stripDangerousKeys(req.body);
  next();
}

/**
 * Small in-memory fixed-window rate limiter, keyed by client IP.
 * Good enough for a single instance; swap for a shared store if the API is scaled out.
 */
export function rateLimit({
  windowMs,
  max,
  message = 'Too many requests. Please try again later.',
  enabled = config.rateLimitEnabled,
}) {
  const hits = new Map();
  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs);
  sweeper.unref();

  return (req, res, next) => {
    if (!enabled) return next();
    const now = Date.now();
    const key = req.ip || 'unknown';
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ status: 'error', message });
    }
    return next();
  };
}
