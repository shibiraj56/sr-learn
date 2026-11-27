import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

// Cache on globalThis in both development (HMR) and production (warm serverless invocations)
// to avoid creating multiple PrismaClient instances and exhausting database connections.
globalForPrisma.prisma = prisma;
