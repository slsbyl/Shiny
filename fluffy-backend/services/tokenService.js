import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export function signToken(id) {
  return jwt.sign({ id: String(id), kind: 'user' }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
  });
}

/** Returns the verified payload, or null when the token is missing, forged or expired. */
export function verifyToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}
