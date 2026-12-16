import mongoose from 'mongoose';
import Order, { CANCELLED_STATUSES, STATUS_LABELS } from '../models/orderModel.js';
import Product from '../models/productModel.js';

const DAY = 24 * 60 * 60 * 1000;
const TIME_ZONE = 'Africa/Cairo';

/** Each range: how far back it reaches and how the chart groups it. */
export const RANGES = {
  '7d': { days: 7, bucket: 'day' },
  '30d': { days: 30, bucket: 'day' },
  '90d': { days: 90, bucket: 'week' },
  '12m': { days: 365, bucket: 'month' },
  all: { days: null, bucket: 'month' },
};

const cairoDate = (date) => new Date(date).toLocaleDateString('en-CA', { timeZone: TIME_ZONE }); // YYYY-MM-DD

function bucketKey(date, bucket) {
  const day = cairoDate(date);
  if (bucket === 'day') return day;
  if (bucket === 'month') return `${day.slice(0, 7)}-01`;
  // Weeks start on Saturday, as the Egyptian working week does.
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 1) % 7));
  return d.toISOString().slice(0, 10);
}

function nextBucket(key, bucket) {
  const d = new Date(`${key}T00:00:00Z`);
  if (bucket === 'day') d.setUTCDate(d.getUTCDate() + 1);
  else if (bucket === 'week') d.setUTCDate(d.getUTCDate() + 7);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

const round = (value) => Math.round(value * 100) / 100;
const orderDate = (order) => order.createdAt ?? order.date;

/** Totals for a set of orders. Profit = product sales − cost of those pieces; shipping fees go to the courier. */
function summarise(orders, costOf) {
  const open = orders.filter((order) => !CANCELLED_STATUSES.includes(order.status));
  let revenue = 0;
  let productSales = 0;
  let shipping = 0;
  let itemsSold = 0;
  let costedSales = 0;
  let cost = 0;

  for (const order of open) {
    revenue += Number(order.totalAmount) || 0;
    shipping += Number(order.shippingFee) || 0;
    for (const item of order.items) {
      const lineSales = item.price * item.quantity;
      productSales += lineSales;
      itemsSold += item.quantity;
      const unitCost = costOf(item);
      if (unitCost !== undefined) {
        costedSales += lineSales;
        cost += unitCost * item.quantity;
      }
    }
  }

  const profit = costedSales - cost;
  return {
    orders: open.length,
    cancelled: orders.length - open.length,
    revenue: round(revenue),
    productSales: round(productSales),
    shipping: round(shipping),
    itemsSold,
    cost: round(cost),
    profit: round(profit),
    /** Profit as a share of the sales whose cost is known. */
    margin: costedSales ? round((profit / costedSales) * 100) : 0,
    averageOrder: open.length ? round(revenue / open.length) : 0,
    /** Share of product sales whose cost is known; profit only covers this part. */
    costCoverage: productSales ? round((costedSales / productSales) * 100) : 100,
  };
}

export async function buildAnalytics(rangeKey = '30d', now = new Date()) {
  const range = RANGES[rangeKey];
  const from = range.days ? new Date(now.getTime() - range.days * DAY) : null;
  const previousFrom = range.days ? new Date(now.getTime() - 2 * range.days * DAY) : null;

  const [orders, products] = await Promise.all([
    Order.find(previousFrom ? { createdAt: mongoose.trusted({ $gte: previousFrom }) } : {})
      .select('+items.unitCost')
      .sort({ createdAt: 1 })
      .lean(),
    Product.find().select('name price stock soldCount +costPrice').lean(),
  ]);

  const productById = new Map(products.map((product) => [String(product._id), product]));
  // Orders placed before costs were recorded fall back to the product's current cost.
  const costOf = (item) => {
    if (typeof item.unitCost === 'number') return item.unitCost;
    const cost = productById.get(String(item.productId))?.costPrice;
    return typeof cost === 'number' ? cost : undefined;
  };

  const inRange = from ? orders.filter((order) => new Date(orderDate(order)) >= from) : orders;
  const previous = from ? orders.filter((order) => new Date(orderDate(order)) < from) : [];
  const open = inRange.filter((order) => !CANCELLED_STATUSES.includes(order.status));

  // Time series with empty buckets filled in, so the chart shows quiet days as zero.
  const series = new Map();
  const firstDate = from ?? (open[0] ? new Date(orderDate(open[0])) : now);
  for (let key = bucketKey(firstDate, range.bucket); key <= bucketKey(now, range.bucket); key = nextBucket(key, range.bucket)) {
    series.set(key, { date: key, orders: 0, revenue: 0, profit: 0 });
    if (series.size > 400) break;
  }
  for (const order of open) {
    const point = series.get(bucketKey(orderDate(order), range.bucket));
    if (!point) continue;
    const totals = summarise([order], costOf);
    point.orders += 1;
    point.revenue = round(point.revenue + totals.revenue);
    point.profit = round(point.profit + totals.profit);
  }

  const byProduct = new Map();
  const byGovernorate = new Map();
  for (const order of open) {
    const gov = order.governorate || 'Unknown';
    const g = byGovernorate.get(gov) ?? { governorate: gov, orders: 0, revenue: 0 };
    g.orders += 1;
    g.revenue = round(g.revenue + (Number(order.totalAmount) || 0));
    byGovernorate.set(gov, g);

    for (const item of order.items) {
      const key = String(item.productId ?? item.productName);
      const row = byProduct.get(key) ?? { productId: item.productId ? String(item.productId) : null, name: item.productName, quantity: 0, revenue: 0, profit: 0, costKnown: true };
      const unitCost = costOf(item);
      row.quantity += item.quantity;
      row.revenue = round(row.revenue + item.price * item.quantity);
      if (unitCost === undefined) row.costKnown = false;
      else row.profit = round(row.profit + (item.price - unitCost) * item.quantity);
      byProduct.set(key, row);
    }
  }

  const byStatus = new Map();
  for (const order of inRange) {
    const label = STATUS_LABELS[order.status] ?? order.status;
    byStatus.set(label, (byStatus.get(label) ?? 0) + 1);
  }

  return {
    range: rangeKey,
    bucket: range.bucket,
    from: from?.toISOString() ?? null,
    to: now.toISOString(),
    totals: summarise(inRange, costOf),
    previous: range.days ? summarise(previous, costOf) : null,
    series: [...series.values()],
    topProducts: [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    byStatus: [...byStatus].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
    byGovernorate: [...byGovernorate.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6),
    missingCost: products.filter((product) => typeof product.costPrice !== 'number').map(({ _id, name }) => ({ _id, name })),
  };
}
