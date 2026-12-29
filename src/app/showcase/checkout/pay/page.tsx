'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { ShowcaseNavbar } from '@/components/showcase/ShowcaseNavbar';
import { D2cFooter } from '@/components/showcase/D2cFooter';
import { DetailListSkeleton } from '@/components/showcase/ShowcaseSkeletons';
import { useShowcase } from '@/components/showcase/ShowcaseContext';
import { formatInr } from '@/components/showcase/quotePricing';

interface PaymentOrderSession {
  mode: 'live' | 'sandbox';
  keyId: string;
  gatewayOrderId: string;
  amountPaise: number;
  orderId: string;
  customerName: string;
  customerEmail: string;
  mobile: string;
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

function CheckoutPayInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId') || '';
  const { clearBag, trackD2cEvent } = useShowcase();

  const [session, setSession] = useState<PaymentOrderSession | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!orderId) {
      setError('Missing orderId.');
      setBusy(false);
      return;
    }
    fetch('/api/showcase/checkout/create-payment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Could not initiate payment.');
        setSession(json as PaymentOrderSession);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Payment setup failed.'))
      .finally(() => setBusy(false));
  }, [orderId]);

  const handleOpenRazorpay = () => {
    if (!session) return;
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => {
      if (!window.Razorpay) {
        toast.error('Razorpay SDK failed to load.');
        return;
      }
      const rzp = new window.Razorpay({
        key: session.keyId,
        amount: session.amountPaise,
        currency: 'INR',
        name: "D'furn Modular Systems",
        description: `Order ${session.orderId}`,
        order_id: session.gatewayOrderId,
        prefill: {
          name: session.customerName,
          email: session.customerEmail,
          contact: session.mobile,
        },
        handler: () => {
          trackD2cEvent('purchase', {
            meta: { orderId: session.orderId, valueInr: Math.round(session.amountPaise / 100) },
          });
          clearBag();
          router.push(`/showcase/order/${session.orderId}`);
        },
      });
      rzp.open();
    };
    document.body.appendChild(script);
  };

  const handleSandboxSuccess = async () => {
    if (!session) return;
    setBusy(true);
    try {
      const res = await fetch('/api/showcase/checkout/create-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: session.orderId, simulateSandboxSuccess: true }),
      });
      if (!res.ok) {
        toast.error('Sandbox payment simulation failed.');
        return;
      }
      trackD2cEvent('purchase', {
        meta: { orderId: session.orderId, valueInr: Math.round(session.amountPaise / 100) },
      });
      clearBag();
      toast.success(`Payment confirmed for ${session.orderId}`);
      router.push(`/showcase/order/${session.orderId}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-24 sm:pt-28 pb-20 px-4 sm:px-8 lg:px-12">
        <div className="max-w-lg mx-auto border border-[#e6e3dd] p-5 sm:p-8 space-y-6">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
            Secure Payment
          </p>
          {busy ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-7 w-44 rounded df-skeleton-pulse" />
              <div className="h-10 w-36 rounded df-skeleton-pulse" />
              <div className="h-12 w-full rounded-full df-skeleton-pulse" />
            </div>
          ) : error ? (
            <p className="text-sm text-[#E74C3C]">{error}</p>
          ) : session ? (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-medium">Order {session.orderId}</h1>
                <p className="text-3xl font-semibold">
                  {formatInr(Math.round(session.amountPaise / 100))}
                </p>
                <p className="text-xs text-[#5a564f]">Inclusive of 18% GST and verified delivery tier</p>
              </div>

              {session.mode === 'live' ? (
                <button
                  type="button"
                  onClick={handleOpenRazorpay}
                  className="w-full min-h-[44px] h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer df-squash-press"
                >
                  Pay with Razorpay (UPI / Cards / NetBanking)
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-[#fff4eb] border border-[#FF7700]/40 text-xs text-[#141311]">
                    Dev Sandbox Mode (RAZORPAY_KEY_ID not set). Simulate captured webhook below.
                  </div>
                  <button
                    type="button"
                    data-testid="d2c-sandbox-pay-success"
                    onClick={handleSandboxSuccess}
                    className="w-full min-h-[44px] h-12 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer df-squash-press"
                  >
                    Complete Sandbox Payment
                  </button>
                </div>
              )}

              <p className="text-[11px] text-[#5a564f] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#27AE60]" />
                <span>Orders unpaid after 48 hours expire automatically to release installation capacity.</span>
              </p>
            </>
          ) : null}
        </div>
      </main>
      <D2cFooter />
    </div>
  );
}

export default function ShowcaseCheckoutPayPage() {
  return (
    <Suspense fallback={<DetailListSkeleton />}>
      <CheckoutPayInner />
    </Suspense>
  );
}
