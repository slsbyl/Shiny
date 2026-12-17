import express from 'express';
import cors from 'cors';
import compression from 'compression';
import { config } from './config/env.js';
import './config/database.js'; // applies the global query-sanitising settings
import { corsOptions, sanitizeBody, securityHeaders } from './middleware/security.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import productRouter from './routes/productRoutes.js';
import orderRouter from './routes/orderRoutes.js';
import userRouter from './routes/userRoutes.js';
import shippingRouter from './routes/shippingRoutes.js';
import vtoRouter from './routes/vtoRoutes.js';
import reviewRouter from './routes/reviewRoutes.js';
import notificationRouter from './routes/notificationRoutes.js';
import analyticsRouter from './routes/analyticsRoutes.js';
import marketingRouter from './routes/marketingRoutes.js';
import testHookRouter from './routes/testHookRoutes.js';

const API = '/api/v1';

/** Builds the Express application without opening a port or a database connection (used by tests too). */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(securityHeaders);
  // gzip/brotli-sized JSON: catalogue answers shrink to a fraction, which saves free-plan bandwidth.
  app.use(compression());
  app.use(cors(corsOptions));

  // Image uploads (stored as data URLs) need a larger body; everything else stays small.
  app.use([`${API}/products`, `${API}/vto`], express.json({ limit: '25mb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use(sanitizeBody);

  app.get(`${API}/health`, (req, res) => res.json({ status: 'ok' }));
  app.use(`${API}/products`, productRouter);
  app.use(`${API}/orders`, orderRouter);
  app.use(`${API}/users`, userRouter);
  app.use(`${API}/shipping-rates`, shippingRouter);
  app.use(`${API}/vto`, vtoRouter);
  app.use(`${API}/reviews`, reviewRouter);
  app.use(`${API}/notifications`, notificationRouter);
  app.use(`${API}/analytics`, analyticsRouter);
  app.use(marketingRouter);
  if (config.testHooks) app.use(`${API}/test-hooks`, testHookRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
