import { jsonError, jsonOk } from '@/lib/http';
import { getStoreSettings, listCategories, listProducts } from '@/lib/store-data';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const category = url.searchParams.get('category') || undefined;
    const search = url.searchParams.get('search') || undefined;
    const sort = url.searchParams.get('sort') || 'featured';

    const [categories, products, settings] = await Promise.all([
      listCategories(),
      listProducts({ category, search, sort }),
      getStoreSettings(),
    ]);

    return jsonOk({ categories, products, settings });
  } catch {
    return jsonError('Unable to load storefront catalog.', 500);
  }
}
