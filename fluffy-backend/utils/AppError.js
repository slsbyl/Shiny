/** An error whose message is safe to show to the client. */
export class AppError extends Error {
  /** `code` is an optional machine-readable reason (for example EMAIL_NOT_VERIFIED) the website can act on. */
  constructor(statusCode, message, code) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

/** Forwards rejected promises to Express's error handler (Express 4 does not do this itself). */
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};
