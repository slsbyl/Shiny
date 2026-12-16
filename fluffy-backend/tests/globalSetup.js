import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo;

/** One throw-away MongoDB for the whole run; each test file uses its own database on it. */
export async function setup({ provide }) {
  mongo = await MongoMemoryServer.create();
  provide('mongoUri', mongo.getUri());
}

export async function teardown() {
  await mongo?.stop();
}
