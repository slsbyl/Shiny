import User, { STAFF_ROLES } from '../models/userModel.js';
import { verifyToken } from '../services/tokenService.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

function readBearerToken(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

/**
 * Authenticates the request and loads the account from the database on every call,
 * so deleted accounts, role changes and password changes take effect immediately. Sets `req.user`.
 */
export const protect = asyncHandler(async (req, res, next) => {
  const payload = verifyToken(readBearerToken(req));
  // Tokens from the retired factory portal carry kind "factory" and are no longer accepted.
  if (!payload?.id || (payload.kind && payload.kind !== 'user')) throw new AppError(401, 'Please log in to continue.');

  const user = await User.findById(payload.id).select('+passwordChangedAt');
  if (!user || user.changedPasswordAfter(payload.iat)) {
    throw new AppError(401, 'Your session has expired. Please log in again.');
  }

  req.user = user;
  next();
});

/** Allows only store staff (owner/admin). Must run after `protect`. */
export function requireStaff(req, res, next) {
  if (!req.user || !STAFF_ROLES.includes(req.user.role)) {
    return next(new AppError(403, 'You do not have permission to do this.'));
  }
  return next();
}

/** Like `protect`, but never fails: attaches the account when a valid token is present. */
export const optionalAuth = asyncHandler(async (req, res, next) => {
  if (!readBearerToken(req)) return next();
  return protect(req, res, (err) => next(err instanceof AppError ? undefined : err));
});
