import { buildSessionCookieHeader, signSessionToken } from '@/lib/auth';
import { checkMutationOrigin, formatZodIssue, jsonError } from '@/lib/http';
import { claimInitialAdmin } from '@/lib/store-data';
import { adminClaimSchema } from '@/lib/types';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  try {
    const body = await request.json();
    const parsed = adminClaimSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const user = await claimInitialAdmin(parsed.data);
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({ user }, { status: 201 });
    response.headers.set('Set-Cookie', buildSessionCookieHeader(token, request));
    return response;
  } catch (err) {
    const msg =
      err instanceof Error &&
      (msgAllowed(err.message))
        ? err.message
        : 'Admin bootstrap is unavailable.';
    return jsonError(msg, 403);
  }
}

function msgAllowed(m: string): boolean {
  return (
    m.includes('already been claimed') ||
    m.includes('managed via environment')
  );
}
