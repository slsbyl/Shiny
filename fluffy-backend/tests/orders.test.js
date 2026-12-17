import { describe, expect, it } from 'vitest';
import Product from '../models/productModel.js';
import { ORDER_STATUSES } from '../models/orderModel.js';
import Settings from '../models/settingsModel.js';
import { devOutbox, orderItemImageUrl, renderOrderCancelled, renderOrderConfirmation } from '../services/emailService.js';
import { api, bearer, createOwner, createProduct, createUser, useDatabase } from './helpers.js';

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
    .send({ ...customer, items, ...extra });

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
    const results = await Promise.all(Array.from({ length: 5 }, () => order(line)));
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

describe('checking the delivery details (EP and BVA)', () => {
  const withDetails = async (change = {}, address = {}) => {
    const product = await createProduct();
    return order([{ productId: String(product._id), size: 'M', color: '#ECAFB7', quantity: 1 }], {
      ...change,
      addressDetails: { area: 'Nasr City', street: 'Makram Ebeid', building: '12', ...address },
    });
  };

  it.each(['01012345678', '01512345678', '+201112223333', '0020 122 333 4444', '٠١٠١٢٣٤٥٦٧٨'])('accepts the mobile %s and stores it as 01XXXXXXXXX', async (phone) => {
    const res = await withDetails({ phone });
    expect(res.status).toBe(201);
    expect(res.body.data.order.phone).toMatch(/^01[0125]\d{8}$/);
  });

  it.each([
    ['0101234567', '10 digits'],
    ['010123456789', '12 digits'],
    ['01312345678', 'no such network'],
    ['0223456789', 'landline'],
    ['01abc345678', 'letters'],
  ])('refuses the mobile %s (%s)', async (phone) => {
    const res = await withDetails({ phone });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('phone');
  });

  it.each(['Sara', 'Sara 2', 'S A'])('refuses the name "%s"', async (customerName) => {
    const res = await withDetails({ customerName });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('customerName');
  });

  it.each(['1', '12A', '99999'])('accepts building %s', async (building) => expect((await withDetails({}, { building })).status).toBe(201));
  it.each(['0', '012', '100000', 'abc'])('refuses building %s', async (building) => {
    const res = await withDetails({}, { building });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('building');
  });

  it.each(['0', '99', 'أرضي'])('accepts floor %s', async (floor) => expect((await withDetails({}, { floor })).status).toBe(201));
  it.each(['100', '-1', 'top'])('refuses floor %s', async (floor) => expect((await withDetails({}, { floor })).status).toBe(400));
  it.each(['0', '10000'])('refuses apartment %s', async (apartment) => expect((await withDetails({}, { apartment })).status).toBe(400));
  it('refuses a street made of symbols only', async () => expect((await withDetails({}, { street: '---' })).status).toBe(400));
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
  const lastEmail = (to, subject) => [...devOutbox].reverse().find((m) => m.to === to && m.subject.includes(subject));

  it('sends a confirmation with every piece, its photo and name once the order is placed', async () => {
    const product = await createProduct({ name: 'Linen Abaya', image: 'https://res.cloudinary.com/demo/image/upload/v1/abaya.jpg' });
    const res = await order([{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }]);
    expect(res.status).toBe(201);
    const mail = lastEmail(customer.email, 'تم تأكيد طلبك');
    expect(mail).toBeDefined();
    expect(mail.html).toContain('Linen Abaya');
    expect(mail.html).toContain('abaya.jpg');
    expect(mail.html).toContain('كاش عند الاستلام');
    expect(mail.html).toContain('خلال 60 دقيقة');
  });

  it('emails the customer when they cancel, with the cancelled pieces', async () => {
    const product = await createProduct({ name: 'Pleated Skirt', stock: 3 });
    const res = await order([{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }]);
    const { orderId, cancelToken } = res.body.data;
    expect((await api().post(`/api/v1/orders/${orderId}/cancel`).send({ cancelToken })).status).toBe(200);
    const mail = lastEmail(customer.email, 'تم إلغاء طلبك');
    expect(mail).toBeDefined();
    expect(mail.html).toContain('Pleated Skirt');
    expect(mail.html).toContain('طلبك اتلغى زي ما طلبتي');
    expect(mail.html).toContain(`/api/v1/products/${product._id}/image`);
  });

  it('says the shop cancelled it when staff cancel the order', async () => {
    const product = await createProduct({ name: 'Wrap Top', stock: 3 });
    const res = await order([{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }]);
    const { token } = await createOwner();
    expect((await api().patch(`/api/v1/orders/${res.body.data.orderId}/status`).set(bearer(token)).send({ status: 'ملغي' })).status).toBe(200);
    const mail = lastEmail(customer.email, 'تم إلغاء طلبك');
    expect(mail.html).toContain('فريق Shiny لغى طلبك');
    expect(mail.html).toContain('Wrap Top');
  });

  it('invites a guest to create an account instead of tracking the order', async () => {
    const product = await createProduct();
    await order([{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }]);
    const mail = lastEmail(customer.email, 'تم تأكيد طلبك');
    expect(mail.html).toContain('/signup');
    expect(mail.html).toContain('اعملي حساب');
    expect(mail.html).not.toContain('تابعي طلبك');
    expect(mail.html).not.toContain('/account');
  });

  it('sends a customer with an account back to the shop', async () => {
    const product = await createProduct();
    const { token } = await createUser({ email: customer.email, emailVerified: true });
    const res = await api()
      .post('/api/v1/orders')
      .set(bearer(token))
      .send({ ...customer, items: [{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }] });
    expect(res.status).toBe(201);
    const mail = lastEmail(customer.email, 'تم تأكيد طلبك');
    expect(mail.html).toContain('كمّلي تسوقك');
    expect(mail.html).not.toContain('/signup');
    expect(mail.html).not.toContain('تابعي طلبك');
  });

  it('uses no pink backgrounds', () => {
    const { html } = renderOrderCancelled({
      _id: 'abcdef123456', customerName: 'Sara', status: 'ملغي',
      items: [{ productName: 'Dress', image: '/og-image.jpg', size: 'M', quantity: 1, price: 100 }],
      subtotal: 100, shippingFee: 0, totalAmount: 100,
    });
    for (const pink of ['#ECAFB7', '#F8E1E4', '#F1D9DC', '#D4567A']) expect(html.toUpperCase()).not.toContain(pink);
  });

  it('gives every order line a photo address email apps can load', () => {
    expect(orderItemImageUrl({ image: '/og-image.jpg' })).toMatch(/^https?:\/\/.+\/og-image\.jpg$/);
    expect(orderItemImageUrl({ productId: 'abc123' })).toMatch(/\/api\/v1\/products\/abc123\/image$/);
    expect(orderItemImageUrl({})).toBe('');
  });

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
