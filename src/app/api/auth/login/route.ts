import { buildSessionCookieHeader, signSessionToken } from '@/lib/auth';
import { checkMutationOrigin, formatZodIssue, jsonError } from '@/lib/http';
import { authenticateWithPassword } from '@/lib/store-data';
import { loginSchema } from '@/lib/types';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const user = await authenticateWithPassword(parsed.data.email, parsed.data.password);
    if (!user) {
      return jsonError('Invalid email or password.', 401);
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({ user }, { status: 200 });
    response.headers.set('Set-Cookie', buildSessionCookieHeader(token, request));
    return response;
  } catch {
    return jsonError('Unable to sign in.', 500);
  }
}
