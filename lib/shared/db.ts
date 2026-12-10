import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';

const globalForPrisma = globalThis as unknown as {
  arwatcherPrisma?: PrismaClient;
};

/**
 * Creates a Prisma 7 client backed by the PostgreSQL driver adapter.
 *
 * @returns Initialized PrismaClient instance.
 * @throws Error when DATABASE_URL is not defined.
 */
function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }
  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.arwatcherPrisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.arwatcherPrisma = prisma;
}
