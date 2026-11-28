import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { validateEnv } from './config/env.js';

const port = Number(process.env.PORT) || 4000;

const startServer = async () => {
  try {
    validateEnv();
    await connectDB();
    const app = createApp();
    const server = app.listen(port, () => {
      console.log(`Server started on http://localhost:${port}`);
    });

    const shutdown = (signal) => {
      console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
      const forceTimer = setTimeout(() => {
        console.error('[Server] Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
      forceTimer.unref();

      server.close(async () => {
        try {
          await mongoose.disconnect();
          console.log('[Server] HTTP server and MongoDB closed cleanly.');
          process.exit(0);
        } catch (err) {
          console.error('[Server] Error during MongoDB disconnect:', err.message);
          process.exit(1);
        }
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
