import { PrismaClient } from '@prisma/client';
import { PrismaNeon } from '@prisma/adapter-neon';
import { getEnv, isDatabaseConfigured } from './env';

const globalForPrisma = globalThis as unknown as {
  prismaClient?: PrismaClient;
};

export function getPrisma(): PrismaClient | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (globalForPrisma.prismaClient) {
    return globalForPrisma.prismaClient;
  }

  const { DATABASE_URL } = getEnv();
  const adapter = new PrismaNeon({ connectionString: DATABASE_URL });
  const client = new PrismaClient({ adapter });

  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prismaClient = client;
  }

  return client;
}
