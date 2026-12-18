'use client';

import React from 'react';
import Link from 'next/link';
import { useStore } from './StoreProvider';

export function Footer() {
  const { settings } = useStore();

  return (
    <footer className="border-t border-[#E2DFD7] bg-[#F1EFE9] mt-20">
      <div className="max-w-7xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-3 gap-10">
        <div className="space-y-3">
          <p className="font-display text-2xl font-semibold text-[#1C241E]">
            {settings.storeName}
          </p>
          <p className="text-sm text-[#5A635B] max-w-xs leading-relaxed">
            Small-batch botanical formulations balanced for barrier resilience, calm hydration, and daily luminosity.
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <p className="text-xs font-semibold text-[#1C241E]">Storefront</p>
          <div className="flex flex-col gap-2 text-[#5A635B]">
            <Link href="/#catalog" className="hover:text-[#1C241E] transition-colors">
              All Formulations
            </Link>
            <Link href="/account" className="hover:text-[#1C241E] transition-colors">
              Customer Account & Orders
            </Link>
            <Link href="/checkout" className="hover:text-[#1C241E] transition-colors">
              Checkout
            </Link>
          </div>
        </div>

        <div className="space-y-2.5 text-sm">
          <p className="text-xs font-semibold text-[#1C241E]">Operations & Concierge</p>
          <div className="flex flex-col gap-2 text-[#5A635B]">
            <a
              href={`mailto:${settings.contactEmail}`}
              className="hover:text-[#1C241E] transition-colors"
            >
              {settings.contactEmail}
            </a>
            <Link href="/admin" className="hover:text-[#1C241E] transition-colors">
              Vendor Admin Console
            </Link>
            <p className="text-xs text-[#5A635B] pt-2">
              © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
