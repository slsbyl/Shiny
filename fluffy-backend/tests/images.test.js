import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// Photos go to Cloudinary only when CLOUDINARY_URL is set: set it before the app loads, and fake
// Cloudinary's API so nothing leaves the machine.
vi.stubEnv('CLOUDINARY_URL', 'cloudinary://123456:test-secret@shiny-test');
const calls = [];
vi.stubGlobal(
  'fetch',
  vi.fn(async (url, { body }) => {
    const params = Object.fromEntries(body);
    calls.push({ action: String(url).split('/').pop(), params });
    const publicId = `${params.folder}/${params.public_id}`;
    return new Response(JSON.stringify({ secure_url: `https://res.cloudinary.com/shiny-test/image/upload/v1/${publicId}.jpg` }), { status: 200 });
  }),
);

const { api, bearer, createOwner, createProduct, createUser, useDatabase } = await import('./helpers.js');
const { default: Product } = await import('../models/productModel.js');

useDatabase();

const PHOTO_A = 'data:image/png;base64,iVBORw0KGgoAAAA=';
const PHOTO_B = 'data:image/png;base64,iVBORw0KGgoBBBB=';
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

let owner;
beforeAll(async () => {
  owner = await createOwner();
});
afterEach(() => {
  calls.length = 0;
});

const create = (body) => api().post('/api/v1/products').set(bearer(owner.token)).send({ name: 'Dress', price: 500, ...body });

describe('product photos on Cloudinary', () => {
  it('uploads new photos (signed, size-capped) and stores only their URLs', async () => {
    owner = await createOwner();
    const res = await create({ image: PHOTO_A, images: [PHOTO_A, PHOTO_B] });
    expect(res.status).toBe(201);
    const { image, images } = res.body.data.product;
    expect(image).toMatch(/^https:\/\/res\.cloudinary\.com\/shiny-test\/image\/upload\/v1\/shiny\/products\/[a-f0-9]{32}\.jpg$/);
    expect(images[0]).toBe(image); // the same photo is stored once
    expect(images[1]).not.toBe(image);
    const upload = calls.find((call) => call.action === 'upload').params;
    expect(upload).toMatchObject({ folder: 'shiny/products', overwrite: 'false', transformation: 'c_limit,w_2000,h_2000', api_key: '123456' });
    expect(upload.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(JSON.stringify(await Product.findById(res.body.data.product._id).lean())).not.toContain('base64');
  });

  it('deletes photos no product uses any more, and keeps shared ones', async () => {
    owner = await createOwner();
    const first = (await create({ image: PHOTO_A })).body.data.product;
    const second = (await create({ image: PHOTO_A, images: [PHOTO_B] })).body.data.product;
    calls.length = 0;

    expect((await api().delete(`/api/v1/products/${first._id}`).set(bearer(owner.token))).status).toBe(204);
    await settle();
    expect(calls.filter((call) => call.action === 'destroy')).toHaveLength(0); // still on the second product

    await api().put(`/api/v1/products/${second._id}`).set(bearer(owner.token)).send({ images: [] });
    await settle();
    expect(calls.filter((call) => call.action === 'destroy').map((call) => call.params.public_id)).toEqual([
      second.images[0].replace(/^.*upload\/v1\//, '').replace(/\.jpg$/, ''),
    ]);
  });

  it('sends emails and link previews a resized JPEG', async () => {
    const product = await createProduct({ image: 'https://res.cloudinary.com/shiny-test/image/upload/v1/shiny/products/abc.png' });
    const res = await api().get(`/api/v1/products/${product._id}/image`);
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('https://res.cloudinary.com/shiny-test/image/upload/c_limit,w_1200,f_jpg,q_auto/v1/shiny/products/abc.png');
  });
});

describe('catalogue answers', () => {
  it('are compressed and cacheable, and show each product its star rating', async () => {
    const product = await createProduct({ description: 'Soft satin. '.repeat(150) });
    const customer = await createUser();
    await api().post(`/api/v1/products/${product._id}/reviews`).set(bearer(customer.token)).send({ rating: 4, text: 'Lovely fabric and fit.' });

    const res = await api().get('/api/v1/products').set('Accept-Encoding', 'gzip');
    expect(res.headers['content-encoding']).toBe('gzip');
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.body.data.products[0]).toMatchObject({ rating: 4, reviews: 1 });
    expect(res.body.data.products[0].__v).toBeUndefined();

    const again = await api().get('/api/v1/products').set('If-None-Match', res.headers.etag);
    expect(again.status).toBe(304);
  });
});
