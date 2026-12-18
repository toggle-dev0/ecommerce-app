import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '@prisma/client';
import { getEnv, isDatabaseConfigured } from './env';

// Configure Neon serverless driver for Cloudflare Workers so it never uses TCP sockets.
// Standard queries run over HTTPS fetch (poolQueryViaFetch), while interactive
// transactions use the runtime's native WebSocket implementation over TLS.
if (typeof WebSocket !== 'undefined') {
  neonConfig.webSocketConstructor = WebSocket;
}
neonConfig.poolQueryViaFetch = true;

const globalForPrisma = globalThis as unknown as {
  prismaClient?: PrismaClient;
  prismaConnectionString?: string;
};

function createNeonPrismaClient(connectionString: string): PrismaClient {
  const adapter = new PrismaNeon({ connectionString });
  return new PrismaClient({ adapter });
}

/**
 * Getter that reads runtime DATABASE_URL (including Cloudflare Worker secrets)
 * and instantiates PrismaClient with the Neon serverless adapter.
 */
export function getPrisma(): PrismaClient | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  const connectionString = process.env.DATABASE_URL || getEnv().DATABASE_URL;
  if (!connectionString || !connectionString.startsWith('postgres')) {
    return null;
  }

  // In local dev, reuse client across hot reloads as long as DATABASE_URL is unchanged.
  // In Cloudflare Workers production, avoid reusing I/O state across requests if secrets rotate,
  // while still supporting lazy runtime instantiation.
  if (process.env.NODE_ENV !== 'production') {
    if (
      globalForPrisma.prismaClient &&
      globalForPrisma.prismaConnectionString === connectionString
    ) {
      return globalForPrisma.prismaClient;
    }
    const client = createNeonPrismaClient(connectionString);
    globalForPrisma.prismaClient = client;
    globalForPrisma.prismaConnectionString = connectionString;
    return client;
  }

  return createNeonPrismaClient(connectionString);
}

/**
 * Lazy singleton Proxy that resolves PrismaNeon dynamically via getPrisma()
 * so runtime Cloudflare Worker secrets are read on access rather than at import time.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrisma();
    if (!client) {
      throw new Error(
        'Database connection unavailable: DATABASE_URL is not configured in the runtime environment.'
      );
    }
    const value = Reflect.get(client, prop, receiver);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
