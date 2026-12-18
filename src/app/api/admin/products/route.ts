import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import { createProduct, requireAdmin } from '@/lib/store-data';
import { productInputSchema } from '@/lib/types';

export async function POST(request: Request) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const auth = await requireAdmin(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const body = await request.json();
    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const product = await createProduct(parsed.data);
    return jsonOk({ product }, 201);
  } catch (err) {
    const msg =
      err instanceof Error &&
      (err.message.includes('slug') || err.message.includes('Category'))
        ? err.message
        : 'Unable to create product.';
    return jsonError(msg, 400);
  }
}
