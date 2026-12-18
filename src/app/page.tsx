import React, { Suspense } from 'react';
import Link from 'next/link';
import { CatalogBrowser } from '@/components/CatalogBrowser';
import { listCategories, listProducts } from '@/lib/store-data';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [categories, products] = await Promise.all([
    listCategories(),
    listProducts(),
  ]);

  return (
    <div>
      {/* Section 1: Split Botanical Apothecary Hero */}
      <section className="border-b border-[#E2DFD7] bg-[#F4F2EC]">
        <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <p className="text-xs font-medium text-[#5A635B]">
              Small-Batch Skincare · Dermatologically Balanced
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1C241E] leading-[1.08] tracking-tight text-balance">
              Calm, restorative skincare crafted from cold-pressed botanicals.
            </h1>
            <p className="text-base text-[#5A635B] leading-relaxed max-w-md">
              Formulated for barrier resilience and lasting luminosity in warm, humid climates—free from synthetic fragrance and harsh surfactants.
            </p>
            <div className="pt-2">
              <Link
                href="#catalog"
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors whitespace-nowrap"
              >
                Explore Formulations
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="aspect-[16/9] lg:h-full rounded-lg overflow-hidden border border-[#E2DFD7] bg-[#EAE6DC]">
              <img
                src="/images/hero_botanical_skincare_1797546924173.jpg"
                alt="Kora Botanicals apothecary skincare collection on travertine stone"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Filterable Skincare Catalog */}
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-6 py-16 text-sm text-[#5A635B]">
            Loading botanical formulations...
          </div>
        }
      >
        <CatalogBrowser categories={categories} initialProducts={products} />
      </Suspense>

      {/* Section 3: Concise Formulation Craftsmanship Strip */}
      <section className="max-w-7xl mx-auto px-6 pt-8 pb-6">
        <div className="border-t border-[#E2DFD7] pt-14 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#2F4F3E]">01. Ingredient Transparency</p>
            <h3 className="font-display text-2xl font-semibold text-[#1C241E]">
              Bioactive Botanical Potency
            </h3>
            <p className="text-sm text-[#5A635B] leading-relaxed">
              Every cleanser, serum, and cream pairs clinically measured actives like THD ascorbate and triple ceramides with cold-pressed plant lipids.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#2F4F3E]">02. Barrier First</p>
            <h3 className="font-display text-2xl font-semibold text-[#1C241E]">
              pH-Respecting Formulations
            </h3>
            <p className="text-sm text-[#5A635B] leading-relaxed">
              Balanced between pH 5.0 and 5.5 to maintain your skin’s acid mantle while soothing sensitivity and post-active irritation.
            </p>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#2F4F3E]">03. Direct Apothecary</p>
            <h3 className="font-display text-2xl font-semibold text-[#1C241E]">
              Freshly Poured in Small Batches
            </h3>
            <p className="text-sm text-[#5A635B] leading-relaxed">
              Housed in UV-filtering amber glass and ceramic vessels to preserve antioxidant efficacy from our studio to your shelf.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
