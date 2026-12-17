import { describe, expect, it } from 'vitest';
import EmailCode from '../models/emailCodeModel.js';
import Order from '../models/orderModel.js';
import User from '../models/userModel.js';
import { announceNewProduct } from '../services/announcementService.js';
import { devOutbox, renderVerificationCode } from '../services/emailService.js';
import { api, bearer, createOwner, createProduct, createUser, lastCode, useDatabase } from './helpers.js';

useDatabase();

const PASSWORD = 'Password#123';
const signup = (email, extra = {}) => api().post('/api/v1/users/signup').send({ name: 'Mona', email, password: PASSWORD, ...extra });
const verify = (email, code) => api().post('/api/v1/users/verify-email').send({ email, code });
const login = (email) => api().post('/api/v1/users/login').send({ email, password: PASSWORD });

const details = { area: 'Zamalek', street: '26th of July St', building: '12', floor: '3', apartment: '5', landmark: 'next to the pharmacy' };
const checkout = (product, extra = {}) => ({
  customerName: 'Mona Hassan',
  email: 'mona@test.local',
  phone: '+20 111 222 3333',
  governorate: 'القاهرة',
  addressDetails: details,
  items: [{ productId: String(product._id), size: 'S', color: '#ECAFB7', quantity: 1 }],
  ...extra,
});

describe('sign-up code', () => {
  it('creates an unconfirmed account, emails a code and signs in only after the code', async () => {
    const res = await signup('mona@test.local');
    expect(res.status).toBe(201);
    expect(res.body.token).toBeUndefined();
    const code = lastCode('mona@test.local');
    expect(code).toMatch(/^\d{6}$/);
    expect(await EmailCode.findOne({ email: 'mona@test.local' }).then((r) => r.codeHash)).not.toContain(code);

    const blocked = await login('mona@test.local');
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('EMAIL_NOT_VERIFIED');

    const ok = await verify('mona@test.local', code);
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTypeOf('string');
    expect(ok.body.data.user.emailVerified).toBe(true);
    expect((await login('mona@test.local')).status).toBe(200);
    // A used code cannot be used again.
    expect((await verify('mona@test.local', code)).status).toBe(400);
  });

  it('voids the code after 5 wrong tries', async () => {
    await signup('mona@test.local');
    const code = lastCode('mona@test.local');
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 4; i >= 1; i -= 1) {
      const res = await verify('mona@test.local', wrong);
      expect(res.body.code).toBe('CODE_INVALID');
      expect(res.body.message).toContain(`${i} attempt`);
    }
    expect((await verify('mona@test.local', wrong)).body.code).toBe('CODE_EXPIRED');
    expect((await verify('mona@test.local', code)).body.code).toBe('CODE_EXPIRED');
  });

  it('makes people wait a minute between codes, and answers resend requests the same for unknown emails', async () => {
    await signup('mona@test.local');
    const again = await api().post('/api/v1/users/resend-code').send({ email: 'mona@test.local' });
    expect(again.status).toBe(429);
    expect(again.body.code).toBe('CODE_COOLDOWN');
    expect((await api().post('/api/v1/users/resend-code').send({ email: 'nobody@test.local' })).status).toBe(200);
  });

  it('keeps accounts made before codes existed working', async () => {
    const { user } = await createUser({ email: 'old@test.local' });
    expect(user.emailVerified).toBeUndefined();
    expect((await login('old@test.local')).status).toBe(200);
  });

  it('records the "new in" emails choice and lets the customer change it', async () => {
    await signup('mona@test.local', { marketingEmails: true });
    const session = await verify('mona@test.local', lastCode('mona@test.local'));
    expect(session.body.data.user.marketingEmails).toBe(true);
    const res = await api().patch('/api/v1/users/me/preferences').set(bearer(session.body.token)).send({ marketingEmails: false });
    expect(res.body.data.user.marketingEmails).toBe(false);
  });

  it('escapes names in the email', () => {
    const { html } = renderVerificationCode({ name: '<script>x</script>', code: '123456', purpose: 'signup', minutes: 10 });
    expect(html).not.toContain('<script>');
  });
});

describe('guest checkout', () => {
  it('places a guest order with just the email, no code, and emails the confirmation', async () => {
    const product = await createProduct({ stock: 1 });
    devOutbox.length = 0;
    const placed = await api().post('/api/v1/orders').send(checkout(product));
    expect(placed.status).toBe(201);
    expect(placed.body.data.order.user).toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(devOutbox.map((m) => m.subject)).toEqual([expect.stringContaining('تم تأكيد طلبك')]);
  });

  it('no longer has an order-code endpoint', async () => {
    expect((await api().post('/api/v1/orders/email-code').send({ email: 'mona@test.local' })).status).toBe(404);
  });

  it('gives the guest orders to the account created later with the same email, once it is confirmed', async () => {
    const product = await createProduct();
    await api().post('/api/v1/orders').send(checkout(product));
    await api().post('/api/v1/orders').send(checkout(product, { email: 'someone.else@test.local' }));

    await signup('mona@test.local');
    const session = await verify('mona@test.local', lastCode('mona@test.local'));
    const mine = await api().get('/api/v1/orders/mine').set(bearer(session.body.token));
    expect(mine.body.data.orders).toHaveLength(1);
    expect(mine.body.data.orders[0].email).toBe('mona@test.local');
  });

  it('shows orders placed while signed out in an existing account with the same email', async () => {
    const product = await createProduct();
    const { token } = await createUser({ email: 'mona@test.local', emailVerified: true });
    await api().post('/api/v1/orders').send(checkout(product));
    const mine = await api().get('/api/v1/orders/mine').set(bearer(token));
    expect(mine.body.data.orders).toHaveLength(1);
  });

  it('keeps guest orders away from an account whose email was never confirmed', async () => {
    const product = await createProduct();
    await api().post('/api/v1/orders').send(checkout(product));
    await signup('mona@test.local');
    expect((await Order.find().lean()).map((o) => o.user ?? null)).toEqual([null]);
  });

  it('stores the detailed address and builds a readable line for the courier', async () => {
    const product = await createProduct();
    await api().post('/api/v1/orders').send(checkout(product));
    const order = await Order.findOne().lean();
    expect(order.addressDetails).toMatchObject(details);
    expect(order.address).toBe('26th of July St, Building 12, Floor 3, Apt 5, Zamalek — Landmark: next to the pharmacy');
  });

  it('requires area, street and building', async () => {
    const product = await createProduct();
    const res = await api().post('/api/v1/orders').send(checkout(product, { addressDetails: { area: 'Zamalek', street: '', building: '' } }));
    expect(res.status).toBe(400);
  });
});

describe('new product emails', () => {
  it('goes only to confirmed customers who opted in, with a working unsubscribe link', async () => {
    await createUser({ email: 'fan@test.local', marketingEmails: true, emailVerified: true });
    await createUser({ email: 'quiet@test.local' });
    await createUser({ email: 'unconfirmed@test.local', marketingEmails: true, emailVerified: false });
    const product = await createProduct({ name: 'Linen Abaya', image: 'data:image/png;base64,iVBORw0KGgo=' });

    devOutbox.length = 0;
    expect(await announceNewProduct(product)).toEqual({ sent: 1, total: 1 });
    expect(devOutbox.map((m) => m.to)).toEqual(['fan@test.local']);
    expect(devOutbox[0].html).toContain('Linen Abaya');
    expect(devOutbox[0].html).toContain(`/api/v1/products/${product._id}/image`);

    const url = new URL(devOutbox[0].meta.unsubscribeUrl);
    const u = url.searchParams.get('u');
    expect((await api().post('/api/v1/users/unsubscribe').send({ u, t: 'f'.repeat(40) })).status).toBe(400);
    expect((await api().post('/api/v1/users/unsubscribe').send({ u, t: url.searchParams.get('t') })).status).toBe(200);
    expect((await User.findById(u)).marketingEmails).toBe(false);
  });

  it('serves product photos as image files', async () => {
    const product = await createProduct({ image: 'data:image/png;base64,iVBORw0KGgo=' });
    const res = await api().get(`/api/v1/products/${product._id}/image`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect((await api().get(`/api/v1/products/${(await createProduct())._id}/image`)).status).toBe(404);
  });

  it('announces only when the owner asks', async () => {
    const { token } = await createOwner();
    await createUser({ email: 'fan@test.local', marketingEmails: true, emailVerified: true });
    devOutbox.length = 0;
    await api().post('/api/v1/products').set(bearer(token)).send({ name: 'Quiet piece', price: 100 });
    await api().post('/api/v1/products').set(bearer(token)).send({ name: 'Loud piece', price: 100, notifySubscribers: true });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(devOutbox.map((m) => m.subject).join()).toContain('Loud piece');
    expect(devOutbox.map((m) => m.subject).join()).not.toContain('Quiet piece');
  });
});
