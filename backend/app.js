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
import { stripeWebhook } from './controllers/orderController.js';
import { getAllowedOrigins } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { UPLOAD_DIR } from './middleware/upload.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export const createApp = () => {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (allow cross-origin images for frontend/admin)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Restricted CORS allowlist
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

  // Static uploaded images with cache headers
  app.use(
    '/images',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      etag: true,
    })
  );

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use('/api/user', userRouter);
  app.use('/api/food', foodRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/order', orderRouter);
  app.use('/api/reservations', reservationRouter);

  app.get('/', (_req, res) => {
    res.json({ success: true, message: 'The Utopia Resort & Restaurant API is running.' });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
