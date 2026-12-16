import { describe, expect, it } from 'vitest';
import User from '../models/userModel.js';
import { api, bearer, createUser, useDatabase } from './helpers.js';

useDatabase();

const signup = (body) => api().post('/api/v1/users/signup').send(body);

describe('sign up', () => {
  it('always creates a customer, even when the request asks for owner', async () => {
    const res = await signup({ name: 'Mallory', email: 'mallory@test.local', password: 'Password#123', role: 'owner' });
    expect(res.status).toBe(201);
    expect(res.body.data.verificationRequired).toBe(true);
    expect((await User.findOne({ email: 'mallory@test.local' })).role).toBe('customer');
  });

  it('never returns the password hash', async () => {
    const res = await signup({ name: 'Sara', email: 'sara@test.local', password: 'Password#123' });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it('rejects short passwords and duplicate emails', async () => {
    expect((await signup({ name: 'A', email: 'a@test.local', password: 'short' })).status).toBe(400);
    await signup({ name: 'B', email: 'b@test.local', password: 'Password#123' });
    await User.updateOne({ email: 'b@test.local' }, { emailVerified: true });
    expect((await signup({ name: 'B2', email: 'B@test.local', password: 'Password#123' })).status).toBe(409);
  });
});

describe('log in', () => {
  it('logs in with the right password, case-insensitive email', async () => {
    await createUser({ email: 'nour@test.local' });
    const res = await api().post('/api/v1/users/login').send({ email: 'NOUR@test.local', password: 'Password#123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf('string');
  });

  it('rejects a wrong password', async () => {
    await createUser({ email: 'nour@test.local' });
    const res = await api().post('/api/v1/users/login').send({ email: 'nour@test.local', password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('rejects NoSQL operator injection instead of logging in', async () => {
    await createUser({ email: 'nour@test.local' });
    const res = await api().post('/api/v1/users/login').send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
    expect(res.body.token).toBeUndefined();
  });

  it('treats regex characters in the email literally', async () => {
    await createUser({ email: 'nour@test.local' });
    const res = await api().post('/api/v1/users/login').send({ email: '.*@test.local', password: 'Password#123' });
    expect(res.status).toBe(400);
  });
});

describe('sessions', () => {
  it('requires a valid token for /me', async () => {
    expect((await api().get('/api/v1/users/me')).status).toBe(401);
    expect((await api().get('/api/v1/users/me').set(bearer('not-a-token'))).status).toBe(401);
    const { token } = await createUser();
    expect((await api().get('/api/v1/users/me').set(bearer(token))).status).toBe(200);
  });

  it('invalidates existing sessions after a password reset', async () => {
    const { user, token } = await createUser();
    const resetToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    await new Promise((resolve) => setTimeout(resolve, 1100)); // tokens have 1-second resolution
    const reset = await api()
      .patch(`/api/v1/users/reset-password/${resetToken}`)
      .send({ password: 'NewPassword#123', passwordConfirm: 'NewPassword#123' });
    expect(reset.status).toBe(200);

    expect((await api().get('/api/v1/users/me').set(bearer(token))).status).toBe(401);
    expect((await api().get('/api/v1/users/me').set(bearer(reset.body.token))).status).toBe(200);
  });

  it('accepts a reset token only once', async () => {
    const { user } = await createUser();
    const resetToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });
    const body = { password: 'NewPassword#123', passwordConfirm: 'NewPassword#123' };
    expect((await api().patch(`/api/v1/users/reset-password/${resetToken}`).send(body)).status).toBe(200);
    expect((await api().patch(`/api/v1/users/reset-password/${resetToken}`).send(body)).status).toBe(400);
  });

  it('answers forgot-password the same way whether or not the email exists', async () => {
    await createUser({ email: 'known@test.local' });
    const known = await api().post('/api/v1/users/forgot-password').send({ email: 'known@test.local' });
    const unknown = await api().post('/api/v1/users/forgot-password').send({ email: 'nobody@test.local' });
    expect(known.status).toBe(200);
    expect(known.body).toEqual(unknown.body);
  });
});
