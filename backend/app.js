import crypto from 'crypto';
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
import contactRouter from './routes/contactRoute.js';
import supabaseAuthRouter from './routes/supabaseAuthRoute.js';
import roomBookingRouter from './src/modules/roomBookings/roomBooking.routes.js';
import { stripeWebhook } from './controllers/orderController.js';
import { getAllowedOrigins } from './config/env.js';
import { getPrototypeConfig } from './config/prototypeConfig.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { forbidden } from './utils/AppError.js';

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Request correlation ID
  app.use((req, res, next) => {
    const reqId = req.headers['x-request-id'] || crypto.randomUUID();
    req.requestId = String(reqId);
    res.setHeader('X-Request-Id', req.requestId);
    next();
  });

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
        return callback(forbidden('Origin not allowed by CORS'));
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

  // Global NoSQL injection & prototype pollution sanitization
  app.use(sanitizeRequest);

  app.use('/api', apiLimiter);

  app.use(
    '/images',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      etag: true,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  app.get('/api/health', (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      status: dbConnected ? 'ok' : 'degraded',
      service: 'utopia-resort-api',
      database: dbConnected ? 'connected' : 'disconnected',
      databaseName: dbConnected ? mongoose.connection.name || null : null,
      prototypeMode: getPrototypeConfig().prototypeMode,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/ready', async (_req, res) => {
    try {
      if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({ success: false, ready: false, reason: 'database_disconnected' });
      }
      await mongoose.connection.db.admin().ping();
      return res.json({
        success: true,
        ready: true,
        database: 'ok',
        prototypeMode: getPrototypeConfig().prototypeMode,
        timestamp: new Date().toISOString(),
      });
    } catch {
      return res.status(503).json({ success: false, ready: false, reason: 'database_ping_failed' });
    }
  });

  app.get('/api/config/mode', (_req, res) => {
    res.json({ success: true, data: getPrototypeConfig() });
  });

  // OpenAPI 3.0 summary endpoint
  app.get('/api/docs.json', (_req, res) => {
    res.json({
      openapi: '3.0.3',
      info: {
        title: 'THE UTOPIA RESORT Sanchi API',
        version: '2.1.0',
        description:
          'Production REST API for restaurant ordering, table reservations, wedding/event inquiries, stay inquiries, contact desk, gallery, and RBAC administration.',
      },
      paths: {
        '/api/health': { get: { summary: 'Health & DB status' } },
        '/api/user/register': { post: { summary: 'Customer registration' } },
        '/api/user/login': { post: { summary: 'Customer login' } },
        '/api/user/request-otp': { post: { summary: 'Request 6-digit Email OTP via Resend' } },
        '/api/user/verify-otp': { post: { summary: 'Verify 6-digit Email OTP & issue JWT session' } },
        '/api/user/admin/login': { post: { summary: 'Administrator login (RBAC)' } },
        '/api/user/refresh': { post: { summary: 'Rotate refresh token & issue new access token' } },
        '/api/user/logout': { post: { summary: 'Invalidate current JWT & refresh token' } },
        '/api/user/logout-all': { post: { summary: 'Revoke all active sessions' } },
        '/api/user/forgot-password': { post: { summary: 'Request password reset link' } },
        '/api/user/reset-password': { post: { summary: 'Reset password using token' } },
        '/api/user/verify-email': { post: { summary: 'Verify email address' } },
        '/api/user/profile': { get: { summary: 'Authenticated customer profile' } },
        '/api/user/me': { get: { summary: 'Current user profile' }, patch: { summary: 'Update profile' } },
        '/api/user/change-password': { post: { summary: 'Change password' } },
        '/api/user/history': { get: { summary: 'Unified customer history' } },
        '/api/user/orders': { get: { summary: 'Authenticated customer orders' } },
        '/api/user/orders/{id}': { get: { summary: 'Single customer order (strict owner check)' } },
        '/api/menu': { get: { summary: 'List menu items with filters & pagination' }, post: { summary: 'Add menu item (Admin)' } },
        '/api/menu/categories': { get: { summary: 'List menu categories with counts' } },
        '/api/cart/get': { post: { summary: 'Get authenticated cart' } },
        '/api/cart/validate': { post: { summary: 'Validate cart & compute authoritative totals' } },
        '/api/order/placecod': { post: { summary: 'Place COD order with server-side pricing' } },
        '/api/order/placeupi': { post: { summary: 'Place Direct UPI QR order & submit UTR' } },
        '/api/order/{id}/upi-payment': { post: { summary: 'Submit or resubmit corrected UPI UTR' } },
        '/api/order/upi/pending': { get: { summary: 'List UPI orders for reconciliation (Admin)' } },
        '/api/order/{id}/upi/verify': { patch: { summary: 'Verify UPI payment atomically (Admin)' } },
        '/api/order/{id}/upi/reject': { patch: { summary: 'Reject UPI payment with reason (Admin)' } },
        '/api/order/{id}': { get: { summary: 'Get single order (owner/admin)' } },
        '/api/order/{id}/cancel': { post: { summary: 'Cancel eligible order' } },
        '/api/order/analytics': { get: { summary: 'Live order analytics (Admin)' } },
        '/api/reservations': { post: { summary: 'Submit table reservation inquiry' }, get: { summary: 'List reservations (Admin)' } },
        '/api/reservations/my': { get: { summary: 'Customer reservation history' } },
        '/api/events/inquiries': { post: { summary: 'Submit wedding/event inquiry' }, get: { summary: 'List event inquiries (Admin)' } },
        '/api/events/inquiries/my': { get: { summary: 'Customer event inquiry history' } },
        '/api/accommodation/rooms': { get: { summary: 'List verified room categories & prototype booking boundary' } },
        '/api/accommodation/inquiries': { post: { summary: 'Submit stay inquiry' }, get: { summary: 'List stay inquiries (Admin)' } },
        '/api/accommodation/inquiries/my': { get: { summary: 'Customer stay inquiry history' } },
        '/api/room-bookings/rooms': { get: { summary: 'List room categories from MongoDB' } },
        '/api/room-bookings/availability': { get: { summary: 'Check room availability or booking-request mode' } },
        '/api/room-bookings': { post: { summary: 'Create room booking request (Auth required, Pending Confirmation)' } },
        '/api/room-bookings/my': { get: { summary: 'Authenticated customer room booking history' } },
        '/api/room-bookings/{id}': { get: { summary: 'Get room booking details & history (Owner/Admin)' } },
        '/api/room-bookings/{id}/cancel': { post: { summary: 'Cancel eligible room booking (Owner/Admin)' } },
        '/api/room-bookings/admin/all': { get: { summary: 'List/search/filter room bookings (Admin)' } },
        '/api/room-bookings/admin/stats': { get: { summary: 'Live room booking KPIs (Admin)' } },
        '/api/room-bookings/admin/export': { get: { summary: 'Export filtered room bookings to CSV (Admin)' } },
        '/api/room-bookings/admin/availability': { put: { summary: 'Configure room inventory per date (Admin)' } },
        '/api/room-bookings/{id}/status': { patch: { summary: 'Update room booking status (Admin)' } },
        '/api/room-bookings/{id}/payment': { patch: { summary: 'Update/verify room booking payment status (Admin)' } },
        '/api/room-bookings/{id}/notes': { post: { summary: 'Add internal admin note on room booking (Admin)' } },
        '/api/order/export': { get: { summary: 'Export filtered food orders to CSV (Admin)' } },
        '/api/order/{id}/notes': { post: { summary: 'Add internal admin note on food order (Admin)' } },
        '/api/ready': { get: { summary: 'Readiness probe (MongoDB ping)' } },
        '/api/contact': { post: { summary: 'Submit contact message' }, get: { summary: 'List contact messages (Admin)' } },
        '/api/gallery': { get: { summary: 'List published gallery photos' } },
        '/api/admin/dashboard': { get: { summary: 'Unified resort & restaurant dashboard analytics (Admin)' } },
        '/api/admin/customers': { get: { summary: 'List registered customers with spend summary (Admin)' } },
        '/api/admin/customers/{id}': { get: { summary: 'Detailed customer profile & history (Admin)' } },
        '/api/admin/users/admin': { post: { summary: 'Create administrator account (Admin)' } },
      },
    });
  });

  // Domain API Routes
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
    res.json({ success: true, message: 'THE UTOPIA RESORT Sanchi API v2.1 is running.' });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
