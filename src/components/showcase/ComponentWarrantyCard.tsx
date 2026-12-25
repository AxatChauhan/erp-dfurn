'use client';

import React from 'react';
import Image from 'next/image';
import { ShieldCheck } from 'lucide-react';
import { D2C_MEDIA } from './d2cMediaManifest';

/**
 * Clear per-part warranty coverage backed by Order ID and GST invoice.
 */
export function ComponentWarrantyCard({
  isOutdoor = false,
  compact = false,
}: {
  isOutdoor?: boolean;
  compact?: boolean;
}) {
  const coverage = isOutdoor
    ? [
        { years: '5 Years', part: 'Rust-Proof Aluminum Frame & Welds' },
        { years: '3 Years', part: 'Sun-Safe Outdoor Cord & Quick-Dry Foam' },
        { years: '1 Year', part: 'Outdoor Seams, Zippers & Powder Coat' },
      ]
    : [
        { years: '5 Years', part: 'Solid Wood Frame & Modular Brackets' },
        { years: '3 Years', part: 'Multi-Layer High-Resilience Seat Foam' },
        { years: '1 Year', part: 'Upholstery Seams, Piping & Zippers' },
      ];

  return (
    <div
      data-testid="d2c-warranty-card"
      className={`rounded-2xl bg-white border border-[#e6e3dd] overflow-hidden grid grid-cols-1 ${
        compact ? 'lg:grid-cols-12' : 'lg:grid-cols-12'
      }`}
    >
      <div className="lg:col-span-8 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#27AE60]" aria-hidden="true" />
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#141311] font-semibold">
              Clear Part-by-Part Warranty
            </span>
          </div>
          <span className="text-[11px] text-[#726d64]">
            14-point check before shipping
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {coverage.map((item) => (
            <div
              key={item.part}
              className="rounded-xl bg-[#FAF8F5] border border-[#e6e3dd] p-3.5 space-y-1"
            >
              <p className="text-[16px] font-semibold tracking-[-0.02em] text-[#141311]">
                {item.years}
              </p>
              <p className="text-[12px] leading-snug text-[#4b4842]">{item.part}</p>
            </div>
          ))}
        </div>

        <p className="text-[12px] leading-relaxed text-[#5c564d]">
          Every made-to-order piece is checked at our Ahmedabad or Pithampur workshop before packing and is covered directly under your Order ID and GST tax invoice.
        </p>
      </div>

      <div className="lg:col-span-4 relative min-h-[180px] bg-[#141311] border-t lg:border-t-0 lg:border-l border-[#e6e3dd]">
        <Image
          src={D2C_MEDIA.journey[5]}
          alt="D'furn crew setting up and checking finished furniture inside a customer home"
          fill
          sizes="(min-width: 1024px) 28vw, 100vw"
          className="object-cover"
        />
        <div className="absolute inset-x-3 bottom-3 px-3 py-1.5 rounded-full bg-white/95 border border-[#e6e3dd] text-[10.5px] font-medium text-[#141311] inline-flex items-center justify-between gap-2 shadow-xs">
          <span>Invoice &amp; Order ID Backed</span>
          <span className="text-[#27AE60] font-semibold">Verified</span>
        </div>
      </div>
    </div>
  );
}
