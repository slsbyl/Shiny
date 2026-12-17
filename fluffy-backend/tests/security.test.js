import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { api, createOwner, bearer, useDatabase } from './helpers.js';

useDatabase();

describe('HTTP hardening', () => {
  it('sends security headers and hides the framework', async () => {
    const res = await api().get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('allows the Shiny frontend origin and blocks unknown origins', async () => {
    const allowed = await api().get('/api/v1/health').set('Origin', 'http://localhost:8080');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:8080');

    const blocked = await api().get('/api/v1/health').set('Origin', 'https://evil.up.railway.app');
    expect(blocked.status).toBe(403);
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('caps body size on ordinary endpoints', async () => {
    const res = await api().post('/api/v1/users/login').send({ email: 'a@b.co', password: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
  });

  it('returns JSON 404s and never leaks internal error details', async () => {
    const res = await api().get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Route not found.');
  });

  it('strips prototype-pollution keys from bodies', async () => {
    const { token } = await createOwner();
    const res = await api()
      .post('/api/v1/products')
      .set(bearer(token))
      .set('Content-Type', 'application/json')
      .send('{"name":"Mona Dress","price":100,"__proto__":{"isAdmin":true}}');
    expect(res.status).toBe(201);
    expect({}.isAdmin).toBeUndefined();
  });

  it('rejects javascript: URLs as product images', async () => {
    const { token } = await createOwner();
    const res = await api()
      .post('/api/v1/products')
      .set(bearer(token))
      .send({ name: 'X', price: 1, image: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
  });
});

describe('rate limiter', () => {
  it('returns 429 once the limit is used up', async () => {
    const { rateLimit } = await import('../middleware/security.js');
    const app = express().get('/', rateLimit({ windowMs: 60_000, max: 2, enabled: true }), (req, res) => res.send('ok'));
    expect((await request(app).get('/')).status).toBe(200);
    expect((await request(app).get('/')).status).toBe(200);
    const limited = await request(app).get('/');
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });
});

describe('test hooks', () => {
  it('are off unless TEST_HOOKS=on (the email outbox is never exposed by default)', async () => {
    const { config } = await import('../config/env.js');
    expect(config.testHooks).toBe(false);
    expect(config.vtoStub).toBe(false);
    const res = await api().get('/api/v1/test-hooks/outbox?to=owner@shiny.local');
    expect(res.status).toBe(404);
    expect(res.body.data).toBeUndefined();
  });
});
