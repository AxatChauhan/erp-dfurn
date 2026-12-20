'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { ShowcaseProduct } from './showcaseData';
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

export interface QuoteBagEntry {
  product: ShowcaseProduct;
  swatchName: string;
  quantity: number;
}

export type QuoteDrawerStep = 'bag' | 'request' | 'confirmed';
export type BuyerMode = 'Residential (B2C)' | 'Architect / Trade (B2B)';

export interface QuoteBagDrawerProps {
  open: boolean;
  origin?: TriggerOrigin | null;
  items: QuoteBagEntry[];
  onUpdateQuantity: (index: number, delta: number) => void;
  onRemove: (index: number) => void;
  onClearBag: () => void;
  onClose: () => void;
}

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
  onUpdateQuantity,
  onRemove,
  onClearBag,
  onClose,
}: QuoteBagDrawerProps) {
  const [step, setStep] = useState<QuoteDrawerStep>('bag');
  const [form, setForm] = useState<QuoteFormState>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<QuoteFieldName, boolean>>>({});
  const [locationDropdownOpen, setLocationDropdownOpen] = useState(false);
  const [selectedLocationMeta, setSelectedLocationMeta] = useState<LocationSuggestion | null>(null);
  const [referenceCode, setReferenceCode] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      setStep('bag');
      closeBtnRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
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
        items.map((item) => ({
          numericPrice: item.product.numericPrice,
          quantity: item.quantity,
        }))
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

  const handleSubmit = (e: React.FormEvent) => {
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
    const rand = Math.floor(1000 + Math.random() * 9000);
    setReferenceCode(`DF/REQ/${rand}`);
    setStep('confirmed');
    toast.success('Request preview submitted.');
  };

  const summaryText = [
    `D'furn Request ${referenceCode || 'DRAFT'}`,
    `Mode: ${form.buyerMode}`,
    ...items.map((it) => `${it.product.name} (${it.swatchName}) x${it.quantity} · ${formatInr(it.product.numericPrice * it.quantity)}`),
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
        className="absolute inset-0 bg-[#141311]/35 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        style={originVars}
        className="df-origin-panel df-origin-panel-enter relative z-10 w-full max-w-md bg-white text-[#141311] border-l border-[#e6e3dd] h-full flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#e6e3dd] flex items-center justify-between gap-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[18px] font-medium tracking-[-0.02em]">
              <CipherText
                text={step === 'bag' ? 'Your cart' : step === 'request' ? 'Checkout preview' : 'Request confirmed'}
                triggerKey={step}
                durationMs={260}
              />
            </h2>
            {step === 'bag' && totalUnits > 0 ? (
              <span className="text-[12px] text-[#5a564f]">
                (<CountUpNumber value={totalUnits} durationMs={260} />)
              </span>
            ) : null}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            aria-label="Close cart"
            onClick={onClose}
            className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {step === 'bag' ? (
            items.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-[16px] font-medium">Your cart is empty.</p>
                <p className="text-[14px] text-[#5a564f]">
                  Explore living, bedroom, outdoor, workspace, and foyer pieces to add finishes.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {items.map((entry, idx) => (
                    <div
                      key={`${entry.product.id}-${entry.swatchName}`}
                      className="flex gap-4 pb-4 border-b border-[#e6e3dd]"
                    >
                      <div className="relative w-20 h-24 bg-[#f7f6f4] shrink-0 overflow-hidden">
                        <Image
                          src={
                            entry.product.swatches.find((s) => s.name === entry.swatchName)?.image ||
                            entry.product.image
                          }
                          alt={entry.product.name}
                          fill
                          sizes="80px"
                          className="object-contain p-2"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[14px] font-medium leading-snug truncate">
                              {entry.product.name}
                            </p>
                            <button
                              type="button"
                              aria-label={`Remove ${entry.product.name}`}
                              onClick={() => onRemove(idx)}
                              className="text-[#7c766d] hover:text-[#141311] cursor-pointer p-0.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <p className="text-[12px] text-[#5a564f] mt-0.5">{entry.swatchName}</p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2">
                          <div className="inline-flex items-center border border-[#e6e3dd] rounded-full">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => onUpdateQuantity(idx, -1)}
                              className="w-7 h-7 flex items-center justify-center cursor-pointer hover:bg-black/5 rounded-l-full"
                            >
                              <Minus className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <span className="px-2.5 text-[12px] font-medium tabular-nums">
                              {entry.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => onUpdateQuantity(idx, 1)}
                              className="w-7 h-7 flex items-center justify-center cursor-pointer hover:bg-black/5 rounded-r-full"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                          <CountUpPrice
                            value={entry.product.numericPrice * entry.quantity}
                            className="text-[14px] font-medium"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Free delivery progress */}
                <div className="p-3.5 bg-[#f7f6f4] space-y-2 text-[12px]">
                  <p className="text-[#141311]">
                    {breakdown.freeDeliveryRemaining <= 0
                      ? 'Complimentary pan-India white-glove delivery unlocked.'
                      : `Add ${formatInr(breakdown.freeDeliveryRemaining)} more for complimentary delivery.`}
                  </p>
                  <div className="h-1.5 bg-[#e6e3dd] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#FF7700] transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (breakdown.subtotal / breakdown.freeDeliveryThreshold) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </>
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

              <label className="flex items-center gap-2.5 text-[13px] text-[#5a564f] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.includeSwatches}
                  onChange={(e) => setField('includeSwatches', e.target.checked)}
                  className="accent-[#141311]"
                />
                <span>Include physical swatch pack prior to production</span>
              </label>

              <p className="text-[11px] text-[#7c766d] pt-1">
                Frontend preview: no payment is charged at this step.
              </p>
            </form>
          ) : (
            <div className="py-6 space-y-5">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-[#141311]" strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <p className="text-[16px] font-medium">Reference {referenceCode}</p>
                  <p className="text-[13px] text-[#5a564f]">Saved in preview mode · ready for WhatsApp or studio follow-up</p>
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

        {/* Footer totals & CTA */}
        {items.length > 0 && step !== 'confirmed' ? (
          <div className="px-6 py-5 border-t border-[#e6e3dd] bg-white space-y-3">
            <div className="space-y-1.5 text-[13px]">
              <div className="flex justify-between text-[#5a564f]">
                <span>Subtotal</span>
                <CountUpPrice value={breakdown.subtotal} />
              </div>
              <div className="flex justify-between text-[#5a564f]">
                <span>Delivery</span>
                <span>{breakdown.deliveryFee === 0 ? 'Complimentary' : <CountUpPrice value={breakdown.deliveryFee} />}</span>
              </div>
              <div className="flex justify-between text-[#5a564f]">
                <span>GST (18%)</span>
                <CountUpPrice value={breakdown.gstAmount} />
              </div>
              <div className="flex justify-between pt-2 border-t border-[#e6e3dd] text-[15px] font-medium">
                <span>Grand total</span>
                <CountUpPrice value={breakdown.grandTotal} />
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('request')}
                className="w-full h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
              >
                Proceed to request · <CountUpPrice value={breakdown.grandTotal} tone="light" />
              </button>
            ) : (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-5 h-12 rounded-full border border-[#e6e3dd] hover:border-[#141311] text-[12px] uppercase tracking-[0.08em] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="d2c-checkout-form"
                  className="flex-1 h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-[13px] font-medium uppercase tracking-[0.08em] cursor-pointer transition-colors"
                >
                  Submit request
                </button>
              </div>
            )}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
