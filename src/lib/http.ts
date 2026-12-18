import { NextResponse } from 'next/server';
import type { ZodError } from 'zod';
import { isSameOriginMutationAllowed } from './auth';

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function formatZodIssue(error: ZodError): string {
  const first = error.issues[0];
  return first?.message || 'Invalid request payload.';
}

export function checkMutationOrigin(request: Request): NextResponse | null {
  if (!isSameOriginMutationAllowed(request)) {
    return jsonError('Cross-origin mutation blocked.', 403);
  }
  return null;
}
