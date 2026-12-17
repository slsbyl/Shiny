import { describe, expect, it } from 'vitest';
import { api, bearer, createOwner, createProduct, createUser, orderCode, useDatabase } from './helpers.js';

useDatabase();

const TEXT = 'Soft satin and a lovely fit.';
const post = (productId, token, body = { rating: 5, text: TEXT }) =>
  api().post(`/api/v1/products/${productId}/reviews`).set(bearer(token)).send(body);

describe('product reviews', () => {
  it('lists reviews with their average and count, newest first', async () => {
    const product = await createProduct();
    const a = await createUser({ name: 'Mona' });
    const b = await createUser({ name: 'Laila' });
    await post(product._id, a.token, { rating: 4, text: TEXT });
    await post(product._id, b.token, { rating: 5, text: 'Exactly like the photos.' });

    const res = await api().get(`/api/v1/products/${product._id}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body.data.summary).toEqual({ count: 2, average: 4.5 });
    expect(res.body.data.reviews.map((r) => r.name)).toEqual(['Laila', 'Mona']);
  });

  it('takes the author name from the account, not the request', async () => {
    const product = await createProduct();
    const { token } = await createUser({ name: 'Real Name' });
    const res = await post(product._id, token, { rating: 5, text: TEXT, name: 'Someone Else' });
    expect(res.status).toBe(201);
    expect(res.body.data.review.name).toBe('Real Name');
  });

  it('requires a signed-in account', async () => {
    const product = await createProduct();
    expect((await api().post(`/api/v1/products/${product._id}/reviews`).send({ rating: 5, text: TEXT })).status).toBe(401);
  });

  it.each([
    [{ rating: 0, text: TEXT }, 400],
    [{ rating: 6, text: TEXT }, 400],
    [{ rating: 4.5, text: TEXT }, 400],
    [{ rating: 3, text: 'x'.repeat(9) }, 400],
    [{ rating: 3, text: 'x'.repeat(10) }, 201],
    [{ rating: 1, text: 'x'.repeat(600) }, 201],
    [{ rating: 1, text: 'x'.repeat(601) }, 400],
  ])('validates rating and text length: %j -> %i', async (body, status) => {
    const product = await createProduct();
    const { token } = await createUser();
    expect((await post(product._id, token, body)).status).toBe(status);
  });

  it('allows one review per customer per product', async () => {
    const product = await createProduct();
    const { token } = await createUser();
    expect((await post(product._id, token)).status).toBe(201);
    expect((await post(product._id, token)).status).toBe(409);
  });

  it('returns 404 for a product that does not exist', async () => {
    const { token } = await createUser();
    const missing = '64b000000000000000000000';
    expect((await api().get(`/api/v1/products/${missing}/reviews`)).status).toBe(404);
    expect((await post(missing, token)).status).toBe(404);
  });

  it('marks reviews from customers who ordered the piece as verified', async () => {
    const product = await createProduct({ price: 300 });
    const { token } = await createUser();
    await api()
      .post('/api/v1/orders')
      .set(bearer(token))
      .send({
        customerName: 'Sara Ali', email: 'sara@test.local', phone: '+20 111 222 3333', address: '12 Nile Street', governorate: 'القاهرة',
        items: [{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }],
        emailCode: await orderCode('sara@test.local'),
      });
    const res = await post(product._id, token);
    expect(res.body.data.review.verifiedBuyer).toBe(true);
  });

  it('lets only the author edit, and the author or staff delete', async () => {
    const product = await createProduct();
    const author = await createUser();
    const other = await createUser();
    const owner = await createOwner();
    const id = (await post(product._id, author.token)).body.data.review._id;

    const edit = (token, body) => api().patch(`/api/v1/reviews/${id}`).set(bearer(token)).send(body);
    expect((await edit(other.token, { rating: 1 })).status).toBe(403);
    expect((await edit(owner.token, { rating: 1 })).status).toBe(403);
    expect((await edit(author.token, {})).status).toBe(400);
    const edited = await edit(author.token, { rating: 3 });
    expect(edited.status).toBe(200);
    expect(edited.body.data.review.rating).toBe(3);

    expect((await api().delete(`/api/v1/reviews/${id}`).set(bearer(other.token))).status).toBe(403);
    expect((await api().delete(`/api/v1/reviews/${id}`).set(bearer(owner.token))).status).toBe(204);
    expect((await api().delete(`/api/v1/reviews/${id}`).set(bearer(author.token))).status).toBe(404);
  });
});
