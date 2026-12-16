import { buildAnalytics } from '../services/analyticsService.js';
import { asyncHandler } from '../utils/AppError.js';

export const getAnalytics = asyncHandler(async (req, res) => {
  const analytics = await buildAnalytics(req.validated.query.range);
  res.json({ status: 'success', data: { analytics } });
});
