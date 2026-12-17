import { describe, expect, it } from 'vitest';
import Product from '../models/productModel.js';
import { ORDER_STATUSES } from '../models/orderModel.js';
import Settings from '../models/settingsModel.js';
import { renderOrderConfirmation } from '../services/emailService.js';
import { api, bearer, createOwner, createProduct, orderCode, useDatabase } from './helpers.js';

useDatabase();

const customer = {
  customerName: 'Sara Ahmed',
  email: 'sara@test.local',
  phone: '+20 111 222 3333',
  address: '12 Nile Street',
  governorate: 'القاهرة',
};
const order = async (items, extra = {}) =>
  api()
    .post('/api/v1/orders')
    .send({ ...customer, items, ...extra, emailCode: extra.emailCode ?? (await orderCode(customer.email)) });

describe('placing an order', () => {
  it('charges catalogue prices, ignoring prices sent by the browser', async () => {
    const product = await createProduct({ price: 500 });
    await Settings.create({ type: 'shipping', rates: { القاهرة: 60 } });

    const res = await order([{ productId: String(product._id), size: 'M', color: '#ECAFB7', quantity: 1, price: 1 }], {
      totalAmount: 1,
      shippingFee: 0,
    });

    expect(res.status).toBe(201);
    expect(res.body.data.order.items[0].price).toBe(500);
    expect(res.body.data.order.shippingFee).toBe(60);
    expect(res.body.data.order.totalAmount).toBe(560);
  });

  it('never sends the cost price to the customer (DEF-001)', async () => {
    const product = await createProduct({ price: 500, costPrice: 200 });

    const res = await order([{ productId: String(product._id), size: 'M', color: '#ECAFB7', quantity: 1 }]);

    expect(res.status).toBe(201);
    expect(res.body.data.order.items[0].price).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('unitCost');
  });

  it('ships for free once the subtotal reaches 2000 EGP, and charges the fee just below it', async () => {
    const product = await createProduct({ price: 500 });
    const below = await createProduct({ price: 1999 });
    await Settings.create({ type: 'shipping', rates: { القاهرة: 60 } });
    const res = await order([{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 4 }]);
    expect(res.body.data.order.shippingFee).toBe(0);
    expect(res.body.data.order.totalAmount).toBe(2000);

    const paid = await order([{ productId: String(below._id), size: 'S', color: '#ECAFB7', quantity: 1 }]);
    expect(paid.body.data.order.shippingFee).toBe(60);
    expect(paid.body.data.order.totalAmount).toBe(2059);
  });

  it('reserves stock and refuses to oversell', async () => {
    const product = await createProduct({ stock: 2 });
    const line = { productId: String(product._id), size: 'S', color: '#ECAFB7' };

    expect((await order([{ ...line, quantity: 3 }])).status).toBe(409);
    expect((await Product.findById(product._id)).stock).toBe(2);

    expect((await order([{ ...line, quantity: 2 }])).status).toBe(201);
    const after = await Product.findById(product._id);
    expect(after.stock).toBe(0);
    expect(after.soldCount).toBe(2);
  });

  it('never sells the same last piece twice under concurrent checkouts', async () => {
    const product = await createProduct({ stock: 1 });
    const line = [{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }];
    // One code for all five (asking for five at once would replace each other's codes).
    const emailCode = await orderCode(customer.email);
    const results = await Promise.all(Array.from({ length: 5 }, () => order(line, { emailCode })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect((await Product.findById(product._id)).stock).toBe(0);
  });

  it('rolls back earlier items when a later item is out of stock', async () => {
    const plenty = await createProduct({ name: 'Plenty', stock: 10 });
    const scarce = await createProduct({ name: 'Scarce', stock: 0 });
    const res = await order([
      { productId: String(plenty._id), size: 'S', color: '#ECAFB7', quantity: 1 },
      { productId: String(scarce._id), size: 'S', color: '#ECAFB7', quantity: 1 },
    ]);
    expect(res.status).toBe(409);
    expect((await Product.findById(plenty._id)).stock).toBe(10);
  });

  it('requires a valid size and colour', async () => {
    const product = await createProduct();
    expect((await order([{ productId: String(product._id), size: 'XXL', color: '#ECAFB7', quantity: 1 }])).status).toBe(400);
  });

  it('validates the customer details', async () => {
    const product = await createProduct();
    const res = await api()
      .post('/api/v1/orders')
      .send({ ...customer, governorate: 'Atlantis', items: [{ productId: String(product._id), quantity: 1 }] });
    expect(res.status).toBe(400);
  });
});

describe('cancelling an order', () => {
  async function placed() {
    const product = await createProduct({ stock: 3 });
    const res = await order([{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 2 }]);
    return { product, id: res.body.data.orderId, cancelToken: res.body.data.cancelToken };
  }

  it('lets the customer cancel with their one-time token and returns the stock once', async () => {
    const { product, id, cancelToken } = await placed();
    expect((await api().post(`/api/v1/orders/${id}/cancel`).send({ cancelToken })).status).toBe(200);
    expect((await Product.findById(product._id)).stock).toBe(3);

    expect((await api().post(`/api/v1/orders/${id}/cancel`).send({ cancelToken })).status).toBe(403);
    expect((await Product.findById(product._id)).stock).toBe(3);
  });

  it('refuses cancellation without the token (no more free stock inflation)', async () => {
    const { product, id } = await placed();
    expect((await api().post(`/api/v1/orders/${id}/cancel`).send({})).status).toBe(403);
    expect((await api().post(`/api/v1/orders/${id}/cancel`).send({ cancelToken: 'a'.repeat(48) })).status).toBe(403);
    expect((await Product.findById(product._id)).stock).toBe(1);
  });

  it('tells the customer the real reason when it is too late to cancel (DEF-010)', async () => {
    const owner = await createOwner();
    const cases = [
      [ORDER_STATUSES.processing, 'This order is already being prepared.'],
      [ORDER_STATUSES.shipped, 'This order is already on its way.'],
      [ORDER_STATUSES.delivered, 'This order has already been delivered.'],
    ];
    for (const [status, message] of cases) {
      const { id, cancelToken } = await placed();
      await api().patch(`/api/v1/orders/${id}/status`).set(bearer(owner.token)).send({ status });
      const res = await api().post(`/api/v1/orders/${id}/cancel`).send({ cancelToken });
      expect(res.status).toBe(409);
      expect(res.body.message).toBe(message);
    }
  });

  it('puts the pieces of a deleted, unshipped order back on sale (DEF-012)', async () => {
    const { token } = await createOwner();
    const pending = await placed();
    expect((await api().delete(`/api/v1/orders/${pending.id}`).set(bearer(token))).status).toBe(204);
    expect((await Product.findById(pending.product._id)).stock).toBe(3);

    // A delivered order's pieces have left the shop: deleting the record must not add them back.
    const delivered = await placed();
    await api().patch(`/api/v1/orders/${delivered.id}/status`).set(bearer(token)).send({ status: ORDER_STATUSES.delivered });
    expect((await api().delete(`/api/v1/orders/${delivered.id}`).set(bearer(token))).status).toBe(204);
    expect((await Product.findById(delivered.product._id)).stock).toBe(1);
    expect((await api().delete(`/api/v1/orders/${delivered.id}`).set(bearer(token))).status).toBe(404);
  });

  it('removed the old open restore-stock endpoint', async () => {
    const res = await api().post('/api/v1/orders/restore-stock').send({ items: [], orderId: 'x' });
    expect(res.status).toBe(404);
  });

  it('lets staff cancel and update statuses', async () => {
    const { product, id } = await placed();
    const { token } = await createOwner();
    expect((await api().patch(`/api/v1/orders/${id}/status`).set(bearer(token)).send({ status: 'تم الشحن' })).status).toBe(200);
    expect((await api().patch(`/api/v1/orders/${id}/status`).set(bearer(token)).send({ status: 'ملغي' })).status).toBe(200);
    expect((await Product.findById(product._id)).stock).toBe(3);
    expect((await api().patch(`/api/v1/orders/${id}/status`).set(bearer(token)).send({ status: 'تم الشحن' })).status).toBe(409);
  });
});

describe('order emails', () => {
  it('escapes customer-supplied text', () => {
    const { html } = renderOrderConfirmation({
      _id: 'abcdef123456',
      customerName: '<img src=x onerror=alert(1)>',
      items: [{ productName: '<script>x</script>', color: 'red" onmouseover="x', size: 'M', quantity: 1, price: 100 }],
      subtotal: 100,
      shippingFee: 0,
      totalAmount: 100,
    });
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('" onmouseover="');
  });
});
