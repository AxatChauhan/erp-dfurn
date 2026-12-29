'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ChevronDown, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { useShowcase } from './ShowcaseContext';
import {
  FREE_DELIVERY_THRESHOLD_INR,
  STANDARD_DELIVERY_FEE_INR,
  formatInr,
} from './quotePricing';

const INDIA_STATES: Array<{ name: string; code: string }> = [
  { name: 'Gujarat', code: '24' },
  { name: 'Maharashtra', code: '27' },
  { name: 'Madhya Pradesh', code: '23' },
  { name: 'Delhi', code: '07' },
  { name: 'Karnataka', code: '29' },
  { name: 'Tamil Nadu', code: '33' },
  { name: 'Telangana', code: '36' },
  { name: 'Rajasthan', code: '08' },
  { name: 'Uttar Pradesh', code: '09' },
  { name: 'Haryana', code: '06' },
  { name: 'West Bengal', code: '19' },
  { name: 'Kerala', code: '32' },
];

interface DeliveryResponse {
  serviceable: boolean;
  pin: string;
  tierName: string | null;
  note: string;
  leadDays: number;
  deliveryFeeInr: number;
  freeShippingThresholdInr: number;
  slots: Array<{
    date: string;
    times: Array<{ time: string; remaining: number; full: boolean }>;
  }>;
}

interface SavedAddressItem {
  id: string;
  tag: string;
  line1: string;
  landmark: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  floor: string;
  hasLift: boolean;
}

interface PricingPreviewResponse {
  subtotalInr: number;
  setDiscountInr: number;
  appliedCouponCode: string | null;
  couponDiscountInr: number;
  couponError: string | null;
  deliveryFeeInr: number;
  gstInr: number;
  totalInr: number;
}

export function CheckoutClient() {
  const router = useRouter();
  const { bagItems, user, setAuthenticatedUser, openBag, trackD2cEvent } = useShowcase();

  useEffect(() => {
    if (bagItems.length > 0) {
      trackD2cEvent('begin_checkout');
    }
  }, [bagItems.length, trackD2cEvent]);
  const requestIdRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `req-${Date.now()}`
  );

  const [pincode, setPincode] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);
  const [delivery, setDelivery] = useState<DeliveryResponse | null>(null);
  const [installDate, setInstallDate] = useState('');
  const [installTime, setInstallTime] = useState('');

  const [savedAddresses, setSavedAddresses] = useState<SavedAddressItem[]>([]);
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [previewPricing, setPreviewPricing] = useState<PricingPreviewResponse | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [line1, setLine1] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Gujarat');
  const [floor, setFloor] = useState('');
  const [hasLift, setHasLift] = useState(true);
  const [placing, setPlacing] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const normalizedInputMobile = mobile.replace(/\D/g, '').slice(-10);
  const normalizedUserMobile = (user?.mobile || '').replace(/\D/g, '').slice(-10);
  const isMobileVerified = Boolean(
    normalizedInputMobile.length === 10 && normalizedUserMobile === normalizedInputMobile
  );

  const handleCheckoutSendOtp = async () => {
    if (!/^[6-9]\d{9}$/.test(normalizedInputMobile)) {
      toast.error('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch('/api/showcase/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: normalizedInputMobile, purpose: 'checkout' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || 'Could not send OTP.');
        return;
      }
      setOtpSent(true);
      setDevOtpHint(json.devOtpHint ?? null);
      toast.success(`OTP sent to +91 ${normalizedInputMobile}`);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleCheckoutVerifyOtp = async () => {
    const code = otpCode.replace(/\D/g, '');
    if (code.length !== 6) {
      toast.error('Enter the 6-digit OTP.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await fetch('/api/showcase/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: normalizedInputMobile,
          otp: code,
          ...(customerName.trim() ? { name: customerName.trim() } : {}),
          ...(customerEmail.trim() ? { email: customerEmail.trim() } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.customer) {
        toast.error(json.error || 'Invalid OTP.');
        return;
      }
      setAuthenticatedUser({
        name: json.customer.name || customerName || "D'furn Member",
        email: json.customer.email || customerEmail || '',
        mobile: json.customer.mobile,
        signedInAt: Date.now(),
      });
      setOtpSent(false);
      setOtpCode('');
      setDevOtpHint(null);
      toast.success('Mobile verified.');
    } finally {
      setOtpBusy(false);
    }
  };

  const flattenedItems = useMemo(() => {
    return bagItems.flatMap((entry) => {
      if (entry.kind === 'set') {
        return entry.items.map((piece) => ({
          slug: piece.productId,
          sizeCode: piece.sizeCode,
          shadeCode: piece.shadeCode ?? null,
          swatchName: piece.swatchName,
          qty: piece.quantity * entry.quantity,
        }));
      }
      return [
        {
          slug: entry.product.id,
          sizeCode: entry.sizeCode,
          shadeCode: entry.shadeCode ?? null,
          swatchName: entry.swatchName,
          qty: entry.quantity,
        },
      ];
    });
  }, [bagItems]);

  const [mobileError, setMobileError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [pinError, setPinError] = useState('');
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  const subtotalInr = useMemo(
    () =>
      bagItems.reduce((sum, entry) => {
        if (entry.kind === 'set') return sum + entry.setPrice * entry.quantity;
        return sum + entry.product.numericPrice * entry.quantity;
      }, 0),
    [bagItems]
  );

  const earlyShippingFallback =
    subtotalInr >= FREE_DELIVERY_THRESHOLD_INR ? 0 : STANDARD_DELIVERY_FEE_INR;
  const earlyTotalDisplay = previewPricing?.totalInr ?? (subtotalInr + earlyShippingFallback);

  const runPinCheck = useCallback(async (rawPin: string) => {
    const clean = rawPin.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      toast.error('Enter a 6-digit Indian pincode.');
      return;
    }
    setCheckingPin(true);
    try {
      const res = await fetch('/api/showcase/delivery/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pincode: clean }),
      });
      const json = (await res.json()) as DeliveryResponse;
      setDelivery(json);
      if (json.serviceable && json.slots.length > 0) {
        const firstOpenDay = json.slots.find((s) => s.times.some((t) => !t.full));
        if (firstOpenDay) {
          setInstallDate(firstOpenDay.date);
          const firstOpenTime = firstOpenDay.times.find((t) => !t.full);
          if (firstOpenTime) setInstallTime(firstOpenTime.time);
        }
      } else {
        setInstallDate('');
        setInstallTime('');
      }
    } finally {
      setCheckingPin(false);
    }
  }, []);

  const handleCheckPin = () => runPinCheck(pincode);

  const refreshPreview = useCallback(
    async (codeToTry: string) => {
      if (flattenedItems.length === 0) return;
      const st = INDIA_STATES.find((s) => s.name === stateName) ?? INDIA_STATES[0];
      const res = await fetch('/api/showcase/checkout/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: flattenedItems,
          pincode: delivery?.pin || pincode || null,
          couponCode: codeToTry.trim() || null,
          mobile,
          stateCode: st.code,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | (PricingPreviewResponse & { ok?: boolean; error?: string })
        | null;
      if (!res.ok || !json) {
        if (codeToTry && json?.error) toast.error(json.error);
        return;
      }
      setPreviewPricing(json);
      if (codeToTry && json.couponError) {
        toast.error(json.couponError);
      } else if (codeToTry && json.appliedCouponCode) {
        setAppliedCoupon(json.appliedCouponCode);
        toast.success(`Coupon ${json.appliedCouponCode} applied.`);
      }
    },
    [flattenedItems, stateName, delivery?.pin, pincode, mobile]
  );

  useEffect(() => {
    fetch('/api/showcase/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { customer?: { name?: string; email?: string; mobile?: string; buyerGstin?: string | null; addresses?: SavedAddressItem[] } | null } | null) => {
        const cust = json?.customer;
        if (!cust) return;
        setCustomerName((prev) => prev || cust.name || '');
        setMobile((prev) => prev || cust.mobile || '');
        setCustomerEmail((prev) => prev || cust.email || '');
        setBuyerGstin((prev) => prev || cust.buyerGstin || '');
        if (Array.isArray(cust.addresses) && cust.addresses.length > 0) {
          setSavedAddresses(cust.addresses);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (flattenedItems.length > 0) {
      refreshPreview(appliedCoupon).catch(() => {});
    }
  }, [flattenedItems, delivery?.pin, stateName, appliedCoupon, refreshPreview]);

  const applySavedAddress = (addr: SavedAddressItem) => {
    setLine1(addr.line1 || '');
    setLandmark(addr.landmark || '');
    setCity(addr.city || '');
    if (addr.state) setStateName(addr.state);
    setFloor(addr.floor || '');
    setHasLift(Boolean(addr.hasLift));
    if (addr.pincode) {
      setPincode(addr.pincode);
      runPinCheck(addr.pincode);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delivery?.serviceable) {
      toast.error('Verify a serviceable delivery pincode first.');
      return;
    }
    if (!isMobileVerified) {
      toast.error('Verify your mobile number via OTP before continuing to payment.');
      return;
    }
    if (flattenedItems.length === 0) {
      toast.error('Your cart is empty.');
      return;
    }
    const st = INDIA_STATES.find((s) => s.name === stateName) ?? INDIA_STATES[0];
    setPlacing(true);
    try {
      const res = await fetch('/api/showcase/checkout/place-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: requestIdRef.current,
          mobile,
          customerName,
          customerEmail,
          buyerGstin: buyerGstin || null,
          couponCode: couponCode || null,
          installDate: installDate || null,
          installTime: installTime || null,
          address: {
            line1,
            landmark,
            city,
            state: st.name,
            stateCode: st.code,
            pincode: delivery.pin,
            floor,
            hasLift,
          },
          items: flattenedItems,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        orderId?: string;
        error?: string;
      };
      if (!res.ok || !json.orderId) {
        toast.error(json.error || 'Could not place order.');
        return;
      }
      router.push(`/showcase/checkout/pay?orderId=${encodeURIComponent(json.orderId)}`);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-24 sm:pt-28 pb-28 lg:pb-20 px-4 sm:px-8 lg:px-12">
        <div className="max-w-5xl mx-auto space-y-6 sm:space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e6e3dd] pb-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                Online Checkout · 18% GST Inclusive
              </p>
              <h1 className="text-[clamp(1.75rem,3.4vw,2.75rem)] font-normal tracking-[-0.03em]">
                Delivery slot &amp; GST details
              </h1>
            </div>
            <Link href="/showcase/cart" className="min-h-[44px] inline-flex items-center text-xs uppercase tracking-[0.08em] text-[#5a564f] hover:text-[#FF7700]">
              Edit bag
            </Link>
          </div>

          {bagItems.length === 0 ? (
            <div className="border border-[#e6e3dd] p-8 space-y-4">
              <p className="text-sm text-[#5a564f]">Your bag is empty. Add furniture pieces before checking out.</p>
              <Link
                href="/showcase/products"
                className="inline-flex min-h-[44px] h-11 px-6 rounded-full bg-[#FF7700] text-white text-xs font-semibold uppercase tracking-[0.08em] items-center"
              >
                Browse Products
              </Link>
            </div>
          ) : (
            <form id="d2c-checkout-form" onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
              {/* Collapsible Mobile Top Order Summary so fees & total stay transparent before scrolling */}
              <div className="lg:hidden border border-[#e6e3dd] bg-[#FAF8F5] rounded-xl overflow-hidden">
                <button
                  type="button"
                  aria-expanded={summaryExpanded}
                  onClick={() => setSummaryExpanded((v) => !v)}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="text-[11px] uppercase tracking-[0.1em] text-[#726d64] block">
                      {summaryExpanded ? 'Hide Order Summary' : 'Show Order Summary'} ({bagItems.length} item{bagItems.length === 1 ? '' : 's'})
                    </span>
                    <span className="text-xs text-[#4b4842]">
                      {delivery?.serviceable && (previewPricing?.deliveryFeeInr ?? delivery.deliveryFeeInr) === 0
                        ? 'Free delivery · Incl. 18% GST'
                        : 'Includes delivery estimate & 18% GST'}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-base tabular-nums shrink-0">
                    {formatInr(earlyTotalDisplay)}
                    <ChevronDown
                      className={`w-4 h-4 text-[#726d64] transition-transform duration-200 ${summaryExpanded ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </span>
                </button>
                {summaryExpanded ? (
                  <div className="px-4 pb-4 pt-2 border-t border-[#e6e3dd] space-y-2 text-xs bg-white/60">
                    <div className="flex justify-between">
                      <span>Items Total (Incl. GST)</span>
                      <span className="tabular-nums">{formatInr(previewPricing?.subtotalInr ?? subtotalInr)}</span>
                    </div>
                    {(previewPricing?.setDiscountInr ?? 0) > 0 ? (
                      <div className="flex justify-between text-[#27AE60]">
                        <span>Room Set Savings</span>
                        <span>-{formatInr(previewPricing!.setDiscountInr)}</span>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-[#4b4842]">
                      <span>Delivery &amp; Placement</span>
                      <span className="tabular-nums">
                        {delivery?.serviceable
                          ? (previewPricing?.deliveryFeeInr ?? delivery.deliveryFeeInr) === 0
                            ? 'FREE'
                            : formatInr(previewPricing?.deliveryFeeInr ?? delivery.deliveryFeeInr)
                          : earlyShippingFallback === 0
                            ? 'FREE above ₹50,000'
                            : formatInr(earlyShippingFallback)}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="lg:col-span-8 space-y-6">
                {/* Step 1: Pincode & Delivery Slot */}
                <section className="border border-[#e6e3dd] p-4 sm:p-6 space-y-4">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#FF7700]" aria-hidden="true" />
                    <span>1. Verify Delivery Pincode &amp; Install Window</span>
                  </h2>
                  <div className="flex gap-2.5 sm:gap-3">
                    <input
                      data-testid="d2c-checkout-pincode"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={pincode}
                      onChange={(e) => {
                        const clean = e.target.value.replace(/\D/g, '').slice(0, 6);
                        setPincode(clean);
                        if (pinError && clean.length === 6) setPinError('');
                      }}
                      onBlur={() => {
                        if (pincode && !/^[1-9][0-9]{5}$/.test(pincode)) {
                          setPinError('Enter a valid 6-digit Indian pincode.');
                        } else {
                          setPinError('');
                        }
                      }}
                      aria-invalid={Boolean(pinError)}
                      placeholder="Enter 6-digit pincode (e.g. 380009)"
                      className="flex-1 min-w-0 min-h-[44px] h-11 border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-base sm:text-sm"
                    />
                    <button
                      type="button"
                      disabled={checkingPin}
                      onClick={handleCheckPin}
                      className="min-h-[44px] h-11 px-5 sm:px-6 rounded-full bg-[#141311] text-white text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer df-squash-press"
                    >
                      {checkingPin ? 'Checking...' : 'Check'}
                    </button>
                  </div>
                  {pinError ? <p className="text-[12px] text-[#E74C3C]">{pinError}</p> : null}

                  {delivery ? (
                    delivery.serviceable ? (
                      <div className="p-4 bg-[#FAF8F5] space-y-3">
                        <p className="text-xs font-semibold text-[#27AE60] flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {delivery.tierName} · {delivery.note} (Lead time: {delivery.leadDays} days)
                          </span>
                        </p>
                        <div className="space-y-2">
                          <p className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">
                            Choose preferred crew installation window
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {delivery.slots.slice(0, 4).map((slot) => (
                              <div key={slot.date} className="border border-[#e6e3dd] bg-white p-2.5 space-y-1.5">
                                <p className="text-xs font-semibold">{slot.date}</p>
                                <div className="flex flex-wrap gap-1.5">
                                  {slot.times.map((t) => (
                                    <button
                                      key={t.time}
                                      type="button"
                                      disabled={t.full}
                                      onClick={() => {
                                        setInstallDate(slot.date);
                                        setInstallTime(t.time);
                                      }}
                                      className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${
                                        installDate === slot.date && installTime === t.time
                                          ? 'bg-[#141311] text-white border-[#141311]'
                                          : t.full
                                            ? 'opacity-40 cursor-not-allowed border-[#e6e3dd]'
                                            : 'border-[#cfc7b8] text-[#4b4842]'
                                      }`}
                                    >
                                      {t.time} ({t.remaining})
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 border border-[#FF7700] bg-[#fff8f1] space-y-2">
                        <p className="text-xs text-[#141311] font-medium">{delivery.note}</p>
                        <button
                          type="button"
                          onClick={(e) => openBag(e.currentTarget)}
                          className="text-xs font-semibold text-[#FF7700] underline cursor-pointer"
                        >
                          Open Quote Bag for B2B / Freight Quote
                        </button>
                      </div>
                    )
                  ) : null}
                </section>

                {/* Step 2: Buyer & Address */}
                <section className="border border-[#e6e3dd] p-6 space-y-4">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <Truck className="w-4 h-4 text-[#FF7700]" aria-hidden="true" />
                    <span>2. Your Details &amp; Delivery Address</span>
                  </h2>
                  {savedAddresses.length > 0 ? (
                    <div className="space-y-2 pb-1">
                      <p className="text-[11px] uppercase tracking-[0.08em] text-[#726d64]">
                        Use a saved address
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {savedAddresses.map((addr) => (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => applySavedAddress(addr)}
                            className="px-3.5 py-2 rounded-full border border-[#cfc7b8] hover:border-[#141311] text-xs text-left bg-[#FAF8F5] cursor-pointer"
                          >
                            <strong>{addr.tag}</strong> · {addr.city} ({addr.pincode})
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      required
                      autoComplete="name"
                      placeholder="Full Name *"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                    />
                    <div>
                      <input
                        required
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        placeholder="10-Digit Mobile Number *"
                        value={mobile}
                        onChange={(e) => {
                          setMobile(e.target.value);
                          if (mobileError) setMobileError('');
                        }}
                        onBlur={() => {
                          const d = mobile.replace(/\D/g, '').slice(-10);
                          if (mobile && !/^[6-9]\d{9}$/.test(d)) {
                            setMobileError('Enter a valid 10-digit Indian mobile number.');
                          } else {
                            setMobileError('');
                          }
                        }}
                        aria-invalid={Boolean(mobileError)}
                        className="w-full min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                      />
                      {mobileError ? <p className="text-[11px] text-[#E74C3C] mt-1">{mobileError}</p> : null}
                    </div>
                  </div>
                  {!isMobileVerified && normalizedInputMobile.length === 10 && (
                    <div className="p-3.5 rounded-lg bg-[#FAF8F5] border border-[#e6e3dd] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#141311]">
                          Verify +91 {normalizedInputMobile} via OTP to secure your order
                        </span>
                        <button
                          type="button"
                          disabled={otpBusy}
                          onClick={handleCheckoutSendOtp}
                          className="h-8 px-4 rounded-full bg-[#141311] text-white text-[11px] font-semibold uppercase tracking-[0.06em] cursor-pointer"
                        >
                          {otpBusy ? 'Sending...' : otpSent ? 'Resend OTP' : 'Send OTP'}
                        </button>
                      </div>
                      {otpSent && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            inputMode="numeric"
                            maxLength={6}
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="Enter 6-digit OTP"
                            className="h-9 px-3 border border-[#cfc7b8] bg-white text-sm tracking-widest w-40 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={otpBusy}
                            onClick={handleCheckoutVerifyOtp}
                            className="h-9 px-4 rounded-full bg-[#FF7700] text-white text-xs font-semibold cursor-pointer"
                          >
                            Verify OTP
                          </button>
                          {devOtpHint && (
                            <span className="text-[11px] text-[#726d64]">Sandbox OTP: {devOtpHint}</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  {isMobileVerified && (
                    <p className="text-xs font-semibold text-[#27AE60] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mobile +91 {normalizedInputMobile} verified</span>
                    </p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="Email (for Receipt & GST Invoice)"
                        value={customerEmail}
                        onChange={(e) => {
                          setCustomerEmail(e.target.value);
                          if (emailError) setEmailError('');
                        }}
                        onBlur={() => {
                          if (customerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
                            setEmailError('Enter a valid email address.');
                          } else {
                            setEmailError('');
                          }
                        }}
                        aria-invalid={Boolean(emailError)}
                        className="w-full min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                      />
                      {emailError ? <p className="text-[11px] text-[#E74C3C] mt-1">{emailError}</p> : null}
                    </div>
                    <input
                      placeholder="Company GSTIN (optional)"
                      value={buyerGstin}
                      onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                      className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm font-mono focus:outline-none"
                    />
                    <input
                      required
                      autoComplete="street-address"
                      placeholder="House / Flat / Street Address *"
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      className="sm:col-span-2 min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                    />
                    <input
                      required
                      autoComplete="address-level2"
                      placeholder="City *"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                    />
                    <select
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="min-h-[44px] h-11 border-b border-[#cfc7b8] bg-transparent text-base sm:text-sm focus:outline-none"
                    >
                      {INDIA_STATES.map((s) => (
                        <option key={s.code} value={s.name}>
                          {s.name} (State {s.code})
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="Landmark"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                    />
                    <input
                      placeholder="Floor (e.g. 4th)"
                      value={floor}
                      onChange={(e) => setFloor(e.target.value)}
                      className="min-h-[44px] h-11 border-b border-[#cfc7b8] text-base sm:text-sm focus:outline-none"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#4b4842] pt-1">
                    <input
                      type="checkbox"
                      checked={hasLift}
                      onChange={(e) => setHasLift(e.target.checked)}
                    />
                    <span>Service lift available for sofa / table entry</span>
                  </label>
                </section>
              </div>

              <aside className="lg:col-span-4 border border-[#e6e3dd] bg-[#FAF8F5] p-6 space-y-5 h-fit">
                <h2 className="text-base font-semibold">Order Summary</h2>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Items Total (Incl. GST)</span>
                    <span>{formatInr(previewPricing?.subtotalInr ?? subtotalInr)}</span>
                  </div>
                  {(previewPricing?.setDiscountInr ?? 0) > 0 ? (
                    <div className="flex justify-between text-[#27AE60]">
                      <span>Room Set Savings</span>
                      <span>-{formatInr(previewPricing!.setDiscountInr)}</span>
                    </div>
                  ) : null}
                  {(previewPricing?.couponDiscountInr ?? 0) > 0 ? (
                    <div className="flex justify-between text-[#27AE60]">
                      <span>Coupon ({previewPricing?.appliedCouponCode})</span>
                      <span>-{formatInr(previewPricing!.couponDiscountInr)}</span>
                    </div>
                  ) : null}
                  {delivery?.serviceable ? (
                    <div className="flex justify-between text-[#5a564f]">
                      <span>Delivery &amp; Room Setup</span>
                      <span>
                        {(previewPricing?.deliveryFeeInr ?? 0) === 0 &&
                        (subtotalInr >= delivery.freeShippingThresholdInr || delivery.deliveryFeeInr === 0)
                          ? 'Free'
                          : formatInr(previewPricing?.deliveryFeeInr ?? delivery.deliveryFeeInr)}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex justify-between pt-2 border-t border-[#e6e3dd] font-semibold">
                    <span>Total to Pay (Incl. GST)</span>
                    <span>{formatInr(previewPricing?.totalInr ?? subtotalInr)}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">
                    Coupon Code (optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="WELCOME5"
                      className="flex-1 min-w-0 h-10 bg-transparent border-b border-[#cfc7b8] text-sm font-mono focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={applyingCoupon || !couponCode.trim()}
                      onClick={async () => {
                        setApplyingCoupon(true);
                        try {
                          await refreshPreview(couponCode);
                        } finally {
                          setApplyingCoupon(false);
                        }
                      }}
                      className="px-4 h-10 rounded-full border border-[#141311] text-xs font-semibold cursor-pointer disabled:opacity-40"
                    >
                      {applyingCoupon ? '...' : 'Apply'}
                    </button>
                  </div>
                  {previewPricing?.couponError ? (
                    <p className="text-[11px] text-[#9e3f2d]">{previewPricing.couponError}</p>
                  ) : null}
                </div>

                <p className="text-[11.5px] text-[#5a564f] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#27AE60] shrink-0" />
                  <span>Prices include 18% GST. Best available set or coupon discount is applied automatically.</span>
                </p>

                <button
                  type="submit"
                  disabled={placing || !delivery?.serviceable || !isMobileVerified}
                  data-testid="d2c-checkout-place-order"
                  className="w-full min-h-[44px] h-12 rounded-full bg-[#141311] lg:bg-[#FF7700] lg:hover:bg-[#e56a00] hover:bg-[#FF7700] disabled:opacity-50 text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer transition-colors df-squash-press"
                >
                  {placing ? 'Securing Slot...' : 'Continue to Payment'}
                </button>
              </aside>
            </form>
          )}
        </div>
      </main>
      <D2cFooter />

      {bagItems.length > 0 ? (
        <div
          data-testid="d2c-checkout-mobile-bar"
          className="lg:hidden fixed inset-x-0 bottom-0 z-45 bg-white/95 backdrop-blur-md border-t border-[#e6e3dd] px-4 pt-2.5 df-safe-bottom shadow-[0_-8px_24px_rgba(20,19,17,0.08)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-[#726d64] truncate">
                {delivery?.serviceable
                  ? (previewPricing?.deliveryFeeInr ?? delivery.deliveryFeeInr) === 0
                    ? 'Free shipping · Incl. GST'
                    : `+ ${formatInr(previewPricing?.deliveryFeeInr ?? delivery.deliveryFeeInr)} shipping`
                  : 'Enter pincode for slot'}
              </p>
              <p className="text-[16px] font-semibold text-[#141311] tabular-nums">
                {formatInr(earlyTotalDisplay)}
              </p>
            </div>
            <button
              type="submit"
              form="d2c-checkout-form"
              disabled={placing || !delivery?.serviceable || !isMobileVerified}
              className="min-h-[44px] h-11 px-5 rounded-full bg-[#FF7700] hover:bg-[#e56a00] disabled:opacity-50 text-white text-[12px] font-semibold uppercase tracking-[0.08em] shrink-0 whitespace-nowrap df-squash-press cursor-pointer"
            >
              {placing ? 'Securing...' : 'Continue to Pay'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
