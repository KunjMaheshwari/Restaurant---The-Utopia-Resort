import 'dotenv/config';
import dotenv from 'dotenv';
import fs from 'fs';
import { pathToFileURL } from 'url';
import { createApp } from './app.js';
import { disconnectPrisma, getPrisma } from './config/prisma.js';
import { validateEnv } from './config/env.js';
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

    await new Promise((resolve) => server.close(() => resolve()));

    try {
      await disconnectPrisma();
      clearTimeout(forceTimer);
      logger.info('HTTP server and PostgreSQL (Prisma) closed cleanly');
      exit(0);
    } catch (err) {
      clearTimeout(forceTimer);
      logger.error('Error during PostgreSQL disconnect', { error: err.message });
      exit(1);
    }
  };
};

export const startServer = async () => {
  const port = Number(process.env.PORT) || 4000;
  const host = process.env.HOST || '0.0.0.0';

  try {
    validateEnv();
    const prisma = getPrisma();
    if (prisma) {
      await prisma.$queryRaw`SELECT 1`;
      logger.info('Supabase PostgreSQL connected via Prisma');
    }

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
      database: 'supabase_postgresql',
      auth: 'supabase_auth',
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
