import { describe, expect, it } from 'vitest';
import Notification from '../models/notificationModel.js';
import { ORDER_STATUSES } from '../models/orderModel.js';
import { api, bearer, createOwner, createProduct, createUser, orderCode, useDatabase } from './helpers.js';

useDatabase();

/** Notifications are written after the response is sent, so wait for them briefly. */
async function eventually(check, timeoutMs = 2000) {
  const start = Date.now();
  for (;;) {
    try {
      return await check();
    } catch (err) {
      if (Date.now() - start > timeoutMs) throw err;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
  }
}

const checkout = async (token, productId) => {
  const req = api().post('/api/v1/orders');
  if (token) req.set(bearer(token));
  return req.send({
    customerName: 'Sara Ali', email: 'sara@test.local', phone: '+20 111 222 3333', address: '12 Nile Street', governorate: 'القاهرة',
    items: [{ productId: String(productId), size: 'S', color: '#ECAFB7', quantity: 1 }],
    emailCode: await orderCode('sara@test.local'),
  });
};

const inbox = (token, query = '') => api().get(`/api/v1/notifications${query}`).set(bearer(token));

describe('orders and notifications', () => {
  it('links an order to the signed-in customer and lists it under /orders/mine', async () => {
    const product = await createProduct();
    const customer = await createUser();
    const other = await createUser();
    await checkout(customer.token, product._id);
    await checkout(null, product._id); // a guest order belongs to nobody

    const mine = await api().get('/api/v1/orders/mine').set(bearer(customer.token));
    expect(mine.status).toBe(200);
    expect(mine.body.data.orders).toHaveLength(1);
    expect((await api().get('/api/v1/orders/mine').set(bearer(other.token))).body.data.orders).toHaveLength(0);
    expect((await api().get('/api/v1/orders/mine')).status).toBe(401);
  });

  it('still accepts a guest order when the saved session has expired', async () => {
    const product = await createProduct();
    expect((await checkout('not-a-real-token', product._id)).status).toBe(201);
  });

  it('tells the customer and the staff about a new order', async () => {
    const product = await createProduct();
    const customer = await createUser();
    const owner = await createOwner();
    await checkout(customer.token, product._id);

    await eventually(async () => {
      const own = await inbox(customer.token);
      expect(own.body.data.notifications[0].type).toBe('order_placed');
      expect(own.body.data.unreadCount).toBe(1);
      const staff = await inbox(owner.token);
      expect(staff.body.data.notifications[0].type).toBe('new_order');
    });
  });

  it('tells the customer when the order status changes or it is cancelled', async () => {
    const product = await createProduct();
    const customer = await createUser();
    const owner = await createOwner();
    const orderId = (await checkout(customer.token, product._id)).body.data.orderId;

    await api().patch(`/api/v1/orders/${orderId}/status`).set(bearer(owner.token)).send({ status: ORDER_STATUSES.shipped });
    await api().patch(`/api/v1/orders/${orderId}/status`).set(bearer(owner.token)).send({ status: ORDER_STATUSES.cancelled });

    await eventually(async () => {
      const types = (await inbox(customer.token)).body.data.notifications.map((n) => n.type);
      expect(types).toEqual(['order_cancelled', 'order_status', 'order_placed']);
    });
  });

  it('marks one or all notifications as read, and only for their owner', async () => {
    const a = await createUser();
    const b = await createUser();
    const [first] = await Notification.create([
      { user: a.user._id, type: 'order_status', title: 'One' },
      { user: a.user._id, type: 'order_status', title: 'Two' },
    ]);

    expect((await api().patch(`/api/v1/notifications/${first._id}/read`).set(bearer(b.token))).status).toBe(404);
    const read = await api().patch(`/api/v1/notifications/${first._id}/read`).set(bearer(a.token));
    expect(read.body.data.notification.read).toBe(true);
    expect((await inbox(a.token, '?unread=true')).body.data.notifications).toHaveLength(1);

    const all = await api().patch('/api/v1/notifications/read-all').set(bearer(a.token));
    expect(all.body.data.updated).toBe(1);
    expect((await inbox(a.token)).body.data.unreadCount).toBe(0);
  });

  it('deletes only your own notification', async () => {
    const a = await createUser();
    const b = await createUser();
    const note = await Notification.create({ user: a.user._id, type: 'order_status', title: 'Hi' });
    expect((await api().delete(`/api/v1/notifications/${note._id}`).set(bearer(b.token))).status).toBe(404);
    expect((await api().delete(`/api/v1/notifications/${note._id}`).set(bearer(a.token))).status).toBe(204);
  });

  it('rejects bad requests', async () => {
    const a = await createUser();
    expect((await api().get('/api/v1/notifications')).status).toBe(401);
    expect((await inbox(a.token, '?limit=0')).status).toBe(400);
    expect((await inbox(a.token, '?limit=51')).status).toBe(400);
    expect((await api().patch('/api/v1/notifications/not-an-id/read').set(bearer(a.token))).status).toBe(400);
  });
});
