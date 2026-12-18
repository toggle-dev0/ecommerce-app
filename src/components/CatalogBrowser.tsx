'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search, Star } from 'lucide-react';
import { ProductVisual } from './ProductVisual';
import { useStore } from './StoreProvider';
import { formatNgn, type CategoryDTO, type ProductDTO } from '@/lib/types';

interface CatalogBrowserProps {
  categories: CategoryDTO[];
  initialProducts: ProductDTO[];
}

export function CatalogBrowser({
  categories,
  initialProducts,
}: CatalogBrowserProps) {
  const searchParams = useSearchParams();
  const { addToCart, settings } = useStore();

  const urlCategory = searchParams.get('category') || 'all';
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');

  useEffect(() => {
    setSelectedCategory(urlCategory || 'all');
  }, [urlCategory]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = initialProducts.filter((product) => {
      if (selectedCategory !== 'all' && product.category.slug !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.subtitle.toLowerCase().includes(q) ||
        product.keyIngredients.toLowerCase().includes(q) ||
        product.skinTypes.toLowerCase().includes(q) ||
        product.category.name.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.priceNgn - b.priceNgn;
        case 'price-desc':
          return b.priceNgn - a.priceNgn;
        case 'rating':
          return b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount;
        case 'featured':
        default:
          return Number(b.isFeatured) - Number(a.isFeatured) || b.ratingAvg - a.ratingAvg;
      }
    });
  }, [initialProducts, selectedCategory, searchQuery, sortBy]);

  return (
    <section id="catalog" className="max-w-7xl mx-auto px-6 pt-16 pb-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2DFD7]">
        <div>
          <p className="text-xs font-medium text-[#5A635B] tracking-wide">
            Apothecary Collection
          </p>
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#1C241E] mt-1">
            Botanical Formulations
          </h2>
        </div>

        {/* Interactive filter controls: segmented category tabs + search + sort */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5A635B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ingredients or products..."
              aria-label="Search formulations"
              className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm bg-white border border-[#E2DFD7] rounded-md text-[#1C241E] placeholder:text-[#5A635B]/70 focus:outline-none focus:border-[#2F4F3E]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort products"
            className="px-3 py-2 text-sm bg-white border border-[#E2DFD7] rounded-md text-[#1C241E] focus:outline-none focus:border-[#2F4F3E] cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      {/* Category Filter Segmented Control */}
      <div className="flex flex-wrap items-center gap-1.5 py-6">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1EFE9] rounded-lg border border-[#E2DFD7]">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-white text-[#1C241E] shadow-xs'
                : 'text-[#5A635B] hover:text-[#1C241E]'
            }`}
          >
            All ({initialProducts.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'bg-white text-[#1C241E] shadow-xs'
                  : 'text-[#5A635B] hover:text-[#1C241E]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#E2DFD7] rounded-lg space-y-3">
          <p className="font-display text-2xl text-[#1C241E]">
            No formulations match your current filters
          </p>
          <p className="text-sm text-[#5A635B]">
            Try clearing your search term or switching back to all skincare categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
              setSortBy('featured');
            }}
            className="inline-flex items-center px-5 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredProducts.map((product) => {
            const outOfStock = product.stock <= 0;
            const lowStock = !outOfStock && product.stock <= product.lowStockThreshold;

            return (
              <article
                key={product.id}
                className="group bg-white border border-[#E2DFD7] rounded-lg overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
              >
                <Link
                  href={`/products/${product.slug}`}
                  className="block aspect-[4/3] bg-[#EFECE4] overflow-hidden border-b border-[#E2DFD7]"
                >
                  <ProductVisual
                    imageUrl={product.imageUrl}
                    name={product.name}
                    volume={product.volume}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </Link>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    {/* Unboxed zero-pill metadata */}
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5A635B]">
                      <span>
                        {product.category.name} <span aria-hidden="true">·</span> {product.volume}
                      </span>
                      {outOfStock ? (
                        <span className="text-[#DC2626] font-medium">Out of Stock</span>
                      ) : lowStock ? (
                        <span className="text-[#D97706] font-medium">
                          Only {product.stock} left
                        </span>
                      ) : null}
                    </div>

                    <Link
                      href={`/products/${product.slug}`}
                      className="block font-display text-xl font-semibold text-[#1C241E] group-hover:text-[#2F4F3E] transition-colors leading-snug"
                    >
                      {product.name}
                    </Link>

                    <p className="text-sm text-[#5A635B] line-clamp-2 leading-relaxed">
                      {product.subtitle}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2DFD7] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-base font-mono-num font-medium text-[#1C241E]">
                        {formatNgn(product.priceNgn, settings.currency)}
                      </p>
                      <div className="flex items-center gap-1 text-xs text-[#5A635B] mt-0.5">
                        <Star
                          className={`w-3.5 h-3.5 ${
                            product.reviewCount > 0
                              ? 'fill-[#2F4F3E] text-[#2F4F3E]'
                              : 'text-[#C8C3B6]'
                          }`}
                        />
                        <span className="tabular-nums">
                          {product.reviewCount > 0
                            ? `${product.ratingAvg.toFixed(1)} (${product.reviewCount})`
                            : 'New formulation'}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => addToCart(product, 1)}
                      className="px-4 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] disabled:bg-[#D5D1C7] disabled:text-[#5A635B] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {outOfStock ? 'Sold Out' : 'Add to Bag'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
