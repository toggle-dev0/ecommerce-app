import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import { archiveOrDeleteProduct, requireAdmin, updateProduct } from '@/lib/store-data';
import { productInputSchema } from '@/lib/types';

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
    const parsed = productInputSchema.partial().safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const product = await updateProduct(id, parsed.data);
    return jsonOk({ product });
  } catch {
    return jsonError('Unable to update product.', 400);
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
    const result = await archiveOrDeleteProduct(id);
    return jsonOk({ ok: true, archived: result.archived });
  } catch {
    return jsonError('Unable to remove product.', 400);
  }
}
