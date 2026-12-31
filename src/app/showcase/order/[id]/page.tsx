'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { CheckCircle2, CreditCard, Download, LifeBuoy, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ShowcaseNavbar } from '@/components/showcase/ShowcaseNavbar';
import { D2cFooter } from '@/components/showcase/D2cFooter';
import { DetailListSkeleton } from '@/components/showcase/ShowcaseSkeletons';
import { formatInr } from '@/components/showcase/quotePricing';

interface OrderDetailPayload {
  id: string;
  status: string;
  paymentStatus: string;
  totalInr: number;
  installDate: string | null;
  installTime: string | null;
  placedAt: string;
  isOwner: boolean;
  canSelfCancel?: boolean;
  customerName: string;
  installInfo?: {
    status: string;
    statusLabel: string;
    crewNames: string[];
    vehicleNumber: string | null;
    partnerName: string | null;
    deliveryOtpCode: string | null;
    otpVerified: boolean;
    checklistDoneCount: number;
    checklistTotalCount: number;
    checklist: Array<{ key: string; label: string; done: boolean }>;
    afterPhotoUrls: string[];
    customerSignName: string | null;
    customerRating: number | null;
    customerFeedback: string | null;
  } | null;
  documents: Array<{ id: string; number: string; kind: string }>;
  lines: Array<{
    id: string;
    title: string;
    sizeLabel: string;
    shadeName: string;
    qty: number;
    lineInr: number;
    stages: Array<{ name: string }>;
    currentStageIndex: number;
  }>;
}

export default function ShowcaseOrderTrackingPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id || '';
  const [order, setOrder] = useState<OrderDetailPayload | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [claimOpen, setClaimOpen] = useState(false);
  const [claimTopic, setClaimTopic] = useState('Transit Damage / Replacement');
  const [claimMsg, setClaimMsg] = useState('');
  const [ratingVal, setRatingVal] = useState(5);
  const [feedbackVal, setFeedbackVal] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);

  const loadOrder = useCallback(() => {
    if (!orderId) return;
    setLoading(true);
    fetch(`/api/showcase/order/${encodeURIComponent(orderId)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (res.status === 401) {
          setUnauthorized(true);
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => setOrder(data))
      .finally(() => setLoading(false));
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleSelfCancel = async () => {
    if (!order) return;
    setBusy(true);
    try {
      const res = await fetch('/api/showcase/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel_order', orderId: order.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || 'Could not cancel order.');
        return;
      }
      toast.success(`Order ${order.id} cancelled.`);
      loadOrder();
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/showcase/order/${encodeURIComponent(order.id)}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: claimTopic, message: claimMsg }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || 'Could not submit request.');
        return;
      }
      toast.success(`Support ticket ${json.ticket?.ticketCode || ''} created.`);
      setClaimOpen(false);
      setClaimMsg('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-28 pb-20 px-5 sm:px-8 lg:px-12">
        <div className="max-w-4xl mx-auto space-y-8">
          {loading ? (
            <DetailListSkeleton />
          ) : unauthorized ? (
            <div className="border border-[#e6e3dd] p-8 space-y-4">
              <h1 className="text-xl font-medium">Sign in to view order {orderId}</h1>
              <p className="text-sm text-[#5a564f]">
                For your privacy, order tracking and GST invoices require signing in with your order mobile number.
              </p>
              <Link
                href={`/showcase/login?next=${encodeURIComponent(`/showcase/order/${orderId}`)}`}
                className="inline-flex min-h-[44px] px-6 rounded-full bg-[#FF7700] text-white text-xs font-semibold uppercase tracking-[0.08em] items-center"
              >
                Sign in with Mobile OTP
              </Link>
            </div>
          ) : !order ? (
            <div className="border border-[#e6e3dd] p-8 space-y-3">
              <h1 className="text-xl font-medium">Order not found</h1>
              <Link href="/showcase" className="text-xs text-[#FF7700] underline">
                Return to Showcase
              </Link>
            </div>
          ) : (
            <>
              <header className="border-b border-[#e6e3dd] pb-6 flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                    Order Tracking · {order.status.replace(/_/g, ' ')} · Payment {order.paymentStatus}
                  </p>
                  <h1
                    data-testid="d2c-order-tracking-id"
                    className="text-[clamp(1.85rem,3vw,2.5rem)] font-normal tracking-[-0.03em]"
                  >
                    {order.id}
                  </h1>
                  <p className="text-xs text-[#5a564f]">
                    Placed {order.placedAt.slice(0, 10)} · Recipient: {order.customerName}
                  </p>
                </div>
                <div className="text-right space-y-2">
                  <div>
                    <p className="text-xs uppercase tracking-[0.1em] text-[#726d64]">Total (Incl. GST)</p>
                    <p className="text-2xl font-semibold">{formatInr(order.totalInr)}</p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    {order.status === 'awaiting_payment' && (
                      <Link
                        href={`/showcase/checkout/pay?orderId=${encodeURIComponent(order.id)}`}
                        className="min-h-[44px] h-11 px-4 rounded-full bg-[#FF7700] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Complete / Retry Payment</span>
                      </Link>
                    )}
                    {order.canSelfCancel && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleSelfCancel}
                        className="min-h-[44px] h-10 px-4 rounded-full border border-[#E74C3C] text-[#E74C3C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>Cancel Order</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setClaimOpen((v) => !v)}
                      className="min-h-[44px] h-10 px-4 rounded-full border border-[#141311] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <LifeBuoy className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Need Help / Claim</span>
                    </button>
                  </div>
                </div>
              </header>

              {claimOpen && (
                <form
                  onSubmit={handleSubmitClaim}
                  className="border border-[#e6e3dd] bg-[#FAF8F5] p-5 space-y-3"
                >
                  <h2 className="text-sm font-semibold">Raise Support or Return / Damage Claim</h2>
                  <select
                    value={claimTopic}
                    onChange={(e) => setClaimTopic(e.target.value)}
                    className="w-full min-h-[44px] h-11 px-3 border border-[#cfc7b8] bg-white text-base sm:text-xs"
                  >
                    <option value="Transit Damage / Replacement">Transit Damage / Replacement</option>
                    <option value="Install Slot Change">Install Slot Change</option>
                    <option value="Return / Refund Request">Return / Refund Request</option>
                    <option value="General Order Query">General Order Query</option>
                  </select>
                  <textarea
                    required
                    rows={3}
                    value={claimMsg}
                    onChange={(e) => setClaimMsg(e.target.value)}
                    placeholder="Describe your request or issue (at least 10 characters)..."
                    className="w-full p-3 border border-[#cfc7b8] bg-white text-base sm:text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setClaimOpen(false)}
                      className="min-h-[44px] h-10 px-4 rounded-full border border-[#cfc7b8] text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[44px] h-10 px-5 rounded-full bg-[#FF7700] text-white text-xs font-semibold cursor-pointer"
                    >
                      Submit Request
                    </button>
                  </div>
                </form>
              )}

              {order.installDate ? (
                <div className="p-4 bg-[#FAF8F5] border border-[#e6e3dd] space-y-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      Scheduled Delivery &amp; Crew Assembly:{' '}
                      <strong>{order.installDate}</strong> ({order.installTime || 'TBD'})
                    </div>
                    {order.installInfo && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-black text-white">
                        {order.installInfo.statusLabel}
                      </span>
                    )}
                  </div>
                  {order.installInfo && (
                    <div className="text-xs text-[#5a564f] space-y-1.5 pt-1 border-t border-[#e6e3dd]">
                      {(order.installInfo.crewNames.length > 0 || order.installInfo.vehicleNumber) && (
                        <div>
                          Assigned Team:{' '}
                          <strong>{order.installInfo.crewNames.join(', ') || order.installInfo.partnerName || 'D\'furn Crew'}</strong>
                          {order.installInfo.vehicleNumber ? ` · Vehicle ${order.installInfo.vehicleNumber}` : ''}
                        </div>
                      )}
                      {order.installInfo.deliveryOtpCode && (
                        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#141311] text-[#141311]">
                          <span>Handover OTP for Installation Crew:</span>
                          <strong className="font-mono text-sm tracking-widest text-[#FF7700]">
                            {order.installInfo.deliveryOtpCode}
                          </strong>
                        </div>
                      )}
                      {order.installInfo.status === 'installed' && (
                        <div className="space-y-2 pt-1">
                          <div className="text-[#27AE60] font-semibold">
                            Installed &amp; Signed Off ({order.installInfo.checklistDoneCount}/{order.installInfo.checklistTotalCount} checks verified)
                            {order.installInfo.customerSignName ? ` · Receiver: ${order.installInfo.customerSignName}` : ''}
                          </div>
                          {order.installInfo.afterPhotoUrls.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {order.installInfo.afterPhotoUrls.map((u, idx) => (
                                <a key={idx} href={u} target="_blank" rel="noopener noreferrer" className="w-16 h-16 border border-[#e6e3dd] overflow-hidden">
                                  <img src={u} alt={`Installed proof ${idx + 1}`} className="w-full h-full object-cover" />
                                </a>
                              ))}
                            </div>
                          )}
                          {order.isOwner && !order.installInfo.customerRating && !feedbackSent && (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                setBusy(true);
                                try {
                                  const res = await fetch(`/api/showcase/order/${encodeURIComponent(order.id)}`, {
                                    method: 'PATCH',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ rating: ratingVal, feedback: feedbackVal }),
                                  });
                                  if (res.ok) {
                                    toast.success('Thank you for rating your installation!');
                                    setFeedbackSent(true);
                                    loadOrder();
                                  }
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              className="pt-2 border-t border-[#e6e3dd] flex flex-wrap items-center gap-2"
                            >
                              <select
                                value={ratingVal}
                                onChange={(e) => setRatingVal(Number(e.target.value))}
                                className="h-9 px-2.5 border border-[#cfc7b8] bg-white text-xs"
                              >
                                {[5, 4, 3, 2, 1].map((n) => (
                                  <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>
                                ))}
                              </select>
                              <input
                                value={feedbackVal}
                                onChange={(e) => setFeedbackVal(e.target.value)}
                                placeholder="Share installation feedback (optional)"
                                className="flex-1 min-w-[180px] h-9 px-3 border border-[#cfc7b8] bg-white text-xs"
                              />
                              <button
                                type="submit"
                                disabled={busy}
                                className="h-9 px-4 rounded-full bg-black text-white text-xs font-semibold cursor-pointer"
                              >
                                Submit Rating
                              </button>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : null}

              <section className="space-y-4">
                {order.lines.map((line) => (
                  <div key={line.id} className="border border-[#e6e3dd] p-6 space-y-4">
                    <div className="flex justify-between gap-4">
                      <div>
                        <h2 className="text-base font-semibold">
                          {line.qty}x {line.title}
                        </h2>
                        <p className="text-xs text-[#5a564f]">
                          {line.sizeLabel} · {line.shadeName}
                        </p>
                      </div>
                      <p className="text-sm font-semibold">{formatInr(line.lineInr)}</p>
                    </div>

                    {line.stages.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
                        {line.stages.map((st, idx) => {
                          const done = idx < line.currentStageIndex;
                          const current = idx === line.currentStageIndex;
                          return (
                            <div
                              key={st.name}
                              className={`p-2.5 border text-[11px] space-y-1 ${
                                done
                                  ? 'border-[#27AE60] bg-[#27AE60]/5 text-[#141311]'
                                  : current
                                    ? 'border-[#FF7700] bg-[#FF7700]/10 font-semibold text-[#141311]'
                                    : 'border-[#e6e3dd] text-[#726d64]'
                              }`}
                            >
                              <div className="flex items-center gap-1">
                                {done ? <CheckCircle2 className="w-3 h-3 text-[#27AE60]" /> : null}
                                <span>{idx + 1}. {st.name}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ))}
              </section>

              {order.isOwner && order.documents.length > 0 ? (
                <section className="flex flex-wrap gap-3">
                  {order.documents.map((doc) => (
                    <a
                      key={doc.id}
                      href={`/api/showcase/account/orders/${order.id}/pdf?kind=${doc.kind}`}
                      className="min-h-[44px] h-11 px-5 rounded-full border border-[#141311] text-xs font-medium inline-flex items-center gap-2 hover:bg-black/5"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download {doc.kind} ({doc.number})</span>
                    </a>
                  ))}
                </section>
              ) : null}
            </>
          )}
        </div>
      </main>
      <D2cFooter />
    </div>
  );
}
