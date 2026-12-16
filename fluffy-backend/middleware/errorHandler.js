import { AppError } from '../utils/AppError.js';

export function notFound(req, res) {
  res.status(404).json({ status: 'error', message: 'Route not found.' });
}

// Express recognises error handlers by their four parameters, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ status: 'error', message: err.message, ...(err.code ? { code: err.code } : {}) });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ status: 'error', message: 'The request is too large.' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ status: 'error', message: 'Invalid JSON body.' });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ status: 'error', message: 'Invalid identifier.' });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return res.status(409).json({ status: 'error', message: `That ${field} is already in use.` });
  }
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((e) => e.message).join(' ');
    return res.status(400).json({ status: 'error', message });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({ status: 'error', message: 'Something went wrong. Please try again later.' });
}
