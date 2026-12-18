import { buildClearSessionCookieHeader } from '@/lib/auth';
import { checkMutationOrigin } from '@/lib/http';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.headers.set('Set-Cookie', buildClearSessionCookieHeader(request));
  return response;
}
