import { setDefaultResultOrder } from 'node:dns';
import { config } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './createApp.js';

// Prefer IPv4 to avoid ENETUNREACH errors on Railway.
setDefaultResultOrder('ipv4first');

async function start() {
  try {
    await connectDatabase(config.databaseUrl);
    console.log('Connected to MongoDB.');
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    process.exit(1);
  }

  const server = createApp().listen(config.port, () => {
    console.log(`Shiny API listening on port ${config.port}.`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down.`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start();
