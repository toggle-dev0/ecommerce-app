import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import { requireAdmin, updateOrderFulfillmentStatus } from '@/lib/store-data';
import { orderStatusUpdateSchema } from '@/lib/types';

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
    const parsed = orderStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const order = await updateOrderFulfillmentStatus(id, parsed.data.fulfillmentStatus);
    return jsonOk({ order });
  } catch {
    return jsonError('Unable to update order fulfillment status.', 400);
  }
}
