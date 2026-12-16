import Settings from '../models/settingsModel.js';

const SHIPPING = 'shipping';

export async function getShippingRates() {
  const settings = await Settings.findOne({ type: SHIPPING }).lean();
  return settings?.rates || {};
}

export async function saveShippingRates(rates) {
  const settings = await Settings.findOneAndUpdate({ type: SHIPPING }, { rates }, { new: true, upsert: true });
  return settings.rates;
}
