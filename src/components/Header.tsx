'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useStore } from './StoreProvider';

export function Header() {
  const { settings, cartCount, setDrawerOpen, user } = useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const showAnnouncement =
    settings.announcementActive && settings.announcementText && !bannerDismissed;

  return (
    <div className="sticky top-0 z-40">
      {showAnnouncement && (
        <div className="h-9 bg-[#2F4F3E] text-[#F9F8F5] px-4 flex items-center justify-center relative text-xs">
          <p className="truncate pr-8">{settings.announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-[#F9F8F5]/80 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-[#F9F8F5]/95 backdrop-blur-sm border-b border-[#E2DFD7]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <Link
            href="/"
            className="font-display text-2xl font-semibold tracking-tight text-[#1C241E] whitespace-nowrap shrink-0"
          >
            {settings.storeName}
          </Link>

          {/* Zone 2: 4–5 concise single-line navigation links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A635B]">
            <Link
              href="/#catalog"
              className="hover:text-[#1C241E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Shop All
            </Link>
            <Link
              href="/?category=cleansers#catalog"
              className="hover:text-[#1C241E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Cleansers
            </Link>
            <Link
              href="/?category=serums#catalog"
              className="hover:text-[#1C241E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Serums
            </Link>
            <Link
              href="/?category=creams#catalog"
              className="hover:text-[#1C241E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Creams
            </Link>
            <Link
              href={user?.role === 'ADMIN' ? '/admin' : '/account'}
              className="hover:text-[#1C241E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {user?.role === 'ADMIN' ? 'Vendor Console' : 'Account'}
            </Link>
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="px-4 py-2 text-xs font-medium bg-[#2F4F3E] text-white rounded-md hover:bg-[#3D634F] transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono-num"
            >
              Bag ({cartCount})
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}
