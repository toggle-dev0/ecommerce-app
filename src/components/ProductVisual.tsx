'use client';

import React, { useState } from 'react';

interface ProductVisualProps {
  imageUrl: string;
  name: string;
  volume?: string;
  className?: string;
}

export function ProductVisual({
  imageUrl,
  name,
  volume = '',
  className = '',
}: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (imageUrl.startsWith('svg:') || imgError || !imageUrl) {
    return (
      <div
        className={`relative w-full h-full flex items-center justify-center bg-[#EFECE4] overflow-hidden select-none ${className}`}
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(circle at 30% 25%, #F8F6F0 0%, #EAE6DA 65%, #DFDAD0 100%)',
          }}
        />
        <svg
          viewBox="0 0 240 180"
          className="relative w-44 h-36 text-[#2F4F3E]"
          fill="none"
          aria-hidden="true"
        >
          {/* Travertine stone pedestal */}
          <rect x="44" y="138" width="152" height="16" rx="2" fill="#D9D3C5" />
          <rect x="44" y="138" width="152" height="3" fill="#E6E1D5" />
          {/* Botanical bottle silhouette */}
          <rect x="98" y="34" width="44" height="14" rx="2" fill="#2F4F3E" />
          <rect x="108" y="24" width="24" height="10" rx="2" fill="#4A6B57" />
          <path
            d="M88 60C88 53 94 48 102 48H138C146 48 152 53 152 60V132C152 135.5 149.5 138 146 138H94C90.5 138 88 135.5 88 132V60Z"
            fill="#FAF8F3"
            stroke="#C9C3B4"
            strokeWidth="1.5"
          />
          {/* Apothecary paper label */}
          <rect
            x="96"
            y="72"
            width="48"
            height="46"
            rx="1"
            fill="#F3F0E8"
            stroke="#D6D0C3"
            strokeWidth="1"
          />
          <line x1="104" y1="86" x2="136" y2="86" stroke="#2F4F3E" strokeWidth="1.5" />
          <line x1="108" y1="95" x2="132" y2="95" stroke="#5A635B" strokeWidth="1" />
          <line x1="112" y1="104" x2="128" y2="104" stroke="#5A635B" strokeWidth="1" />
        </svg>
        <span className="sr-only">
          {name} {volume}
        </span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
