import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

function formatIssues(issues) {
  return issues
    .slice(0, 5)
    .map((issue) => (issue.path.length ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
    .join('; ');
}

/** Validates `req[source]` against a zod schema and stores the parsed result on `req.validated[source]`. */
export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) return next(new AppError(400, formatIssues(result.error.issues)));
  req.validated = { ...req.validated, [source]: result.data };
  return next();
};

/** Rejects requests whose `:id` route param is not a valid MongoDB ObjectId. */
export function validateObjectId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError(400, 'Invalid identifier.'));
  return next();
}
