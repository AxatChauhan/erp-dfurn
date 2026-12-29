'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { ShowcaseNavbar } from '@/components/showcase/ShowcaseNavbar';
import { D2cFooter } from '@/components/showcase/D2cFooter';
import { useShowcase } from '@/components/showcase/ShowcaseContext';
import {
  FREE_DELIVERY_THRESHOLD_INR,
  STANDARD_DELIVERY_FEE_INR,
  computeQuoteBreakdown,
  formatInr,
} from '@/components/showcase/quotePricing';

export default function ShowcaseCartPage() {
  const { bagItems, updateBagQuantity, removeFromBag, siteConfig } = useShowcase();

  const breakdown = computeQuoteBreakdown(
    bagItems.map((item) =>
      item.kind === 'set'
        ? {
            numericPrice: item.setPrice,
            quantity: item.quantity,
            isSet: true,
            setSavingsPerUnit: item.individualPrice - item.setPrice,
          }
        : { numericPrice: item.product.numericPrice, quantity: item.quantity }
    )
  );
  const threshold = siteConfig?.freeShippingThresholdInr ?? FREE_DELIVERY_THRESHOLD_INR;
  const freeDeliveryRemaining = Math.max(0, threshold - breakdown.subtotal);
  const estimatedShipping =
    breakdown.subtotal >= threshold ? 0 : STANDARD_DELIVERY_FEE_INR;
  const estimatedTotal = breakdown.subtotal + estimatedShipping;

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-24 sm:pt-28 pb-28 lg:pb-20 px-4 sm:px-8 lg:px-12">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e6e3dd] pb-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                Shopping Bag
              </p>
              <h1 className="text-[clamp(1.85rem,3.4vw,2.75rem)] font-normal tracking-[-0.03em]">
                Review your selections
              </h1>
            </div>
            <Link
              href="/showcase/products"
              className="text-xs uppercase tracking-[0.08em] text-[#5a564f] hover:text-[#FF7700]"
            >
              Continue shopping
            </Link>
          </div>

          {bagItems.length === 0 ? (
            <div className="border border-[#e6e3dd] p-10 text-center space-y-4">
              <p className="text-base text-[#4b4842]">Your shopping bag is currently empty.</p>
              <Link
                href="/showcase/products"
                className="inline-flex h-11 px-7 rounded-full bg-[#FF7700] text-white text-xs font-semibold uppercase tracking-[0.08em] items-center"
              >
                Explore Furniture
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-8 space-y-4">
                {bagItems.map((entry, idx) =>
                  entry.kind === 'set' ? (
                    <div key={`${entry.setId}-${idx}`} className="border border-[#e6e3dd] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between">
                      <div className="flex gap-3.5 sm:gap-4 min-w-0">
                        <div className="relative w-20 h-20 sm:w-24 sm:h-20 bg-[#FAF8F5] shrink-0">
                          <Image src={entry.heroImage} alt={entry.setName} fill className="object-cover" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="text-xs uppercase tracking-[0.08em] text-[#FF7700]">
                            Curated Set · {entry.discountPct}% Off
                          </p>
                          <p className="text-base font-medium truncate">{entry.setName}</p>
                          <p className="text-xs text-[#5a564f]">
                            {entry.items.map((p) => `${p.quantity}x ${p.name}`).join(' · ')}
                          </p>
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#f0ede6]">
                        <p className="text-sm font-semibold tabular-nums">{formatInr(entry.setPrice * entry.quantity)}</p>
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${entry.setName}`}
                            onClick={() => updateBagQuantity(idx, -1)}
                            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full border border-[#cfc7b8] flex items-center justify-center cursor-pointer df-squash-press"
                          >
                            <Minus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <span className="text-xs w-6 text-center tabular-nums">{entry.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${entry.setName}`}
                            onClick={() => updateBagQuantity(idx, 1)}
                            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full border border-[#cfc7b8] flex items-center justify-center cursor-pointer df-squash-press"
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${entry.setName} from bag`}
                            onClick={() => removeFromBag(idx)}
                            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-2 text-[#726d64] hover:text-[#E74C3C] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div key={`${entry.product.id}-${entry.swatchName}-${idx}`} className="border border-[#e6e3dd] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 justify-between">
                      <div className="flex gap-3.5 sm:gap-4 min-w-0">
                        <div className="relative w-20 h-20 sm:w-24 sm:h-20 bg-[#FAF8F5] shrink-0">
                          <Image src={entry.product.image} alt={entry.product.name} fill className="object-contain p-2" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="text-base font-medium truncate">{entry.product.name}</p>
                          <p className="text-xs text-[#5a564f]">{entry.swatchName}</p>
                          {entry.sku ? (
                            <p className="text-[11px] font-mono text-[#726d64]">SKU: {entry.sku}</p>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#f0ede6]">
                        <p className="text-sm font-semibold tabular-nums">
                          {formatInr(entry.product.numericPrice * entry.quantity)}
                        </p>
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${entry.product.name}`}
                            onClick={() => updateBagQuantity(idx, -1)}
                            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full border border-[#cfc7b8] flex items-center justify-center cursor-pointer df-squash-press"
                          >
                            <Minus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <span className="text-xs w-6 text-center tabular-nums">{entry.quantity}</span>
                          <button
                            type="button"
                            aria-label={`Increase quantity for ${entry.product.name}`}
                            onClick={() => updateBagQuantity(idx, 1)}
                            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-8 sm:h-8 rounded-full border border-[#cfc7b8] flex items-center justify-center cursor-pointer df-squash-press"
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${entry.product.name} from bag`}
                            onClick={() => removeFromBag(idx)}
                            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-2 text-[#726d64] hover:text-[#E74C3C] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>

              <aside className="lg:col-span-4 border border-[#e6e3dd] bg-[#FAF8F5] p-5 sm:p-6 space-y-5 h-fit">
                <h2 className="text-base font-semibold">Order Summary (Incl. GST)</h2>
                <div className="space-y-2 text-sm">
                  {breakdown.setSavingsTotal > 0 ? (
                    <div className="flex justify-between text-[#27AE60]">
                      <span>Set Savings</span>
                      <span className="tabular-nums">-{formatInr(breakdown.setSavingsTotal)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-[#4b4842]">
                    <span>Items Subtotal (Incl. 18% GST)</span>
                    <span className="tabular-nums">{formatInr(breakdown.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#4b4842]">
                    <span>Shipping &amp; Placement</span>
                    <span className={estimatedShipping === 0 ? 'text-[#27AE60] font-medium' : 'tabular-nums'}>
                      {estimatedShipping === 0 ? 'FREE' : formatInr(estimatedShipping)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-base pt-2 border-t border-[#e6e3dd]">
                    <span>Estimated Total</span>
                    <span className="tabular-nums">{formatInr(estimatedTotal)}</span>
                  </div>
                </div>
                <p className="text-xs text-[#5a564f]">
                  {freeDeliveryRemaining <= 0
                    ? 'Complimentary white-glove delivery unlocked.'
                    : `Add ${formatInr(freeDeliveryRemaining)} more to waive delivery charges.`}
                </p>
                <Link
                  href="/showcase/checkout"
                  className="w-full min-h-[44px] h-12 rounded-full bg-[#141311] lg:bg-[#FF7700] lg:hover:bg-[#e56a00] hover:bg-[#FF7700] text-white text-xs font-semibold uppercase tracking-[0.1em] flex items-center justify-center transition-colors df-squash-press"
                >
                  Proceed to Online Checkout
                </Link>
              </aside>
            </div>
          )}
        </div>
      </main>
      <D2cFooter />

      {bagItems.length > 0 ? (
        <div
          data-testid="d2c-cart-mobile-bar"
          className="lg:hidden fixed inset-x-0 bottom-0 z-45 bg-white/95 backdrop-blur-md border-t border-[#e6e3dd] px-4 pt-2.5 df-safe-bottom shadow-[0_-8px_24px_rgba(20,19,17,0.08)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-[#726d64] truncate">
                {estimatedShipping === 0 ? 'Free shipping' : `+ ${formatInr(estimatedShipping)} shipping`} · Incl. GST
              </p>
              <p className="text-[16px] font-semibold text-[#141311] tabular-nums">
                {formatInr(estimatedTotal)}
              </p>
            </div>
            <Link
              href="/showcase/checkout"
              className="min-h-[44px] h-11 px-5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-semibold uppercase tracking-[0.08em] inline-flex items-center justify-center shrink-0 whitespace-nowrap df-squash-press"
            >
              Proceed to Checkout
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
