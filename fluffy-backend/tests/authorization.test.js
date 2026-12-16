import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { config } from '../config/env.js';
import { api, bearer, createOwner, createProduct, createUser, useDatabase } from './helpers.js';

useDatabase();

const STAFF_ENDPOINTS = [
  ['get', '/api/v1/orders'],
  ['get', '/api/v1/analytics'],
  ['put', '/api/v1/shipping-rates'],
  ['post', '/api/v1/products'],
];

describe('staff-only endpoints', () => {
  it.each(STAFF_ENDPOINTS)('%s %s rejects anonymous visitors', async (method, url) => {
    expect((await api()[method](url).send({})).status).toBe(401);
  });

  it.each(STAFF_ENDPOINTS)('%s %s rejects customers', async (method, url) => {
    const { token } = await createUser();
    expect((await api()[method](url).set(bearer(token)).send({})).status).toBe(403);
  });

  it('no longer accepts sessions from the retired factory portal', async () => {
    const { user } = await createOwner();
    const factoryToken = jwt.sign({ id: String(user._id), kind: 'factory' }, config.jwtSecret, { algorithm: 'HS256', expiresIn: '1h' });
    expect((await api().get('/api/v1/orders').set(bearer(factoryToken))).status).toBe(401);
  });

  it.each(['/api/v1/workers', '/api/v1/factory-clients', '/api/v1/wholesale-orders'])('%s is gone', async (url) => {
    const { token } = await createOwner();
    expect((await api().get(url).set(bearer(token))).status).toBe(404);
  });

  it('lets the owner manage products', async () => {
    const { token } = await createOwner();
    const created = await api()
      .post('/api/v1/products')
      .set(bearer(token))
      .send({ name: 'Ribbed Top', price: 480, stock: 3, sizes: ['S'] });
    expect(created.status).toBe(201);

    const id = created.body.data.product._id;
    expect((await api().put(`/api/v1/products/${id}`).set(bearer(token)).send({ price: 450 })).body.data.product.price).toBe(450);
    expect((await api().delete(`/api/v1/products/${id}`).set(bearer(token))).status).toBe(204);
  });

  it('stops anyone else from changing or deleting products', async () => {
    const product = await createProduct();
    const { token } = await createUser();
    expect((await api().put(`/api/v1/products/${product._id}`).send({ price: 1 })).status).toBe(401);
    expect((await api().delete(`/api/v1/products/${product._id}`).set(bearer(token))).status).toBe(403);
  });

  it('rejects tokens signed with another secret', async () => {
    const jwt = await import('jsonwebtoken');
    const { user } = await createOwner();
    const forged = jwt.default.sign({ id: String(user._id), kind: 'user' }, 'a-very-long-and-secure-secret-for-dev');
    expect((await api().get('/api/v1/orders').set(bearer(forged))).status).toBe(401);
  });
});

describe('public endpoints', () => {
  it('lists products and shipping rates without logging in', async () => {
    await createProduct();
    expect((await api().get('/api/v1/products')).body.data.products).toHaveLength(1);
    const shipping = await api().get('/api/v1/shipping-rates');
    expect(shipping.status).toBe(200);
    expect(shipping.body.data.freeShippingThreshold).toBe(1000);
  });

  it('rejects malformed ids with 400 instead of crashing', async () => {
    expect((await api().get('/api/v1/products/not-an-id')).status).toBe(400);
  });
});
