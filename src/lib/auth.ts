import { cookies } from 'next/headers';
import { getEnv, isNeonAuthConfigured } from './env';
import type { PublicUser, UserRole } from './types';

export const SESSION_COOKIE_NAME = 'kora_session';

interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  exp: number;
}

const globalForAuth = globalThis as unknown as {
  ephemeralSessionSecret?: string;
};

function getSigningSecret(): string {
  const env = getEnv();
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) {
    return env.SESSION_SECRET;
  }
  if (!globalForAuth.ephemeralSessionSecret) {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    globalForAuth.ephemeralSessionSecret = Array.from(bytes, (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
  }
  return globalForAuth.ephemeralSessionSecret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSessionToken(payload: Omit<SessionPayload, 'exp'>): Promise<string> {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(fullPayload)));
  const key = await importHmacKey(getSigningSecret());
  const sigBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  const signature = toBase64Url(new Uint8Array(sigBuffer));
  return `${encoded}.${signature}`;
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const key = await importHmacKey(getSigningSecret());
    const sigBytes = fromBase64Url(sig);
    const sigArray = new Uint8Array(sigBytes.buffer.slice(0)) as unknown as BufferSource;
    const isValid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigArray,
      new TextEncoder().encode(encoded)
    );
    if (!isValid) return null;

    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const parsed = JSON.parse(json) as SessionPayload;
    if (!parsed.userId || !parsed.email || !parsed.role || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2$${toBase64Url(salt)}$${toBase64Url(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const salt = fromBase64Url(parts[1]);
  const expected = fromBase64Url(parts[2]);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltSource = new Uint8Array(salt.buffer.slice(0)) as unknown as BufferSource;
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  const actual = new Uint8Array(bits);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) {
    diff |= actual[i] ^ expected[i];
  }
  return diff === 0;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

export function buildSessionCookieHeader(token: string, request?: Request): string {
  const proto = request?.headers.get('x-forwarded-proto') || '';
  const isHttps = proto === 'https' || request?.url.startsWith('https://');
  const maxAge = 60 * 60 * 24 * 7;
  if (isHttps) {
    return `${SESSION_COOKIE_NAME}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
}

export function buildClearSessionCookieHeader(request?: Request): string {
  const proto = request?.headers.get('x-forwarded-proto') || '';
  const isHttps = proto === 'https' || request?.url.startsWith('https://');
  if (isHttps) {
    return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
}

export async function verifyNeonManagedAuthSession(cookieHeader: string): Promise<{
  authUserId: string;
  email: string;
  name: string;
} | null> {
  if (!isNeonAuthConfigured() || !cookieHeader) return null;
  const { NEON_AUTH_BASE_URL } = getEnv();
  try {
    const res = await fetch(`${NEON_AUTH_BASE_URL.replace(/\/$/, '')}/get-session`, {
      method: 'GET',
      headers: {
        cookie: cookieHeader,
        accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      user?: { id?: string; email?: string; name?: string };
    };
    if (!data?.user?.id || !data?.user?.email) return null;
    return {
      authUserId: data.user.id,
      email: data.user.email,
      name: data.user.name || data.user.email.split('@')[0],
    };
  } catch {
    return null;
  }
}

export async function readCookieSessionPayload(request?: Request): Promise<SessionPayload | null> {
  let token: string | undefined;

  if (request) {
    const authHeader = request.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
    if (!token) {
      const cookieStr = request.headers.get('cookie') || '';
      const match = cookieStr
        .split(';')
        .map((c) => c.trim())
        .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
      if (match) {
        token = match.slice(SESSION_COOKIE_NAME.length + 1);
      }
    }
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!token) return null;
  return verifySessionToken(token);
}

export function isSameOriginMutationAllowed(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const allowedHosts = new Set<string>();
    const forwardedHost = request.headers.get('x-forwarded-host');
    const host = request.headers.get('host');
    if (forwardedHost) allowedHosts.add(forwardedHost.toLowerCase());
    if (host) allowedHosts.add(host.toLowerCase());

    const env = getEnv();
    for (const urlStr of [env.APP_URL, env.NEXT_PUBLIC_APP_URL]) {
      if (urlStr) {
        try {
          allowedHosts.add(new URL(urlStr).host.toLowerCase());
        } catch {
          // ignore malformed env URL
        }
      }
    }

    if (allowedHosts.size === 0) return true;
    return allowedHosts.has(originHost);
  } catch {
    return false;
  }
}

export type AuthGuardResult =
  | { ok: true; user: PublicUser }
  | { ok: false; status: 401 | 403; error: string };
