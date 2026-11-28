import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import mongoose from 'mongoose';
import userRouter from './routes/userRoute.js';
import foodRouter from './routes/foodRoute.js';
import cartRouter from './routes/cartRoute.js';
import orderRouter from './routes/orderRoute.js';
import reservationRouter from './routes/reservationRoute.js';
import eventRouter from './routes/eventRoute.js';
import accommodationRouter from './routes/accommodationRoute.js';
import adminRouter from './routes/adminRoute.js';
import galleryRouter from './routes/galleryRoute.js';
import { stripeWebhook } from './controllers/orderController.js';
import { getAllowedOrigins } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(compression());
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('short'));
  }

  // Stripe webhook requires raw body BEFORE express.json()
  app.post('/api/order/webhook', express.raw({ type: 'application/json' }), stripeWebhook);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use('/api', apiLimiter);

  app.use(
    '/images',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      etag: true,
    })
  );

  app.get('/api/health', (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  // OpenAPI 3.0 summary endpoint
  app.get('/api/docs.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'THE UTOPIA RESORT Sanchi API',
        version: '2.0.0',
        description:
          'Independently managed REST API for restaurant ordering, table reservations, wedding/event inquiries, stay inquiries, gallery, and RBAC administration.',
      },
      paths: {
        '/api/health': { get: { summary: 'Health & DB status' } },
        '/api/user/register': { post: { summary: 'Customer registration' } },
        '/api/user/login': { post: { summary: 'Customer login' } },
        '/api/user/admin/login': { post: { summary: 'Administrator login (RBAC)' } },
        '/api/user/me': { get: { summary: 'Current user profile' } },
        '/api/menu': { get: { summary: 'List menu items' }, post: { summary: 'Add menu item (Admin)' } },
        '/api/cart/get': { post: { summary: 'Get authenticated cart' } },
        '/api/order/placecod': { post: { summary: 'Place COD order with server-side pricing' } },
        '/api/order/place': { post: { summary: 'Initiate Stripe checkout with server-side pricing' } },
        '/api/order/webhook': { post: { summary: 'Signed Stripe webhook handler' } },
        '/api/order/analytics': { get: { summary: 'Live dashboard analytics (Admin)' } },
        '/api/reservations': { post: { summary: 'Submit table reservation inquiry' }, get: { summary: 'List reservations (Admin)' } },
        '/api/events/inquiries': { post: { summary: 'Submit wedding/event/contact inquiry' }, get: { summary: 'List event inquiries (Admin)' } },
        '/api/accommodation/rooms': { get: { summary: 'List verified room categories' } },
        '/api/accommodation/inquiries': { post: { summary: 'Submit stay inquiry' }, get: { summary: 'List stay inquiries (Admin)' } },
        '/api/gallery': { get: { summary: 'List published gallery photos' } },
        '/api/admin/customers': { get: { summary: 'List registered customers (Admin)' } },
      },
    });
  });

  // Domain API Routes
  app.use('/api/user', userRouter);
  app.use('/api/food', foodRouter);
  app.use('/api/menu', foodRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/order', orderRouter);
  app.use('/api/reservations', reservationRouter);
  app.use('/api/events', eventRouter);
  app.use('/api/accommodation', accommodationRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/gallery', galleryRouter);

  app.get('/', (_req, res) => {
    res.json({ success: true, message: 'THE UTOPIA RESORT Sanchi API v2.0 is running.' });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
