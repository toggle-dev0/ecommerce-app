import { buildSessionCookieHeader, signSessionToken } from '@/lib/auth';
import { checkMutationOrigin, formatZodIssue, jsonError } from '@/lib/http';
import { registerCustomer } from '@/lib/store-data';
import { registerSchema } from '@/lib/types';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const user = await registerCustomer(parsed.data);
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({ user }, { status: 201 });
    response.headers.set('Set-Cookie', buildSessionCookieHeader(token, request));
    return response;
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes('already exists')
        ? err.message
        : 'Unable to create customer account.';
    return jsonError(message, 400);
  }
}
