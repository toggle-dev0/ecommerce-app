import { z } from 'zod';

const envSchema = z.object({
  APP_URL: z.string().url().optional().or(z.literal('')),
  NEXT_PUBLIC_APP_URL: z.string().url().optional().or(z.literal('')),
  NEXT_PUBLIC_STORE_CURRENCY: z.string().default('NGN'),
  DATABASE_URL: z.string().optional().default(''),
  DIRECT_URL: z.string().optional().default(''),
  NEON_AUTH_BASE_URL: z.string().optional().default(''),
  NEON_AUTH_COOKIE_SECRET: z.string().optional().default(''),
  NEXT_PUBLIC_NEON_AUTH_URL: z.string().optional().default(''),
  NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY: z.string().optional().default(''),
  PAYSTACK_SECRET_KEY: z.string().optional().default(''),
  ADMIN_EMAIL: z.string().email().optional().or(z.literal('')),
  ADMIN_PASSCODE: z.string().optional().default(''),
  SESSION_SECRET: z.string().optional().default(''),
});

export type AppEnv = z.infer<typeof envSchema>;

function readRuntimeVar(key: keyof AppEnv): string | undefined {
  const fromProcess = process.env[key];
  if (fromProcess !== undefined && fromProcess !== '') {
    return fromProcess;
  }

  // Fallback to Cloudflare Workers runtime binding/secret context if populated by OpenNext
  const cfContext = (
    globalThis as unknown as Record<symbol, { env?: Record<string, unknown> }>
  )[Symbol.for('__cloudflare-context__')];
  const fromCf = cfContext?.env?.[key];
  if (typeof fromCf === 'string' && fromCf !== '') {
    return fromCf;
  }

  return fromProcess;
}

export function getEnv(): AppEnv {
  const parsed = envSchema.safeParse({
    APP_URL: readRuntimeVar('APP_URL'),
    NEXT_PUBLIC_APP_URL: readRuntimeVar('NEXT_PUBLIC_APP_URL'),
    NEXT_PUBLIC_STORE_CURRENCY: readRuntimeVar('NEXT_PUBLIC_STORE_CURRENCY') || 'NGN',
    DATABASE_URL: readRuntimeVar('DATABASE_URL'),
    DIRECT_URL: readRuntimeVar('DIRECT_URL'),
    NEON_AUTH_BASE_URL: readRuntimeVar('NEON_AUTH_BASE_URL'),
    NEON_AUTH_COOKIE_SECRET: readRuntimeVar('NEON_AUTH_COOKIE_SECRET'),
    NEXT_PUBLIC_NEON_AUTH_URL: readRuntimeVar('NEXT_PUBLIC_NEON_AUTH_URL'),
    NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY: readRuntimeVar('NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY'),
    PAYSTACK_SECRET_KEY: readRuntimeVar('PAYSTACK_SECRET_KEY'),
    ADMIN_EMAIL: readRuntimeVar('ADMIN_EMAIL'),
    ADMIN_PASSCODE: readRuntimeVar('ADMIN_PASSCODE'),
    SESSION_SECRET: readRuntimeVar('SESSION_SECRET'),
  });

  if (!parsed.success) {
    return envSchema.parse({});
  }

  return parsed.data;
}

export function isDatabaseConfigured(): boolean {
  const { DATABASE_URL } = getEnv();
  return Boolean(DATABASE_URL && DATABASE_URL.startsWith('postgres'));
}

export function isNeonAuthConfigured(): boolean {
  const { NEON_AUTH_BASE_URL } = getEnv();
  return Boolean(NEON_AUTH_BASE_URL && NEON_AUTH_BASE_URL.startsWith('http'));
}

export function isPaystackConfigured(): boolean {
  const { PAYSTACK_SECRET_KEY } = getEnv();
  return Boolean(PAYSTACK_SECRET_KEY && PAYSTACK_SECRET_KEY.length > 10);
}

export function resolveAppBaseUrl(requestUrl?: string, headers?: Headers): string {
  const env = getEnv();
  if (headers) {
    const forwardedHost = headers.get('x-forwarded-host') || headers.get('host');
    const forwardedProto = headers.get('x-forwarded-proto') || 'https';
    if (forwardedHost) {
      return `${forwardedProto}://${forwardedHost}`;
    }
  }
  if (env.APP_URL) return env.APP_URL.replace(/\/$/, '');
  if (env.NEXT_PUBLIC_APP_URL) return env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  if (requestUrl) {
    try {
      return new URL(requestUrl).origin;
    } catch {
      return 'http://localhost:3000';
    }
  }
  return 'http://localhost:3000';
}
