import { jsonError, jsonOk } from '@/lib/http';
import { listOrdersForCustomer, requireCustomer } from '@/lib/store-data';

export async function GET(request: Request) {
  const auth = await requireCustomer(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const orders = await listOrdersForCustomer(auth.user.id);
    return jsonOk({ orders });
  } catch {
    return jsonError('Unable to load order history.', 500);
  }
}
