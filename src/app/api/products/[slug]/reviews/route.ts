import { checkMutationOrigin, formatZodIssue, jsonError, jsonOk } from '@/lib/http';
import {
  deleteOwnReview,
  getProductBySlug,
  listReviewsForProduct,
  requireCustomer,
  upsertCustomerReview,
} from '@/lib/store-data';
import { reviewInputSchema } from '@/lib/types';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug);
    if (!product) {
      return jsonError('Product not found.', 404);
    }
    const reviews = await listReviewsForProduct(product.id);
    return jsonOk({
      reviews,
      ratingAvg: product.ratingAvg,
      reviewCount: product.reviewCount,
    });
  } catch {
    return jsonError('Unable to load product reviews.', 500);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const auth = await requireCustomer(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug);
    if (!product) {
      return jsonError('Product not found.', 404);
    }

    const body = await request.json();
    const parsed = reviewInputSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodIssue(parsed.error), 400);
    }

    const review = await upsertCustomerReview({
      productId: product.id,
      userId: auth.user.id,
      userName: auth.user.name,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });

    const updatedProduct = await getProductBySlug(slug);
    const reviews = await listReviewsForProduct(product.id);

    return jsonOk(
      {
        review,
        reviews,
        ratingAvg: updatedProduct?.ratingAvg ?? product.ratingAvg,
        reviewCount: updatedProduct?.reviewCount ?? product.reviewCount,
      },
      201
    );
  } catch {
    return jsonError('Unable to save review.', 500);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const originBlock = checkMutationOrigin(request);
  if (originBlock) return originBlock;

  const auth = await requireCustomer(request);
  if (!auth.ok) return jsonError(auth.error, auth.status);

  try {
    const { slug } = await context.params;
    const product = await getProductBySlug(slug);
    if (!product) {
      return jsonError('Product not found.', 404);
    }

    await deleteOwnReview(product.id, auth.user.id);
    const updatedProduct = await getProductBySlug(slug);
    const reviews = await listReviewsForProduct(product.id);

    return jsonOk({
      reviews,
      ratingAvg: updatedProduct?.ratingAvg ?? 0,
      reviewCount: updatedProduct?.reviewCount ?? 0,
    });
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes('not found')
        ? err.message
        : 'Unable to delete review.';
    return jsonError(msg, 404);
  }
}
