import { describe, expect, it } from 'vitest';
import { api, createProduct, useDatabase } from './helpers.js';

useDatabase();

const PHOTO = 'data:image/png;base64,iVBORw0KGgo=';

describe('product share page', () => {
  it('gives link-preview robots the name, price and photo, and sends people on to the product', async () => {
    const product = await createProduct({ name: 'Satin "Midi" <Dress>', price: 1050, compareAtPrice: 1290, image: PHOTO });
    const res = await api().get(`/share/product/${product._id}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('property="og:title" content="Satin &quot;Midi&quot; &lt;Dress&gt; – Shiny"');
    expect(res.text).toContain(`/api/v1/products/${product._id}/image`);
    expect(res.text).toContain('1,050 EGP (was 1,290 EGP)');
    expect(res.text).toContain(`url=http://localhost:8080/product/${product._id}`);
    expect(res.text).not.toContain('<Dress>');
  });

  it('answers 404 for unknown products and 400 for bad ids', async () => {
    expect((await api().get('/share/product/6b22b8657f7b3428d8a2fc05')).status).toBe(404);
    expect((await api().get('/share/product/nope')).status).toBe(400);
  });
});

describe('ads catalogue feed', () => {
  it('lists products with photos in the Meta format, with sale prices and stock', async () => {
    await createProduct({ name: 'Plain', price: 500, stock: 0, image: PHOTO });
    await createProduct({ name: 'On sale', price: 750, compareAtPrice: 950, image: PHOTO, description: 'Says "hi"' });
    await createProduct({ name: 'No photo', price: 100 });

    const res = await api().get('/api/v1/feeds/meta.csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    const lines = res.text.split('\n');
    expect(lines[0]).toBe('id,title,description,availability,condition,price,sale_price,link,image_link,brand,product_type');
    expect(lines).toHaveLength(3);
    expect(res.text).toContain('"On sale","Says ""hi""","in stock","new","950.00 EGP","750.00 EGP"');
    expect(res.text).toContain('"Plain","Plain","out of stock","new","500.00 EGP",""');
    expect(res.text).not.toContain('No photo');
  });
});
