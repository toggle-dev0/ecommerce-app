import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '@prisma/client';
import { getEnv, isDatabaseConfigured } from './env';

// Configure Neon serverless driver for Cloudflare Workers and edge/serverless runtimes.
// Single queries use stateless HTTP fetch (avoiding cross-request socket reuse),
// while interactive transactions use the runtime WebSocket constructor.
if (typeof WebSocket !== 'undefined') {
  neonConfig.webSocketConstructor = WebSocket;
}
neonConfig.poolQueryViaFetch = true;

const globalForPrisma = globalThis as unknown as {
  prismaClient?: PrismaClient;
};

export function getPrisma(): PrismaClient | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  // Reuse client across hot reloads in local Node dev; instantiate per-isolate/request in Workers production
  if (process.env.NODE_ENV !== 'production' && globalForPrisma.prismaClient) {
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
