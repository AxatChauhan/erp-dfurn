'use client';

import React, { useEffect, useState } from 'react';
import { Info, X } from 'lucide-react';

export type GuideStageIndex = 0 | 1 | 2 | 3 | 4;
export type GuidePhotoKey = 'main' | 'hero' | 'details';

export interface StagePlacementItem {
  id: string;
  num: number;
  label: string;
  description: string;
  color: string;
  image: GuidePhotoKey;
  rect: { left: string; top: string; width: string; height: string };
}

export interface StageGuideDef {
  title: string;
  subtitle: string;
  items: StagePlacementItem[];
}

const GUIDE_IMAGES: Record<GuidePhotoKey, { label: string; src: string }> = {
  main: { label: 'Product Page View', src: '/guides/d2c-pdp-main.png' },
  hero: { label: 'Room Gallery Top View', src: '/guides/d2c-pdp-hero.png' },
  details: { label: 'Options, Specs & Warranty', src: '/guides/d2c-pdp-details.png' },
};

export const STAGE_PLACEMENTS: Record<GuideStageIndex, StageGuideDef> = {
  0: {
    title: 'Stage 1 · Basics on Live D2C Page',
    subtitle: 'See where Name, Category, Tagline, Lead Time, and Warranty appear to customers.',
    items: [
      {
        id: 'name',
        num: 1,
        label: 'Product Name',
        description: 'Top sticky bar & product heading across catalog and page views.',
        color: '#FF7700',
        image: 'main',
        rect: { left: '2.5%', top: '1.2%', width: '23%', height: '5.2%' },
      },
      {
        id: 'category',
        num: 2,
        label: 'Category & Material',
        description: 'Uppercase eyebrow right above the tagline (e.g. INDOOR SOFAS · BOUCLE).',
        color: '#2563EB',
        image: 'main',
        rect: { left: '2.5%', top: '9.5%', width: '17%', height: '3.2%' },
      },
      {
        id: 'tagline',
        num: 3,
        label: 'Unique Tagline',
        description: 'Concise 1-line summary shown right under the category eyebrow.',
        color: '#7C3AED',
        image: 'main',
        rect: { left: '2.5%', top: '13%', width: '21.5%', height: '7.5%' },
      },
      {
        id: 'leadTime',
        num: 4,
        label: 'Lead Time',
        description: 'Dispatch timeline displayed below price & shipping estimate.',
        color: '#059669',
        image: 'main',
        rect: { left: '2.5%', top: '34%', width: '21.5%', height: '5.5%' },
      },
      {
        id: 'warranty',
        num: 5,
        label: 'Warranty',
        description: 'Guarantee check bullet shown directly below Add to Cart.',
        color: '#0D9488',
        image: 'details',
        rect: { left: '68%', top: '67%', width: '27.5%', height: '4.5%' },
      },
    ],
  },
  1: {
    title: 'Stage 2 · Sizes on Live D2C Page',
    subtitle: 'Your size labels (like 4-Seater) and L × B × H mm appear in three places.',
    items: [
      {
        id: 'sizeCards',
        num: 1,
        label: 'Size Cards (e.g. 4-Seater)',
        description: 'Interactive size tiles under "1 Choose Size" in the configurator.',
        color: '#FF7700',
        image: 'main',
        rect: { left: '68%', top: '20.5%', width: '28.5%', height: '17.5%' },
      },
      {
        id: 'selectedPill',
        num: 2,
        label: 'Selected Size & L × B × H',
        description: 'Live configuration strip beneath the cutout showing chosen size & dimensions.',
        color: '#2563EB',
        image: 'main',
        rect: { left: '28%', top: '53.5%', width: '37%', height: '7%' },
      },
      {
        id: 'dimensionsLeft',
        num: 3,
        label: 'Dimensions Readout',
        description: 'L × B × H mm spec line below bullets (plus Dimensions accordion).',
        color: '#0D9488',
        image: 'main',
        rect: { left: '2.5%', top: '58%', width: '18.5%', height: '3.5%' },
      },
    ],
  },
  2: {
    title: 'Stage 3 · Fabric Books & Shades on Live D2C Page',
    subtitle: 'Customers browse your picked shades, extended books, or customer-supplied fabric.',
    items: [
      {
        id: 'shadesGrid',
        num: 1,
        label: 'Selected Shades',
        description: 'Interactive upholstery shade tiles under "2 Choose Fabric". First picked is default.',
        color: '#7C3AED',
        image: 'main',
        rect: { left: '68%', top: '40%', width: '28.5%', height: '27%' },
      },
      {
        id: 'books17',
        num: 2,
        label: '17 Fabric Books',
        description: '"More Fabrics (Browse 17 fabric books)" button opening the full book library.',
        color: '#FF7700',
        image: 'main',
        rect: { left: '68%', top: '68%', width: '14%', height: '8.5%' },
      },
      {
        id: 'ownFabric',
        num: 3,
        label: 'Own Fabric (Send / Pickup)',
        description: '"Own Cloth" option letting buyers supply or schedule fabric pickup.',
        color: '#059669',
        image: 'main',
        rect: { left: '82.5%', top: '68%', width: '14%', height: '8.5%' },
      },
    ],
  },
  3: {
    title: 'Stage 4 · Pricing & Photos on Live D2C Page',
    subtitle: 'Where MRP (₹), Discount (%), Cutout Photos, and Room Photos render.',
    items: [
      {
        id: 'mrp',
        num: 1,
        label: 'MRP (₹) & Selling Price',
        description: 'Net selling price appears bold; MRP (₹) shows struck through beside it.',
        color: '#16A34A',
        image: 'main',
        rect: { left: '2.5%', top: '20.5%', width: '14%', height: '5.5%' },
      },
      {
        id: 'discount',
        num: 2,
        label: 'Discount (%)',
        description: 'Percent off badge shown in green directly below MRP (e.g. "15% off · Incl. 18% GST").',
        color: '#E11D48',
        image: 'main',
        rect: { left: '2.5%', top: '26%', width: '15.5%', height: '3.5%' },
      },
      {
        id: 'cutout',
        num: 3,
        label: 'Main Product Cutout Photo',
        description: 'Center isolated studio cutout photo displayed beside specifications and configurator.',
        color: '#0284C7',
        image: 'main',
        rect: { left: '30%', top: '25%', width: '32%', height: '25%' },
      },
      {
        id: 'roomPhotos',
        num: 4,
        label: 'Room / Lifestyle Photos',
        description: 'Full-width editorial room strip shown first at the top of the product page.',
        color: '#EA580C',
        image: 'hero',
        rect: { left: '10%', top: '8%', width: '78%', height: '81%' },
      },
    ],
  },
  4: {
    title: 'Stage 5 · Specs, Copy, Options & FAQs on Live D2C Page',
    subtitle: 'Where Highlights, Custom Options, Specifications, and Buyer FAQs display.',
    items: [
      {
        id: 'highlights',
        num: 1,
        label: 'Bullet Highlights',
        description: '3 to 5 key bullet highlights rendered in the left feature summary list.',
        color: '#D97706',
        image: 'details',
        rect: { left: '2.5%', top: '27.5%', width: '22.5%', height: '20%' },
      },
      {
        id: 'options',
        num: 2,
        label: 'Custom Option Groups',
        description: 'Step 3 option selectors (e.g. Timber Plinth, Cushion Feel) with live price deltas.',
        color: '#7C3AED',
        image: 'details',
        rect: { left: '68%', top: '8%', width: '28.5%', height: '27%' },
      },
      {
        id: 'specsFaqs',
        num: 3,
        label: 'Specifications, Copy & FAQs',
        description: 'Dimensions, Materials & Care, Warranty, and FAQ accordions below Add to Cart.',
        color: '#2563EB',
        image: 'details',
        rect: { left: '66%', top: '83.5%', width: '31.5%', height: '16%' },
      },
    ],
  },
};

export function FieldColorBadge({ stage, id }: { stage: GuideStageIndex; id: string }) {
  const item = STAGE_PLACEMENTS[stage]?.items.find((x) => x.id === id);
  if (!item) return null;
  return (
    <span
      title={`D2C visual guide #${item.num}: ${item.description}`}
      className="inline-flex items-center justify-center w-4 h-4 rounded-full text-white text-[9.5px] font-extrabold shrink-0"
      style={{ backgroundColor: item.color }}
    >
      {item.num}
    </span>
  );
}

export function D2cStageInfoButton({
  stage,
  compact = false,
}: {
  stage: GuideStageIndex;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const guide = STAGE_PLACEMENTS[stage] ?? STAGE_PLACEMENTS[0];
  const availablePhotos = Array.from(new Set(guide.items.map((i) => i.image)));
  const [activePhoto, setActivePhoto] = useState<GuidePhotoKey>(availablePhotos[0] || 'main');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    setActivePhoto(availablePhotos[0] || 'main');
    setHoveredId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, open]);

  const visibleMarkers = guide.items.filter((i) => i.image === activePhoto);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="See color-coded map of where these inputs appear on the D2C website"
        aria-label="Where this appears on D2C page"
        className={
          compact
            ? 'w-7 h-7 rounded-full border border-[#D8D3CB] bg-[#FAF8F5] hover:border-[#FF7700] text-[#000000] inline-flex items-center justify-center cursor-pointer shrink-0'
            : 'h-7 px-2.5 rounded-full border border-[#D8D3CB] bg-[#FAF8F5] hover:border-[#FF7700] hover:bg-[#FFF5EB] text-[#000000] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors'
        }
      >
        <Info size={13} className="text-[#FF7700]" />
        {!compact && <span>Where shown on D2C</span>}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[1550] bg-black/65 flex items-center justify-center p-3 sm:p-5"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[920px] bg-white rounded-2xl border border-[#E5DFD3] shadow-[0_24px_70px_rgba(0,0,0,0.4)] p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#F0ECE4]">
              <div>
                <div className="text-[14px] sm:text-[15px] font-extrabold text-[#000000] flex items-center gap-1.5">
                  <Info size={15} className="text-[#FF7700]" />
                  <span>{guide.title}</span>
                </div>
                <p className="text-[11.5px] text-[#6B7280] mt-0.5">{guide.subtitle}</p>
              </div>
              <div className="flex items-center gap-2">
                {availablePhotos.length > 1 && (
                  <div className="flex items-center gap-1 bg-[#FAF8F5] p-1 rounded-full border border-[#E5DFD3]">
                    {availablePhotos.map((pk) => (
                      <button
                        key={pk}
                        type="button"
                        onClick={() => setActivePhoto(pk)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                          activePhoto === pk ? 'bg-[#000000] text-white' : 'text-[#333333]'
                        }`}
                      >
                        {GUIDE_IMAGES[pk].label}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close visual D2C guide"
                  className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#000000] hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
              {/* Real storefront screenshot with color-coded bounding callouts */}
              <div className="lg:col-span-8">
                <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden border border-[#D8D3CB] bg-[#FAF8F5]">
                  <img
                    src={GUIDE_IMAGES[activePhoto].src}
                    alt={GUIDE_IMAGES[activePhoto].label}
                    className="w-full h-full object-cover object-top select-none"
                  />
                  {visibleMarkers.map((m) => {
                    const emphasized = hoveredId === m.id;
                    return (
                      <div
                        key={m.id}
                        onMouseEnter={() => setHoveredId(m.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        style={{
                          left: m.rect.left,
                          top: m.rect.top,
                          width: m.rect.width,
                          height: m.rect.height,
                          borderColor: m.color,
                          backgroundColor: emphasized ? `${m.color}33` : `${m.color}18`,
                          boxShadow: emphasized ? `0 0 0 3px ${m.color}55` : undefined,
                        }}
                        className="absolute rounded-lg border-2 transition-all pointer-events-auto"
                      >
                        <span
                          style={{ backgroundColor: m.color }}
                          className="absolute -top-2.5 -left-2.5 w-5 h-5 rounded-full text-white text-[10.5px] font-extrabold flex items-center justify-center shadow"
                        >
                          {m.num}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Color-coded legend (clicking an item switches view photo automatically if needed) */}
              <div className="lg:col-span-4 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                  Color-Coded Field Map
                </div>
                <div className="space-y-1.5">
                  {guide.items.map((item) => {
                    const onCurrentPhoto = item.image === activePhoto;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActivePhoto(item.image);
                          setHoveredId(item.id);
                        }}
                        onMouseEnter={() => {
                          setActivePhoto(item.image);
                          setHoveredId(item.id);
                        }}
                        onMouseLeave={() => setHoveredId(null)}
                        className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                          hoveredId === item.id
                            ? 'bg-[#FFF5EB] border-[#FF7700]'
                            : onCurrentPhoto
                              ? 'bg-white border-[#D8D3CB] hover:border-[#000000]'
                              : 'bg-[#FAF8F5] border-[#E5DFD3] hover:border-[#000000] opacity-85'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: item.color }}
                          className="w-5 h-5 rounded-full text-white text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5"
                        >
                          {item.num}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-[#000000] flex items-center gap-1.5">
                            <span>{item.label}</span>
                            {availablePhotos.length > 1 && (
                              <span className="text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#E5DFD3] text-[#6B7280]">
                                {item.image === 'hero'
                                  ? 'Gallery'
                                  : item.image === 'details'
                                    ? 'Specs'
                                    : 'Main'}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6B7280] leading-snug mt-0.5">
                            {item.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
