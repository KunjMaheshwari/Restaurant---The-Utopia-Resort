import { PrismaClient } from '@prisma/client';

let prismaInstance = null;
let prismaOverride = null;

export const isPostgresConfigured = () =>
  Boolean(prismaOverride) || Boolean(String(process.env.DATABASE_URL || '').trim());

/**
 * Allows automated tests to inject an isolated in-memory Prisma double
 * without touching live Supabase PostgreSQL records.
 */
export const setPrismaOverride = (client) => {
  prismaOverride = client || null;
};

/**
 * Lazy singleton PrismaClient for Supabase PostgreSQL.
 */
export const getPrisma = () => {
  if (prismaOverride) return prismaOverride;
  if (!String(process.env.DATABASE_URL || '').trim()) return null;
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
