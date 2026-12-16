import { config } from '../config/env.js';
import { asyncHandler } from '../utils/AppError.js';
import { getShippingRates as loadRates, saveShippingRates } from '../services/shippingService.js';

export const getShippingRates = asyncHandler(async (req, res) => {
  const rates = await loadRates();
  res.json({ status: 'success', data: { rates, freeShippingThreshold: config.freeShippingThreshold } });
});

export const updateShippingRates = asyncHandler(async (req, res) => {
  const rates = await saveShippingRates(req.validated.body.rates);
  res.json({ status: 'success', data: { rates, freeShippingThreshold: config.freeShippingThreshold } });
});
