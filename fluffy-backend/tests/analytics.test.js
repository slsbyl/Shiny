import { describe, expect, it } from 'vitest';
import Order, { ORDER_STATUSES } from '../models/orderModel.js';
import Product from '../models/productModel.js';
import { buildAnalytics } from '../services/analyticsService.js';
import { api, bearer, createOwner, createProduct, createUser, orderCode, useDatabase } from './helpers.js';

useDatabase();

const customer = { customerName: 'Sara Ali', email: 'sara@test.local', phone: '+20 111 222 3333', address: '12 Nile Street', governorate: 'القاهرة' };
const DAY = 86_400_000;

function order(product, { quantity = 1, daysAgo = 1, status = ORDER_STATUSES.delivered, unitCost, shippingFee = 60 } = {}) {
  const subtotal = product.price * quantity;
  const createdAt = new Date(Date.now() - daysAgo * DAY);
  return Order.create({
    ...customer,
    items: [{ productId: product._id, productName: product.name, quantity, price: product.price, unitCost }],
    subtotal,
    shippingFee,
    totalAmount: subtotal + shippingFee,
    status,
    createdAt,
    updatedAt: createdAt,
  });
}

describe('product cost price', () => {
  it('is never sent to shoppers, only to staff', async () => {
    const product = await createProduct({ price: 500, costPrice: 200 });
    const { token } = await createOwner();

    const publicList = await api().get('/api/v1/products');
    expect(publicList.body.data.products[0].costPrice).toBeUndefined();
    expect((await api().get(`/api/v1/products/${product._id}`)).body.data.product.costPrice).toBeUndefined();

    const staffList = await api().get('/api/v1/products/manage').set(bearer(token));
    expect(staffList.body.data.products[0].costPrice).toBe(200);
    const customer = await createUser();
    expect((await api().get('/api/v1/products/manage').set(bearer(customer.token))).status).toBe(403);
  });

  it('can be set, changed and cleared by staff', async () => {
    const { token } = await createOwner();
    const created = await api().post('/api/v1/products').set(bearer(token)).send({ name: 'Tunic', price: 600, costPrice: 250 });
    const id = created.body.data.product._id;
    expect((await api().put(`/api/v1/products/${id}`).set(bearer(token)).send({ costPrice: 270 })).body.data.product.costPrice).toBe(270);
    expect((await api().put(`/api/v1/products/${id}`).set(bearer(token)).send({ costPrice: -1 })).status).toBe(400);
    expect((await api().put(`/api/v1/products/${id}`).set(bearer(token)).send({ costPrice: null })).body.data.product.costPrice).toBeUndefined();
  });

  it('is copied onto each order line but hidden from the customer', async () => {
    const product = await createProduct({ price: 500, costPrice: 200 });
    const buyer = await createUser();
    await api()
      .post('/api/v1/orders')
      .set(bearer(buyer.token))
      .send({ ...customer, items: [{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }], emailCode: await orderCode(customer.email) });

    const stored = await Order.findOne().select('+items.unitCost').lean();
    expect(stored.items[0].unitCost).toBe(200);
    const mine = await api().get('/api/v1/orders/mine').set(bearer(buyer.token));
    expect(mine.body.data.orders[0].items[0].unitCost).toBeUndefined();
  });
});

describe('analytics', () => {
  it('reports sales, cost and profit; cancelled orders and shipping fees are not profit', async () => {
    const dress = await createProduct({ price: 500, costPrice: 200 });
    await order(dress, { quantity: 2, unitCost: 200 }); // sales 1000, cost 400
    await order(dress, { quantity: 1, unitCost: 250 }); // cost recorded at the time wins over today's 200
    await order(dress, { status: ORDER_STATUSES.cancelled, unitCost: 200 });

    const { totals, topProducts } = await buildAnalytics('30d');
    expect(totals).toMatchObject({ orders: 2, cancelled: 1, productSales: 1500, shipping: 120, revenue: 1620, cost: 650, profit: 850, itemsSold: 3 });
    expect(totals.margin).toBeCloseTo(56.67, 1);
    expect(totals.averageOrder).toBe(810);
    expect(topProducts[0]).toMatchObject({ name: dress.name, quantity: 3, revenue: 1500, profit: 850, costKnown: true });
  });

  it('uses the current cost for older orders and flags products with no cost', async () => {
    const known = await createProduct({ name: 'Known', price: 500, costPrice: 300 });
    const unknown = await createProduct({ name: 'Unknown', price: 400 });
    await order(known); // no unitCost stored: falls back to 300
    await order(unknown);

    const { totals, missingCost } = await buildAnalytics('30d');
    expect(totals.profit).toBe(200);
    expect(totals.costCoverage).toBeCloseTo(55.56, 1);
    expect(missingCost.map((p) => p.name)).toEqual(['Unknown']);
  });

  it('only counts orders inside the range, and compares with the period before', async () => {
    const dress = await createProduct({ price: 500, costPrice: 200 });
    await order(dress, { daysAgo: 3 });
    await order(dress, { daysAgo: 10 });
    await order(dress, { daysAgo: 40 });

    const week = await buildAnalytics('7d');
    expect(week.totals.orders).toBe(1);
    expect(week.previous.orders).toBe(1);
    expect(week.series).toHaveLength(8);
    expect(week.series.reduce((sum, point) => sum + point.orders, 0)).toBe(1);

    expect((await buildAnalytics('30d')).totals.orders).toBe(2);
    expect((await buildAnalytics('all')).totals.orders).toBe(3);
  });

  it('is staff only and validates the range', async () => {
    const { token } = await createOwner();
    const res = await api().get('/api/v1/analytics?range=90d').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data.analytics.bucket).toBe('week');
    expect((await api().get('/api/v1/analytics?range=2y').set(bearer(token))).status).toBe(400);
    expect((await api().get('/api/v1/analytics').set(bearer((await createUser()).token))).status).toBe(403);
  });
});
