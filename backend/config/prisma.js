import { PrismaClient } from '@prisma/client';

let prismaInstance = null;

export const isPostgresConfigured = () => Boolean(String(process.env.DATABASE_URL || '').trim());

/**
 * Lazy singleton PrismaClient. Only connects when DATABASE_URL is configured
 * so MongoDB compatibility mode and offline unit tests run cleanly.
 */
export const getPrisma = () => {
  if (!isPostgresConfigured()) return null;
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return prismaInstance;
};

export const disconnectPrisma = async () => {
  if (prismaInstance) {
    await prismaInstance.$disconnect().catch(() => {});
    prismaInstance = null;
  }
};
