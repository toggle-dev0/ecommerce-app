import React from 'react';
import { notFound } from 'next/navigation';
import { ProductDetailClient } from '@/components/ProductDetailClient';
import { getProductBySlug, listReviewsForProduct } from '@/lib/store-data';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const reviews = await listReviewsForProduct(product.id);
  return <ProductDetailClient product={product} initialReviews={reviews} />;
}
