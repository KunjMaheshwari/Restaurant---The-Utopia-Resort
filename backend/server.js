import 'dotenv/config';
import dotenv from 'dotenv';
import fs from 'fs';
import { pathToFileURL } from 'url';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { disconnectPrisma } from './config/prisma.js';
import { validateEnv } from './config/env.js';
import { provisionEnvAdmin } from './src/utils/adminProvision.js';
import { logger } from './utils/logger.js';

if (process.env.NODE_ENV !== 'production' && fs.existsSync('.env.local')) {
  dotenv.config({ path: '.env.local', override: true });
}

export const createGracefulShutdown = (server, { exit = process.exit } = {}) => {
  let shuttingDown = false;
  return async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('Graceful shutdown initiated', { signal });

    const forceTimer = setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      exit(1);
    }, 10000);
    forceTimer.unref();

    await new Promise((resolve) => {
      server.close(() => resolve());
    });

    try {
      await disconnectDB();
      await disconnectPrisma();
      clearTimeout(forceTimer);
      logger.info('HTTP server and MongoDB closed cleanly');
      exit(0);
    } catch (err) {
      clearTimeout(forceTimer);
      logger.error('Error during MongoDB disconnect', { error: err.message });
      exit(1);
    }
  };
};

export const startServer = async () => {
  const port = Number(process.env.PORT) || 4000;
  const host = process.env.HOST || '0.0.0.0';

  try {
    validateEnv();
    await connectDB();
    await provisionEnvAdmin().catch((err) => {
      logger.warn('Admin env provisioning encountered a non-fatal error', { error: err.message });
    });
    const app = createApp();
    const server = await new Promise((resolve, reject) => {
      const s = app.listen(port, host, () => resolve(s));
      s.once('error', reject);
    });

    logger.info('Server started', {
      host,
      port,
      env: process.env.NODE_ENV || 'development',
      prototypeMode: process.env.PROTOTYPE_MODE !== 'false',
    });

    const shutdown = createGracefulShutdown(server);
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));
    return server;
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
};

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  startServer();
}
