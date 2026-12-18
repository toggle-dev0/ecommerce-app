'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Minus, Plus, Star, Trash2 } from 'lucide-react';
import { ProductVisual } from './ProductVisual';
import { useStore } from './StoreProvider';
import { formatNgn, type ProductDTO, type ReviewDTO } from '@/lib/types';

interface ProductDetailClientProps {
  product: ProductDTO;
  initialReviews: ReviewDTO[];
}

export function ProductDetailClient({
  product: initialProduct,
  initialReviews,
}: ProductDetailClientProps) {
  const { user, addToCart, settings } = useStore();
  const [product, setProduct] = useState(initialProduct);
  const [reviews, setReviews] = useState<ReviewDTO[]>(initialReviews);
  const [quantity, setQuantity] = useState(1);

  const existingOwnReview = useMemo(
    () => (user ? reviews.find((r) => r.userId === user.id) : undefined),
    [reviews, user]
  );

  const [rating, setRating] = useState<number>(existingOwnReview?.rating ?? 5);
  const [comment, setComment] = useState<string>(existingOwnReview?.comment ?? '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (existingOwnReview) {
      setRating(existingOwnReview.rating);
      setComment(existingOwnReview.comment);
    }
  }, [existingOwnReview]);
  const [reviewMessage, setReviewMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const outOfStock = product.stock <= 0;

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setReviewMessage(null);
    try {
      const res = await fetch(`/api/products/${product.slug}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating, comment }),
      });
      const data = (await res.json()) as {
        error?: string;
        reviews?: ReviewDTO[];
        ratingAvg?: number;
        reviewCount?: number;
      };
      if (!res.ok) {
        setReviewMessage({
          type: 'error',
          text: data.error || 'Could not publish review.',
        });
        return;
      }
      if (data.reviews) setReviews(data.reviews);
      setProduct((prev) => ({
        ...prev,
        ratingAvg: data.ratingAvg ?? prev.ratingAvg,
        reviewCount: data.reviewCount ?? prev.reviewCount,
      }));
      setReviewMessage({
        type: 'success',
        text: existingOwnReview ? 'Your review has been updated.' : 'Thank you for sharing your review.',
      });
    } catch {
      setReviewMessage({ type: 'error', text: 'Network error while saving review.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteOwnReview() {
    setSubmitting(true);
    setReviewMessage(null);
    try {
      const res = await fetch(`/api/products/${product.slug}/reviews`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as {
        error?: string;
        reviews?: ReviewDTO[];
        ratingAvg?: number;
        reviewCount?: number;
      };
      if (!res.ok) {
        setReviewMessage({
          type: 'error',
          text: data.error || 'Could not delete review.',
        });
        return;
      }
      if (data.reviews) setReviews(data.reviews);
      setProduct((prev) => ({
        ...prev,
        ratingAvg: data.ratingAvg ?? 0,
        reviewCount: data.reviewCount ?? 0,
      }));
      setComment('');
      setRating(5);
      setReviewMessage({ type: 'success', text: 'Your review was removed.' });
    } catch {
      setReviewMessage({ type: 'error', text: 'Unable to delete review.' });
    } finally {
      setSubmitting(false);
    }
  }

  const starDistribution = useMemo(() => {
    const counts = [5, 4, 3, 2, 1].map((stars) => {
      const count = reviews.filter((r) => r.rating === stars).length;
      const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
      return { stars, count, pct };
    });
    return counts;
  }, [reviews]);

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-16">
      <nav className="text-xs text-[#5A635B] flex items-center gap-2">
        <Link href="/" className="hover:text-[#1C241E]">
          Shop
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={`/?category=${product.category.slug}#catalog`}
          className="hover:text-[#1C241E]"
        >
          {product.category.name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#1C241E]">{product.name}</span>
      </nav>

      {/* Contiguous Purchase Module */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-6 lg:sticky lg:top-28">
          <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E2DFD7] bg-[#EFECE4]">
            <ProductVisual
              imageUrl={product.imageUrl}
              name={product.name}
              volume={product.volume}
            />
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6 bg-white border border-[#E2DFD7] rounded-lg p-7">
          <div className="space-y-2 border-b border-[#E2DFD7] pb-5">
            <p className="text-xs text-[#5A635B]">
              {product.category.name} <span aria-hidden="true">·</span> {product.volume}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C241E] leading-tight text-balance">
              {product.name}
            </h1>
            <p className="text-sm text-[#5A635B]">{product.subtitle}</p>

            <div className="pt-3 flex items-center justify-between gap-4">
              <span className="text-2xl font-mono-num font-medium text-[#1C241E]">
                {formatNgn(product.priceNgn, settings.currency)}
              </span>

              <div className="flex items-center gap-1.5 text-xs text-[#5A635B]">
                <Star
                  className={`w-4 h-4 ${
                    product.reviewCount > 0
                      ? 'fill-[#2F4F3E] text-[#2F4F3E]'
                      : 'text-[#C8C3B6]'
                  }`}
                />
                <span className="tabular-nums font-medium text-[#1C241E]">
                  {product.reviewCount > 0 ? product.ratingAvg.toFixed(1) : 'No ratings yet'}
                </span>
                {product.reviewCount > 0 && (
                  <span className="tabular-nums">({product.reviewCount} reviews)</span>
                )}
              </div>
            </div>
          </div>

          <p className="text-sm text-[#1C241E] leading-relaxed">{product.description}</p>

          {/* Availability & Purchase CTA */}
          <div className="space-y-4 pt-2">
            <p className="text-xs font-medium">
              {outOfStock ? (
                <span className="text-[#DC2626]">Currently out of stock</span>
              ) : product.stock <= product.lowStockThreshold ? (
                <span className="text-[#D97706]">
                  Low stock — {product.stock} remaining
                </span>
              ) : (
                <span className="text-[#16A34A]">
                  In stock ({product.stock} available)
                </span>
              )}
            </p>

            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#E2DFD7] bg-[#F9F8F5] rounded-md">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={outOfStock || quantity <= 1}
                  aria-label="Decrease quantity"
                  className="px-3.5 py-2.5 text-[#5A635B] hover:text-[#1C241E] disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 text-sm font-mono-num text-[#1C241E]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={outOfStock || quantity >= product.stock}
                  aria-label="Increase quantity"
                  className="px-3.5 py-2.5 text-[#5A635B] hover:text-[#1C241E] disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product, quantity)}
                className="flex-1 py-3 px-6 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] disabled:bg-[#D5D1C7] disabled:text-[#5A635B] transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                {outOfStock ? 'Sold Out' : 'Add to Bag'}
              </button>
            </div>
          </div>

          {/* Formulation Notes */}
          <div className="pt-5 border-t border-[#E2DFD7] grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
            <div>
              <p className="text-xs font-semibold text-[#1C241E] mb-1">Key Ingredients</p>
              <p className="text-xs text-[#5A635B] leading-relaxed">
                {product.keyIngredients}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#1C241E] mb-1">Skin Type Notes</p>
              <p className="text-xs text-[#5A635B] leading-relaxed">{product.skinTypes}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Customer Reviews & Ratings Section */}
      <section id="reviews" className="border-t border-[#E2DFD7] pt-14 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-4 space-y-6">
          <div>
            <p className="text-xs text-[#5A635B]">Customer Feedback</p>
            <h2 className="font-display text-3xl font-semibold text-[#1C241E] mt-1">
              Reviews & Ratings
            </h2>
          </div>

          <div className="p-6 bg-white border border-[#E2DFD7] rounded-lg space-y-4">
            <div className="flex items-baseline gap-3">
              <span className="font-mono-num text-4xl font-semibold text-[#1C241E]">
                {product.reviewCount > 0 ? product.ratingAvg.toFixed(1) : '0.0'}
              </span>
              <span className="text-xs text-[#5A635B]">
                out of 5 · {product.reviewCount} {product.reviewCount === 1 ? 'review' : 'reviews'}
              </span>
            </div>

            <div className="space-y-2">
              {starDistribution.map((row) => (
                <div key={row.stars} className="flex items-center gap-3 text-xs">
                  <span className="w-10 text-[#5A635B] tabular-nums">{row.stars} star</span>
                  <div className="flex-1 h-2 bg-[#F1EFE9] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#2F4F3E]"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[#5A635B] tabular-nums">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Authenticated Customer Review Form */}
          <div className="p-6 bg-white border border-[#E2DFD7] rounded-lg space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#1C241E]">
              {existingOwnReview ? 'Update Your Review' : 'Write a Review'}
            </h3>

            {!user ? (
              <div className="space-y-3 text-sm text-[#5A635B]">
                <p>
                  Sign in with your customer account to rate this formulation and share your experience.
                </p>
                <Link
                  href="/account"
                  className="inline-flex items-center px-4 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors"
                >
                  Sign In to Review
                </Link>
              </div>
            ) : user.role !== 'CUSTOMER' ? (
              <p className="text-xs text-[#5A635B]">
                Vendor accounts moderate reviews in the Admin Console. Switch to a customer account to submit product reviews.
              </p>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                    Star Rating
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating(value)}
                        aria-label={`Rate ${value} out of 5 stars`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            value <= rating
                              ? 'fill-[#2F4F3E] text-[#2F4F3E]'
                              : 'text-[#C8C3B6]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-medium text-[#1C241E] mb-1.5"
                  >
                    Your Experience
                  </label>
                  <textarea
                    id="review-comment"
                    rows={4}
                    required
                    minLength={8}
                    maxLength={1000}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how this formulation feels on your skin type..."
                    className="w-full px-3 py-2 text-sm bg-[#F9F8F5] border border-[#E2DFD7] rounded-md text-[#1C241E] focus:outline-none focus:border-[#2F4F3E]"
                  />
                </div>

                {reviewMessage && (
                  <p
                    className={`text-xs ${
                      reviewMessage.type === 'error'
                        ? 'text-[#DC2626]'
                        : 'text-[#16A34A]'
                    }`}
                  >
                    {reviewMessage.text}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Saving...'
                      : existingOwnReview
                        ? 'Update Review'
                        : 'Submit Review'}
                  </button>

                  {existingOwnReview && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleDeleteOwnReview}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#DC2626]/5 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Review List — Strictly plain-text rendered via React JSX text binding */}
        <div className="lg:col-span-8 space-y-4">
          {reviews.length === 0 ? (
            <div className="p-10 bg-white border border-[#E2DFD7] rounded-lg text-center space-y-2">
              <p className="font-display text-2xl text-[#1C241E]">No reviews yet</p>
              <p className="text-sm text-[#5A635B]">
                Be the first customer to share feedback on {product.name}.
              </p>
            </div>
          ) : (
            reviews.map((rev) => (
              <article
                key={rev.id}
                className="p-6 bg-white border border-[#E2DFD7] rounded-lg space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-[#1C241E]">{rev.authorName}</span>
                    {rev.isVerifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#2F4F3E]">
                        <Check className="w-3.5 h-3.5" />
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#5A635B] tabular-nums">
                    {new Date(rev.createdAt).toLocaleDateString('en-NG', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-1" aria-label={`${rev.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-3.5 h-3.5 ${
                        star <= rev.rating
                          ? 'fill-[#2F4F3E] text-[#2F4F3E]'
                          : 'text-[#D6D1C4]'
                      }`}
                    />
                  ))}
                </div>

                <p className="text-sm text-[#1C241E] leading-relaxed whitespace-pre-line">
                  {rev.comment}
                </p>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
