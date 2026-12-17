import { describe, expect, it } from 'vitest';
import { api, bearer, createOwner, createProduct, orderCode, useDatabase } from './helpers.js';
import Product from '../models/productModel.js';

useDatabase();

const PINK = '#ECAFB7';
const BLACK = 'Black';
const customer = { customerName: 'Sara Ali', email: 'sara@test.local', phone: '01000000000', governorate: 'القاهرة', address: '12 Street' };
const order = async (items) => api().post('/api/v1/orders').send({ ...customer, items, emailCode: await orderCode(customer.email) });
const line = (product, color, quantity = 1) => ({ productId: String(product._id), size: 'S', color, quantity });

describe('stock per colour', () => {
  it('sets the total from the colours and shows each colour its count', async () => {
    const owner = await createOwner();
    const res = await api()
      .post('/api/v1/products')
      .set(bearer(owner.token))
      .send({ name: 'Abaya', price: 900, sizes: ['S'], colors: [PINK, BLACK], colorStock: { [PINK]: 2, [BLACK]: 5, Green: 9 }, stock: 1 });
    expect(res.status).toBe(201);
    expect(res.body.data.product.stock).toBe(7);
    expect(res.body.data.product.colorStock).toEqual({ [PINK]: 2, [BLACK]: 5 });

    const listed = (await api().get('/api/v1/products')).body.data.products[0];
    expect(listed.colorStock).toEqual({ [PINK]: 2, [BLACK]: 5 });
  });

  it('sells from the chosen colour only, and gives it back on cancel', async () => {
    const product = await createProduct({ sizes: ['S'], colors: [PINK, BLACK], colorStock: { [PINK]: 1, [BLACK]: 3 }, stock: 4 });
    expect((await order([line(product, PINK, 2)])).status).toBe(409);

    const placed = await order([line(product, PINK)]);
    expect(placed.status).toBe(201);
    expect((await order([line(product, PINK)])).body.message).toContain('in that colour');
    let saved = await Product.findById(product._id).lean();
    expect(saved.colorStock).toEqual({ [PINK]: 0, [BLACK]: 3 });
    expect(saved.stock).toBe(3);

    const owner = await createOwner();
    await api().post(`/api/v1/orders/${placed.body.data.orderId}/cancel`).set(bearer(owner.token));
    saved = await Product.findById(product._id).lean();
    expect(saved.colorStock).toEqual({ [PINK]: 1, [BLACK]: 3 });
    expect(saved.stock).toBe(4);
  });

  it('goes back to one stock figure when the owner clears it', async () => {
    const owner = await createOwner();
    const product = await createProduct({ colors: [PINK], colorStock: { [PINK]: 2 }, stock: 2 });
    const res = await api().put(`/api/v1/products/${product._id}`).set(bearer(owner.token)).send({ colorStock: null, stock: 6 });
    expect(res.body.data.product.colorStock).toBeUndefined();
    expect(res.body.data.product.stock).toBe(6);
  });
});

describe('size guide per product', () => {
  const chart = { rows: [{ size: 'S', bust: '84–88', length: '140' }, { size: 'M', bust: '88–92', length: '142' }], note: 'Measured flat.' };

  it('is saved with the product, shown to shoppers and removed with null', async () => {
    const owner = await createOwner();
    const created = await api().post('/api/v1/products').set(bearer(owner.token)).send({ name: 'Abaya', price: 900, sizes: ['S', 'M'], sizeChart: chart });
    expect(created.status).toBe(201);
    const id = created.body.data.product._id;
    expect((await api().get(`/api/v1/products/${id}`)).body.data.product.sizeChart).toEqual(chart);

    const cleared = await api().put(`/api/v1/products/${id}`).set(bearer(owner.token)).send({ sizeChart: null });
    expect(cleared.body.data.product.sizeChart).toBeUndefined();
  });

  it('rejects a guide with no sizes', async () => {
    const owner = await createOwner();
    const product = await createProduct();
    const res = await api().put(`/api/v1/products/${product._id}`).set(bearer(owner.token)).send({ sizeChart: { rows: [] } });
    expect(res.status).toBe(400);
  });

  it('keeps products without a guide free of an empty one', async () => {
    const product = await createProduct();
    expect((await api().get(`/api/v1/products/${product._id}`)).body.data.product.sizeChart).toBeUndefined();
  });
});

describe('category filter', () => {
  it('ignores letter case, like the shop page (DEF-009)', async () => {
    await createProduct({ name: 'Leopard Skirt', category: 'Skirts' });
    await createProduct({ name: 'Plain Top', category: 'Tops' });

    for (const category of ['Skirts', 'skirts', 'SKIRTS']) {
      const res = await api().get(`/api/v1/products?category=${category}`);
      expect(res.status).toBe(200);
      expect(res.body.data.products.map((p) => p.name)).toEqual(['Leopard Skirt']);
    }
    expect((await api().get('/api/v1/products?category=all')).body.data.products).toHaveLength(2);
  });
});
