import 'dotenv/config';
import dotenv from 'dotenv';
import fs from 'fs';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { validateEnv } from './config/env.js';
import { logger } from './utils/logger.js';

if (fs.existsSync('.env.local')) {
  dotenv.config({ path: '.env.local', override: true });
}

const port = Number(process.env.PORT) || 4000;

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();
    const app = createApp();
    const host = process.env.HOST || '0.0.0.0';
    const server = app.listen(port, host, () => {
      logger.info('Server started', { host, port, env: process.env.NODE_ENV || 'development' });
    });

    const shutdown = (signal) => {
      logger.info('Graceful shutdown initiated', { signal });
      const forceTimer = setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
      forceTimer.unref();

      server.close(async () => {
        try {
          await mongoose.disconnect();
          logger.info('HTTP server and MongoDB closed cleanly');
          process.exit(0);
        } catch (err) {
          logger.error('Error during MongoDB disconnect', { error: err.message });
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
};

startServer();
