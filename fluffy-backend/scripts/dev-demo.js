/**
 * Local demo server: starts a throw-away in-memory MongoDB, fills it with sample data and
 * starts the API on it. Nothing touches the real database configured in .env.
 *
 *   npm run dev:demo
 *
 * Demo logins (local only):
 *   owner    owner@shiny.local / ShinyOwner#2026
 *   customer sara@shiny.local  / ShinyCustomer#2026
 *
 * The database lives in memory: every restart starts again from the same sample data.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
process.env.DATABASE_URL = mongo.getUri('shiny-demo');
process.env.NODE_ENV = 'development';
process.env.RESEND_API_KEY = '';
process.env.BREVO_API_KEY = ''; // never send real emails from the demo
// Test helpers for Selenium, Katalon and API runs: read emailed codes, and a local stand-in for the try-on AI.
process.env.TEST_HOOKS ??= 'on';
process.env.VTO_STUB ??= 'on';
// Automated UI and API test runs sign in far more often than people do. Run with RATE_LIMIT=on to test the limits themselves.
process.env.RATE_LIMIT ??= 'off';
process.env.JWT_SECRET = process.env.DEMO_JWT_SECRET || 'local-demo-secret-that-is-not-used-anywhere-else';

const { seedDemoData } = await import('./seed-data.js');
const { connectDatabase } = await import('../config/database.js');
await connectDatabase(process.env.DATABASE_URL);
await seedDemoData();
console.log('Demo data loaded into the in-memory database.');

await import('../app.js');

const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
