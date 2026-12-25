import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { getPrisma } from './config/prisma.js';
import userRouter from './routes/userRoute.js';
import supabaseAuthRouter from './routes/supabaseAuthRoute.js';
import foodRouter from './routes/foodRoute.js';
import cartRouter from './routes/cartRoute.js';
import orderRouter from './routes/orderRoute.js';
import reservationRouter from './routes/reservationRoute.js';
import eventRouter from './routes/eventRoute.js';
import accommodationRouter from './routes/accommodationRoute.js';
import adminRouter from './routes/adminRoute.js';
import galleryRouter from './routes/galleryRoute.js';
import contactRouter from './routes/contactRoute.js';
import roomBookingRouter from './src/modules/roomBookings/roomBooking.routes.js';
import { stripeWebhook } from './controllers/orderController.js';
import { getAllowedOrigins } from './config/env.js';
import { getPrototypeConfig } from './config/prototypeConfig.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { forbidden } from './utils/AppError.js';

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    const reqId = req.headers['x-request-id'] || crypto.randomUUID();
    req.requestId = String(reqId);
    res.setHeader('X-Request-Id', req.requestId);
    next();
  });

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  const allowedOrigins = getAllowedOrigins();
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(forbidden('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(compression());
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan('short'));
  }

  app.post('/api/order/webhook', express.raw({ type: 'application/json' }), stripeWebhook);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sanitizeRequest);
  app.use('/api', apiLimiter);

  const checkDatabase = async () => {
    const prisma = getPrisma();
    if (!prisma) return false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  };

  app.get('/api/health', async (_req, res) => {
    const dbConnected = await checkDatabase();
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      status: dbConnected ? 'ok' : 'degraded',
      service: 'utopia-resort-api',
      database: dbConnected ? 'postgresql_connected' : 'disconnected',
      orm: 'prisma',
      auth: 'supabase_auth',
      prototypeMode: getPrototypeConfig().prototypeMode,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/ready', async (_req, res) => {
    const dbOk = await checkDatabase();
    const modeConfig = getPrototypeConfig();
    const configOk = modeConfig.prototypeMode || modeConfig.contactConfigured;
    const ready = dbOk && configOk;
    return res.status(ready ? 200 : 503).json({
      success: ready,
      ready,
      database: dbOk ? 'ok' : 'disconnected',
      prototypeMode: modeConfig.prototypeMode,
      ...(configOk ? {} : { reason: 'missing_production_contact_config', missingConfig: modeConfig.missingProductionConfig }),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/config/mode', (_req, res) => {
    res.json({ success: true, data: getPrototypeConfig() });
  });

  app.get('/api/docs.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'THE UTOPIA RESORT Sanchi API',
        version: '3.0.0',
        description:
          'Supabase PostgreSQL (Prisma) + Supabase Auth REST API for menu ordering, room bookings, table reservations, weddings/events, contacts, gallery, and RBAC administration.',
      },
      paths: {
        '/api/health': { get: { summary: 'Health & PostgreSQL status' } },
        '/api/ready': { get: { summary: 'Readiness probe (PostgreSQL ping)' } },
        '/api/auth/supabase/status': { get: { summary: 'Supabase & email provider status' } },
        '/api/auth/supabase/sync': { post: { summary: 'Idempotent customer profile sync' } },
        '/api/auth/supabase/me': { get: { summary: 'Authenticated Supabase user profile' } },
        '/api/auth/supabase/admin/verify': { get: { summary: 'Verify admin role against admin_users' } },
        '/api/user/profile': { get: { summary: 'Authenticated customer profile' } },
        '/api/user/history': { get: { summary: 'Unified customer history (orders, bookings, reservations, events)' } },
        '/api/menu': { get: { summary: 'List vegetarian menu items' }, post: { summary: 'Add menu item (Admin, Supabase Storage)' } },
        '/api/order/placecod': { post: { summary: 'Place COD food order' } },
        '/api/order/placeupi': { post: { summary: 'Place Direct UPI QR order' } },
        '/api/order/export': { get: { summary: 'Export food orders CSV (Admin)' } },
        '/api/room-bookings/rooms': { get: { summary: 'List verified room categories' } },
        '/api/room-bookings': { post: { summary: 'Submit room booking request (Pending Confirmation)' } },
        '/api/room-bookings/admin/all': { get: { summary: 'Admin room bookings list' } },
        '/api/room-bookings/admin/stats': { get: { summary: 'Admin room booking KPIs' } },
        '/api/room-bookings/admin/export': { get: { summary: 'Export room bookings CSV (Admin)' } },
        '/api/reservations': { post: { summary: 'Submit table reservation' }, get: { summary: 'List reservations (Admin)' } },
        '/api/events/inquiries': { post: { summary: 'Submit wedding/event inquiry' }, get: { summary: 'List events (Admin)' } },
        '/api/contact': { post: { summary: 'Submit contact message' }, get: { summary: 'List contacts (Admin)' } },
        '/api/gallery': { get: { summary: 'List published gallery photos' }, post: { summary: 'Upload gallery photo (Admin, Supabase Storage)' } },
        '/api/admin/dashboard': { get: { summary: 'Unified dashboard KPIs (Admin)' } },
        '/api/admin/customers': { get: { summary: 'Customer directory (Admin)' } },
      },
    });
  });

  app.use('/api/auth/supabase', supabaseAuthRouter);
  app.use('/api/user', userRouter);
  app.use('/api/food', foodRouter);
  app.use('/api/menu', foodRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/order', orderRouter);
  app.use('/api/reservations', reservationRouter);
  app.use('/api/events', eventRouter);
  app.use('/api/accommodation', accommodationRouter);
  app.use('/api/room-bookings', roomBookingRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/gallery', galleryRouter);
  app.use('/api/contact', contactRouter);

  app.get('/', (_req, res) => {
    res.json({ success: true, message: 'THE UTOPIA RESORT Sanchi API v3.0 (Supabase PostgreSQL / Prisma) is running.' });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
