import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, inject } from 'vitest';
import { createApp } from '../createApp.js';
import User from '../models/userModel.js';
import Product from '../models/productModel.js';
import { signToken } from '../services/tokenService.js';
import EmailCode from '../models/emailCodeModel.js';
import { sendCode } from '../services/emailCodeService.js';
import { clearProductCache } from '../services/productCache.js';
import { devOutbox } from '../services/emailService.js';

export const app = createApp();
export const api = () => request(app);

/** Connects this test file to its own database and wipes it between tests. */
export function useDatabase() {
  beforeAll(async () => {
    const uri = new URL(inject('mongoUri'));
    uri.pathname = `/test-${crypto.randomUUID()}`;
    await mongoose.connect(uri.toString());
  });
  afterEach(async () => {
    clearProductCache();
    await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
}

export async function createUser(overrides = {}) {
  const user = await User.create({
    name: 'Test User',
    email: `user-${crypto.randomUUID()}@test.local`,
    password: 'Password#123',
    role: 'customer',
    ...overrides,
  });
  return { user, token: signToken(user._id) };
}

export const createOwner = () => createUser({ role: 'owner' });

export function createProduct(overrides = {}) {
  return Product.create({ name: 'Satin Dress', price: 500, stock: 5, sizes: ['S', 'M'], colors: ['#ECAFB7'], ...overrides });
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

/** The last code "emailed" (tests have no email provider, so emails land in the local outbox). */
export function lastCode(email) {
  const message = [...devOutbox].reverse().find((entry) => entry.to === email && entry.meta?.code);
  return message?.meta.code;
}

/** A fresh checkout code for `email`, skipping the one-minute resend wait. */
export async function orderCode(email = 'sara@test.local') {
  await EmailCode.deleteMany({ email, purpose: 'order' });
  await sendCode(email, 'order', 'Test');
  return lastCode(email);
}
