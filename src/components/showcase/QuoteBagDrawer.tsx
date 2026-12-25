'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  X,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ShowcaseProduct } from './showcaseData';
import type { SavedSwatchSample } from './ShowcaseContext';
import { DrapedMaterialSample } from './DrapedMaterialSample';
import {
  computeQuoteBreakdown,
  formatInr,
  suggestLocations,
  validateQuoteField,
  type LocationSuggestion,
  type QuoteFieldName,
} from './quotePricing';
import { computeClampedOriginVars, type TriggerOrigin } from './originUtils';
import { CipherText } from './CipherText';
import { CountUpNumber, CountUpPrice } from './CountUpValue';

export interface QuoteBagProductEntry {
  kind?: 'product';
  product: ShowcaseProduct;
  swatchName: string;
  quantity: number;
  shadeCode?: string | null;
  sizeCode?: string;
  sizeLabel?: string;
  variantKey?: string;
  sku?: string;
}

export interface QuoteBagSetPieceSnapshot {
  productId: string;
  name: string;
  image: string;
  swatchName: string;
  shadeCode?: string | null;
  sizeCode?: string;
  quantity: number;
  unitPrice: number;
}

export interface QuoteBagSetEntry {
  kind: 'set';
  setId: string;
  setSlug: string;
  setName: string;
  categoryLabel: string;
  heroImage: string;
  individualPrice: number;
  setPrice: number;
  discountPct: number;
  quantity: number;
  items: QuoteBagSetPieceSnapshot[];
}

export type QuoteBagEntry = QuoteBagProductEntry | QuoteBagSetEntry;

export type QuoteDrawerStep = 'bag' | 'request' | 'confirmed';
export type BuyerMode = 'Residential (B2C)' | 'Architect / Trade (B2B)';

export interface QuoteBagDrawerProps {
  open: boolean;
  origin?: TriggerOrigin | null;
  items: QuoteBagEntry[];
  savedSwatches?: SavedSwatchSample[];
  onUpdateQuantity: (index: number, delta: number) => void;
  onRemove: (index: number) => void;
  onRemoveSwatch?: (productId: string, swatchName: string) => void;
  onClearBag: () => void;
  onClose: () => void;
  onProceedToCheckout?: (triggerEl?: HTMLElement | null) => void;
}

type PendingRemoveTarget =
  | { kind: 'bag'; index: number; name: string; subtitle: string }
  | { kind: 'swatch'; productId: string; swatchName: string; name: string; subtitle: string };

interface QuoteFormState {
  buyerMode: BuyerMode;
  includeSwatches: boolean;
  name: string;
  phone: string;
  email: string;
  pincode: string;
  city: string;
  state: string;
  address: string;
  notes: string;
}

const INITIAL_FORM: QuoteFormState = {
  buyerMode: 'Residential (B2C)',
  includeSwatches: true,
  name: '',
  phone: '',
  email: '',
  pincode: '',
  city: '',
  state: '',
  address: '',
  notes: '',
};

export function QuoteBagDrawer({
  open,
  origin = null,
  items,
  savedSwatches = [],
  onUpdateQuantity,
  onRemove,
  onRemoveSwatch,
  onClearBag,
  onClose,
  onProceedToCheckout,
}: QuoteBagDrawerProps) {
  const [step, setStep] = useState<QuoteDrawerStep>('bag');
  const [form, setForm] = useState<QuoteFormState>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<QuoteFieldName, boolean>>>({});
  const [locationDropdownOpen, setLocationDropdownOpen] = useState(false);
  const [selectedLocationMeta, setSelectedLocationMeta] = useState<LocationSuggestion | null>(null);
  const [referenceCode, setReferenceCode] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [assuranceOpen, setAssuranceOpen] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<PendingRemoveTarget | null>(null);
  const [wobbleNonce, setWobbleNonce] = useState(0);
  const [collapsedSets, setCollapsedSets] = useState<Record<string, boolean>>({});
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      setStep('bag');
      setPendingRemove(null);
      closeBtnRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingRemove((curr) => {
          if (curr) return null;
          onClose();
          return null;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const breakdown = useMemo(
    () =>
      computeQuoteBreakdown(
        items.map((item) =>
          item.kind === 'set'
            ? {
                numericPrice: item.setPrice,
                quantity: item.quantity,
                originalUnitPrice: item.individualPrice,
              }
            : {
                numericPrice: item.product.numericPrice,
                quantity: item.quantity,
              }
        )
      ),
    [items]
  );

  const locationSuggestions = useMemo(
    () => suggestLocations(form.pincode || form.city),
    [form.pincode, form.city]
  );

  if (!open) return null;

  const vp =
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 720 };
  const originVars = computeClampedOriginVars(origin, vp, 'drawer') as React.CSSProperties;

  const totalUnits = items.reduce((s, i) => s + i.quantity, 0);

  const setField = (key: keyof QuoteFormState, val: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const applyLocation = (loc: LocationSuggestion) => {
    setForm((prev) => ({
      ...prev,
      pincode: loc.pincode,
      city: loc.city,
      state: loc.state,
    }));
    setSelectedLocationMeta(loc);
    setLocationDropdownOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fields: QuoteFieldName[] = ['name', 'phone', 'email', 'pincode', 'city', 'address'];
    const allTouched: Partial<Record<QuoteFieldName, boolean>> = {};
    let hasError = false;
    for (const f of fields) {
      allTouched[f] = true;
      if (!validateQuoteField(f, form[f]).valid) hasError = true;
    }
    setTouched(allTouched);
    if (hasError) {
      toast.error('Please review highlighted fields.');
      return;
    }

    const requestItems = items.flatMap((entry) => {
      if (entry.kind === 'set') {
        return entry.items.map((piece) => ({
          name: `${entry.setName} · ${piece.name}`,
          unitPriceInr: piece.unitPrice,
          quantity: piece.quantity * entry.quantity,
          swatchName: piece.swatchName,
          shadeCode: piece.shadeCode ?? null,
          sizeCode: piece.sizeCode ?? null,
        }));
      }
      return [
        {
          name: entry.product.name,
          unitPriceInr: entry.product.numericPrice,
          quantity: entry.quantity,
          swatchName: entry.swatchName,
          shadeCode: entry.shadeCode ?? null,
          sizeCode: entry.sizeCode ?? null,
        },
      ];
    });

    setSubmitting(true);
    try {
      const res = await fetch('/api/showcase/quote-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          email: form.email,
          pincode: form.pincode,
          city: form.city,
          state: form.state,
          address: form.address,
          buyerMode: form.buyerMode,
          notes: form.notes,
          items: requestItems,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        referenceCode?: string;
        error?: string;
      };
      if (!res.ok) {
        toast.error(json.error || 'Could not submit quote request.');
        return;
      }
      setReferenceCode(json.referenceCode || `DF_ENQ_${Math.floor(1000 + Math.random() * 9000)}`);
      setStep('confirmed');
      toast.success('Enquiry logged with D\'furn Sales.');
    } catch {
      toast.error('Network error while submitting enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const summaryText = [
    `D'furn Request ${referenceCode || 'DRAFT'}`,
    `Mode: ${form.buyerMode}`,
    ...items.flatMap((it) => {
      if (it.kind === 'set') {
        return [
          `${it.setName} (Set · ${it.discountPct}% off) x${it.quantity} · ${formatInr(it.setPrice * it.quantity)}`,
          ...it.items.map(
            (sub) =>
              `  · ${sub.name} (${sub.swatchName}) x${sub.quantity * it.quantity}`
          ),
        ];
      }
      return [
        `${it.product.name} (${it.swatchName}) x${it.quantity} · ${formatInr(it.product.numericPrice * it.quantity)}`,
      ];
    }),
    `Grand Total (incl. 18% GST): ${formatInr(breakdown.grandTotal)}`,
  ].join('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
      toast.success('Summary copied');
    } catch {
      toast.error('Copy unavailable in this browser');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
      data-testid="d2c-cart-drawer"
      className="fixed inset-0 z-[70] flex justify-end"
    >
      <div
        className="absolute inset-0 bg-[#141311]/20"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        style={originVars}
        className="df-origin-panel df-origin-panel-enter relative z-10 w-full max-w-md bg-[#f4f1ea] text-[#141311] border-l border-[#ded9cf] h-full flex flex-col"
      >
        {/* Header matching minimal studio cart layout */}
        <div className="px-6 py-4 bg-[#f8f6f1] border-b border-[#ded9cf] flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[18px] font-medium tracking-[-0.02em]">
              <CipherText
                text={step === 'bag' ? 'Your cart' : step === 'request' ? 'Checkout preview' : 'Request confirmed'}
                triggerKey={step}
                durationMs={260}
              />
            </h2>
            {step === 'bag' && totalUnits > 0 ? (
              <span className="text-[12px] text-[#726d64]">
                (<CountUpNumber value={totalUnits} durationMs={260} />)
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            {step !== 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="text-[11px] uppercase tracking-[0.12em] text-[#4b4842] hover:text-[#141311] cursor-pointer font-medium"
              >
                VIEW CART
              </button>
            ) : (
              <span className="text-[11px] uppercase tracking-[0.12em] text-[#4b4842] font-medium">
                VIEW CART
              </span>
            )}
            <button
              ref={closeBtnRef}
              type="button"
              aria-label="Close cart"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4.5 h-4.5" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {step === 'bag' ? (
            items.length === 0 && savedSwatches.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-[16px] font-medium">Your cart is empty.</p>
                <p className="text-[14px] text-[#5a564f]">
                  Explore living, bedroom, outdoor, workspace, and foyer pieces to add finishes.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#ded9cf]">
                {items.map((entry, idx) => {
                  if (entry.kind === 'set') {
                    const setKey = `${entry.setId}-${idx}`;
                    const isExpanded = !(collapsedSets[setKey] ?? false);
                    const requestDeleteSet = () => {
                      setPendingRemove({
                        kind: 'bag',
                        index: idx,
                        name: entry.setName,
                        subtitle: `${entry.items.length} pieces · ${entry.discountPct}% off`,
                      });
                      setWobbleNonce((n) => n + 1);
                    };

                    return (
                      <div key={setKey} className="py-4 first:pt-1 space-y-3">
                        <div className="flex gap-4">
                          <Link
                            href={`/showcase/sets/${entry.setSlug}`}
                            onClick={onClose}
                            className="relative w-20 h-20 bg-white shrink-0 overflow-hidden block"
                          >
                            <Image
                              src={entry.heroImage}
                              alt={entry.setName}
                              fill
                              sizes="80px"
                              className="object-cover"
                            />
                          </Link>
                          <div className="flex-1 min-w-0 flex flex-col justify-between">
                            <div>
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <Link
                                    href={`/showcase/sets/${entry.setSlug}`}
                                    onClick={onClose}
                                    className="text-[14.5px] font-medium leading-snug text-[#141311] hover:text-[#FF7700] transition-colors block truncate"
                                  >
                                    {entry.setName}
                                  </Link>
                                  <span className="inline-flex items-center gap-1.5 mt-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#FF7700]">
                                    Curated Set · {entry.discountPct}% off
                                  </span>
                                </div>
                                <div className="flex flex-col items-end shrink-0">
                                  <CountUpPrice
                                    value={entry.setPrice * entry.quantity}
                                    className="text-[14px] font-semibold block"
                                  />
                                  <span className="text-[11px] text-[#726d64] line-through tabular-nums mt-0.5">
                                    {formatInr(entry.individualPrice * entry.quantity)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-3">
                              <div className="inline-flex items-center gap-3 text-[12px] text-[#141311]">
                                <button
                                  type="button"
                                  aria-label="Decrease set quantity"
                                  onClick={() => {
                                    if (entry.quantity <= 1) {
                                      requestDeleteSet();
                                    } else {
                                      onUpdateQuantity(idx, -1);
                                    }
                                  }}
                                  className="w-6 h-6 flex items-center justify-center cursor-pointer hover:text-[#FF7700]"
                                >
                                  <Minus className="w-3 h-3" aria-hidden="true" />
                                </button>
                                <span className="text-[12px] font-medium tabular-nums min-w-[12px] text-center">
                                  {entry.quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Increase set quantity"
                                  onClick={() => onUpdateQuantity(idx, 1)}
                                  className="w-6 h-6 flex items-center justify-center cursor-pointer hover:text-[#FF7700]"
                                >
                                  <Plus className="w-3 h-3" aria-hidden="true" />
                                </button>
                              </div>

                              <button
                                type="button"
                                data-testid={`d2c-cart-remove-${idx}`}
                                aria-label={`Remove ${entry.setName}`}
                                onClick={requestDeleteSet}
                                className="text-[10.5px] uppercase tracking-[0.12em] text-[#5a564f] hover:text-[#141311] cursor-pointer transition-colors"
                              >
                                REMOVE
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Tabbed / indented individual products underneath */}
                        <div className="ml-3 pl-3.5 border-l-2 border-[#ded9cf] space-y-2">
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setCollapsedSets((prev) => ({
                                ...prev,
                                [setKey]: isExpanded,
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4b4842] hover:text-[#FF7700] cursor-pointer transition-colors"
                          >
                            <span>Included products ({entry.items.length})</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>

                          {isExpanded ? (
                            <ul className="space-y-1.5">
                              {entry.items.map((sub) => (
                                <li
                                  key={`${setKey}-${sub.productId}`}
                                  className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg bg-white/80 border border-[#e6e3dd]"
                                >
                                  <Link
                                    href={`/showcase/products/${sub.productId}`}
                                    onClick={onClose}
                                    className="relative w-9 h-9 bg-[#f7f6f4] shrink-0 overflow-hidden block"
                                  >
                                    <Image
                                      src={sub.image}
                                      alt={sub.name}
                                      fill
                                      sizes="36px"
                                      className="object-contain p-1 df-ph-multiply"
                                    />
                                  </Link>
                                  <div className="flex-1 min-w-0">
                                    <Link
                                      href={`/showcase/products/${sub.productId}`}
                                      onClick={onClose}
                                      className="text-[12.5px] font-medium text-[#141311] hover:text-[#FF7700] transition-colors block truncate"
                                    >
                                      {sub.name}
                                    </Link>
                                    <p className="text-[11px] text-[#6d675e] truncate">
                                      {sub.swatchName} · Qty {sub.quantity * entry.quantity}
                                    </p>
                                  </div>
                                  <span className="text-[11.5px] font-medium text-[#4b4842] tabular-nums shrink-0">
                                    {formatInr(sub.unitPrice * sub.quantity * entry.quantity)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </div>
                    );
                  }

                  const swatchParts = entry.swatchName.split('·').map((s) => s.trim()).filter(Boolean);
                  const requestDelete = () => {
                    setPendingRemove({
                      kind: 'bag',
                      index: idx,
                      name: entry.product.name,
                      subtitle: entry.swatchName,
                    });
                    setWobbleNonce((n) => n + 1);
                  };
                  return (
                    <div
                      key={`${entry.product.id}-${entry.swatchName}`}
                      className="flex gap-4 py-4 first:pt-1"
                    >
                      <div className="relative w-20 h-20 bg-white shrink-0 overflow-hidden">
                        <Image
                          src={
                            entry.product.swatches.find((s) => s.name === entry.swatchName)?.image ||
                            entry.product.image
                          }
                          alt={entry.product.name}
                          fill
                          sizes="80px"
                          className="object-contain p-2 df-ph-multiply"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-[14.5px] font-medium leading-snug text-[#141311]">
                              {entry.product.name}
                            </p>
                            <CountUpPrice
                              value={entry.product.numericPrice * entry.quantity}
                              className="text-[14px] font-medium shrink-0"
                            />
                          </div>
                          <div className="text-[11.5px] text-[#6d675e] mt-1 space-y-0.5 leading-snug">
                            <p>
                              {('rangeLabel' in entry.product && typeof entry.product.rangeLabel === 'string'
                                ? entry.product.rangeLabel
                                : entry.product.collectionCategory) || entry.product.category}
                            </p>
                            {swatchParts.slice(0, 2).map((part) => (
                              <p key={part}>{part}</p>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3">
                          <div className="inline-flex items-center gap-3 text-[12px] text-[#141311]">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => {
                                if (entry.quantity <= 1) {
                                  requestDelete();
                                } else {
                                  onUpdateQuantity(idx, -1);
                                }
                              }}
                              className="w-6 h-6 flex items-center justify-center cursor-pointer hover:text-[#FF7700]"
                            >
                              <Minus className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <span className="text-[12px] font-medium tabular-nums min-w-[12px] text-center">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => onUpdateQuantity(idx, 1)}
                              className="w-6 h-6 flex items-center justify-center cursor-pointer hover:text-[#FF7700]"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            data-testid={`d2c-cart-remove-${idx}`}
                            aria-label={`Remove ${entry.product.name}`}
                            onClick={requestDelete}
                            className="text-[10.5px] uppercase tracking-[0.12em] text-[#5a564f] hover:text-[#141311] cursor-pointer transition-colors"
                          >
                            REMOVE
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Saved Online Material Finishes shown for easy online comparison */}
                {savedSwatches.map((sw) => (
                  <div
                    key={`sample-${sw.productId}-${sw.swatchName}`}
                    className="flex gap-4 py-4"
                  >
                    <div className="relative w-20 h-20 shrink-0 overflow-hidden bg-[#eae7e1]">
                      <DrapedMaterialSample
                        hex={sw.hex}
                        name={sw.swatchName}
                        variant="thumb"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-[14.5px] font-medium leading-snug text-[#141311] truncate">
                            {sw.swatchName}
                          </p>
                          <div className="text-[11px] shrink-0 text-[#4b4842] font-medium">
                            Online finish
                          </div>
                        </div>
                        <p className="text-[11.5px] text-[#6d675e] mt-1">
                          Shortlist · {sw.productName}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3">
                        <span className="text-[11px] text-[#726d64]">
                          Viewable online
                        </span>
                        {onRemoveSwatch ? (
                          <button
                            type="button"
                            aria-label={`Remove ${sw.swatchName} bookmark`}
                            onClick={() => {
                              setPendingRemove({
                                kind: 'swatch',
                                productId: sw.productId,
                                swatchName: sw.swatchName,
                                name: `${sw.swatchName} finish`,
                                subtitle: sw.productName,
                              });
                              setWobbleNonce((n) => n + 1);
                            }}
                            className="text-[10.5px] uppercase tracking-[0.12em] text-[#5a564f] hover:text-[#141311] cursor-pointer transition-colors"
                          >
                            REMOVE
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : step === 'request' ? (
            <form id="d2c-checkout-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* B2C / B2B Pill Toggle */}
              <div className="flex gap-2">
                {(['Residential (B2C)', 'Architect / Trade (B2B)'] as BuyerMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setField('buyerMode', mode)}
                    className={`flex-1 py-2 px-3 rounded-full text-[12px] font-medium border transition-colors cursor-pointer ${
                      form.buyerMode === mode
                        ? 'bg-[#141311] text-[#ffffff] border-[#141311]'
                        : 'bg-transparent text-[#141311] border-[#e6e3dd] hover:border-[#141311]'
                    }`}
                  >
                    {mode === 'Residential (B2C)' ? 'Residential' : 'Trade / B2B'}
                  </button>
                ))}
              </div>

              {(
                [
                  { key: 'name', label: 'Full name', type: 'text', placeholder: 'Aarav Mehta' },
                  { key: 'phone', label: 'Phone', type: 'tel', placeholder: '98200 12345' },
                  { key: 'email', label: 'Email', type: 'email', placeholder: 'you@domain.com' },
                ] as const
              ).map(({ key, label, type, placeholder }) => {
                const check = validateQuoteField(key, form[key]);
                return (
                  <div key={key}>
                    <label className="block text-[11px] uppercase tracking-[0.08em] text-[#5a564f] mb-1">
                      {label}
                    </label>
                    <input
                      type={type}
                      value={form[key]}
                      placeholder={placeholder}
                      onBlur={() => setTouched((p) => ({ ...p, [key]: true }))}
                      onChange={(e) => setField(key, e.target.value)}
                      className="w-full h-10 px-3 bg-white border border-[#e6e3dd] focus:border-[#141311] focus:outline-none text-[14px]"
                    />
                    {touched[key] && !check.valid ? (
                      <p className="text-[11px] text-[#9e3f2d] mt-1">{check.message}</p>
                    ) : null}
                  </div>
                );
              })}

              {/* Pincode + autocomplete */}
              <div className="relative">
                <label className="block text-[11px] uppercase tracking-[0.08em] text-[#5a564f] mb-1">
                  Pincode / City
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={form.pincode}
                    placeholder="400050"
                    onFocus={() => setLocationDropdownOpen(true)}
                    onBlur={() => {
                      setTouched((p) => ({ ...p, pincode: true }));
                      window.setTimeout(() => setLocationDropdownOpen(false), 160);
                    }}
                    onChange={(e) => {
                      setField('pincode', e.target.value);
                      setLocationDropdownOpen(true);
                    }}
                    className="w-full h-10 px-3 bg-white border border-[#e6e3dd] focus:border-[#141311] focus:outline-none text-[14px]"
                  />
                  <input
                    type="text"
                    value={form.city}
                    placeholder="Mumbai"
                    onBlur={() => setTouched((p) => ({ ...p, city: true }))}
                    onChange={(e) => setField('city', e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-[#e6e3dd] focus:border-[#141311] focus:outline-none text-[14px]"
                  />
                </div>
                {locationDropdownOpen && locationSuggestions.length > 0 ? (
                  <div className="absolute z-20 left-0 right-0 mt-1 bg-[#ffffff] border border-[#e6e3dd] shadow-lg max-h-40 overflow-y-auto">
                    {locationSuggestions.slice(0, 5).map((loc) => (
                      <button
                        key={loc.pincode}
                        type="button"
                        onMouseDown={() => applyLocation(loc)}
                        className="w-full text-left px-3 py-2 text-[12px] hover:bg-[#f7f6f4] flex items-center gap-2 cursor-pointer"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#5a564f] shrink-0" aria-hidden="true" />
                        <span>{loc.pincode} · {loc.regionLabel}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {touched.pincode && !validateQuoteField('pincode', form.pincode).valid ? (
                  <p className="text-[11px] text-[#9e3f2d] mt-1">
                    {validateQuoteField('pincode', form.pincode).message}
                  </p>
                ) : null}
                {touched.city && !validateQuoteField('city', form.city).valid ? (
                  <p className="text-[11px] text-[#9e3f2d] mt-1">
                    {validateQuoteField('city', form.city).message}
                  </p>
                ) : null}
                {selectedLocationMeta ? (
                  <p className="text-[11px] text-[#5a564f] mt-1">
                    Estimated transit: {selectedLocationMeta.deliveryEta}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.08em] text-[#5a564f] mb-1">
                  Delivery address
                </label>
                <textarea
                  rows={2}
                  value={form.address}
                  placeholder="Flat, building, street"
                  aria-invalid={touched.address && !validateQuoteField('address', form.address).valid}
                  onBlur={() => setTouched((p) => ({ ...p, address: true }))}
                  onChange={(e) => setField('address', e.target.value)}
                  className={`w-full p-3 bg-white border focus:border-[#141311] focus:outline-none text-[14px] resize-none ${
                    touched.address && !validateQuoteField('address', form.address).valid
                      ? 'border-[#9e3f2d]'
                      : 'border-[#e6e3dd]'
                  }`}
                />
                {touched.address && !validateQuoteField('address', form.address).valid ? (
                  <p className="text-[11px] text-[#9e3f2d] mt-1">
                    {validateQuoteField('address', form.address).message}
                  </p>
                ) : null}
              </div>

              <p className="text-[11px] text-[#7c766d] pt-1">
                Sent directly to our studio team. No payment is charged at this step.
              </p>
            </form>
          ) : (
            <div className="py-6 space-y-5">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#141311]" strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <p className="text-[16px] font-medium">Reference {referenceCode}</p>
                  <p className="text-[13px] text-[#5a564f]">Saved in our system · ready for WhatsApp or team follow-up</p>
                </div>
              </div>
              <div className="p-4 bg-[#f7f6f4] text-[12px] whitespace-pre-line font-mono text-[#141311]">
                {summaryText}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="h-10 rounded-full border border-[#141311] text-[12px] font-medium uppercase tracking-[0.06em] flex items-center justify-center gap-1.5 cursor-pointer hover:bg-black/5"
                >
                  {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <a
                  href={`https://wa.me/919820000000?text=${encodeURIComponent(summaryText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-10 rounded-full bg-[#141311] text-[#ffffff] text-[12px] font-medium uppercase tracking-[0.06em] flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClearBag();
                  onClose();
                }}
                className="w-full text-[12px] uppercase tracking-[0.08em] text-[#5a564f] hover:text-[#141311] pt-2 cursor-pointer"
              >
                Clear cart &amp; close
              </button>
            </div>
          )}
        </div>

        {/* Wobbling Delete Confirmation Prompt Overlay */}
        {pendingRemove ? (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="d2c-cart-delete-title"
            data-testid="d2c-cart-delete-confirm"
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#141311]/28 backdrop-blur-[2px] p-6"
          >
            <div
              key={wobbleNonce}
              className="df-wobble-prompt w-full max-w-xs rounded-2xl bg-white border border-[#ded9cf] shadow-2xl p-5 space-y-4 text-[#141311]"
            >
              <div className="space-y-1">
                <p id="d2c-cart-delete-title" className="text-[15px] font-semibold">
                  Remove from cart?
                </p>
                <p className="text-[13px] text-[#4b4842] leading-snug">
                  {pendingRemove.name} · {pendingRemove.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  data-testid="d2c-cart-cancel-remove"
                  onClick={() => setPendingRemove(null)}
                  className="flex-1 h-10 rounded-full border border-[#ded9cf] hover:border-[#141311] text-[12px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
                >
                  Keep item
                </button>
                <button
                  type="button"
                  data-testid="d2c-cart-confirm-remove"
                  onClick={() => {
                    if (pendingRemove.kind === 'bag') {
                      onRemove(pendingRemove.index);
                    } else if (onRemoveSwatch) {
                      onRemoveSwatch(pendingRemove.productId, pendingRemove.swatchName);
                    }
                    setPendingRemove(null);
                  }}
                  className="flex-1 h-10 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12px] font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Sticky Warranty Assurance Bar & Checkout CTA Footer */}
        {(items.length > 0 || savedSwatches.length > 0) && step !== 'confirmed' ? (
          <div className="bg-[#f4f1ea] border-t border-[#ded9cf]">
            <div className="border-b border-[#ded9cf]">
              <button
                type="button"
                aria-expanded={assuranceOpen}
                onClick={() => setAssuranceOpen((v) => !v)}
                className="w-full px-6 py-3.5 flex items-center justify-between text-[13px] text-[#141311] hover:text-[#FF7700] cursor-pointer transition-colors"
              >
                <span>Enduring design. Backed with confidence.</span>
                <span className="shrink-0 ml-2">
                  {assuranceOpen ? <Minus className="w-3.5 h-3.5" aria-hidden="true" /> : <Plus className="w-3.5 h-3.5" aria-hidden="true" />}
                </span>
              </button>
              {assuranceOpen ? (
                <div className="px-6 pb-3.5 text-[12px] text-[#5a564f] space-y-1.5">
                  <p>5-year frame warranty · 3-year seat foam coverage.</p>
                  <p>Protected delivery + D&apos;furn team room setup.</p>
                  <p>GST tax invoice issued when your order is confirmed.</p>
                  <p className="text-[#141311] font-medium">
                    {breakdown.freeDeliveryRemaining <= 0
                      ? 'Free home delivery & setup unlocked.'
                      : `Add ${formatInr(breakdown.freeDeliveryRemaining)} more for free home delivery & setup.`}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="px-6 py-5 space-y-2.5">
              <div
                data-testid="d2c-bag-trust-pills"
                className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#5c564d] pb-1"
              >
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 text-[#27AE60]" aria-hidden="true" />
                  5-Yr Warranty
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 text-[#27AE60]" aria-hidden="true" />
                  Crew Installed
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check className="w-3 h-3 text-[#27AE60]" aria-hidden="true" />
                  GST Invoice Ready
                </span>
              </div>
              {step === 'request' ? (
                <div className="space-y-1 text-[12.5px] pb-2">
                  {breakdown.setSavingsTotal > 0 ? (
                    <div className="flex justify-between text-[#27AE60] font-medium">
                      <span>Curated set savings (5%)</span>
                      <span>-{formatInr(breakdown.setSavingsTotal)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-[#5a564f]">
                    <span>Subtotal</span>
                    <CountUpPrice value={breakdown.subtotal} />
                  </div>
                  <div className="flex justify-between text-[#5a564f]">
                    <span>GST (18%)</span>
                    <CountUpPrice value={breakdown.gstAmount} />
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#ded9cf] text-[14px] font-medium">
                    <span>Total incl. GST</span>
                    <CountUpPrice value={breakdown.grandTotal} />
                  </div>
                </div>
              ) : null}

              {step === 'bag' ? (
                <>
                  <Link
                    href="/showcase/checkout"
                    onClick={(e) => {
                      if (onProceedToCheckout) {
                        e.preventDefault();
                        onProceedToCheckout(e.currentTarget);
                      } else {
                        onClose();
                      }
                    }}
                    data-testid="d2c-bag-online-checkout"
                    className="w-full h-12 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-[12.5px] font-semibold uppercase tracking-[0.12em] cursor-pointer transition-colors flex items-center justify-center gap-2"
                  >
                    <span>PAY ONLINE ·</span>
                    <CountUpPrice value={breakdown.subtotal} tone="light" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setStep('request')}
                    data-testid="d2c-bag-request-quote"
                    className="w-full h-10 rounded-full border border-[#ded9cf] hover:border-[#141311] bg-white text-[#141311] text-[11.5px] font-semibold uppercase tracking-[0.1em] cursor-pointer transition-colors"
                  >
                    Request Custom Quote
                  </button>
                  <p className="text-center text-[11.5px] text-[#5a564f]">
                    Prices include 18% GST · Shipping calculated at checkout
                  </p>
                </>
              ) : (
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep('bag')}
                    className="px-5 h-12 rounded-full border border-[#ded9cf] hover:border-[#141311] text-[12px] uppercase tracking-[0.08em] cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    form="d2c-checkout-form"
                    disabled={submitting}
                    className="flex-1 h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] disabled:opacity-60 text-white text-[13px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
                  >
                    {submitting ? 'Submitting...' : 'Submit request'}
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
