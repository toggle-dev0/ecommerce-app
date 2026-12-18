import { jsonError, jsonOk } from '@/lib/http';
import {
  getAdminOverviewMetrics,
  listAllOrdersForAdmin,
  listAllReviewsForAdmin,
  listCategories,
  listProducts,
  requireAdmin,
} from '@/lib/store-data';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const [overview, categories, products, orders, reviews] = await Promise.all([
      getAdminOverviewMetrics(),
      listCategories(),
      listProducts({ includeArchived: true }),
      listAllOrdersForAdmin(),
      listAllReviewsForAdmin(),
    ]);

    return jsonOk({
      overview,
      categories,
      products,
      orders,
      reviews,
    });
  } catch {
    return jsonError('Unable to load vendor dashboard.', 500);
  }
}
