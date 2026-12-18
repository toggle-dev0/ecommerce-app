import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import { moderateReview, requireAdmin } from '@/lib/store-data';
import { reviewModerationSchema } from '@/lib/types';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const auth = await requireAdmin(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = reviewModerationSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    await moderateReview(id, { isHidden: parsed.data.isHidden });
    return jsonOk({ ok: true });
  } catch {
    return jsonError('Unable to moderate review.', 400);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const auth = await requireAdmin(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const { id } = await context.params;
    await moderateReview(id, { delete: true });
    return jsonOk({ ok: true });
  } catch {
    return jsonError('Unable to delete review.', 400);
  }
}
