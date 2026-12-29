'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Download, LogOut, MapPin, Package, ShieldAlert, Trash2, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { ShowcaseNavbar } from './ShowcaseNavbar';
import { D2cFooter } from './D2cFooter';
import { DetailListSkeleton } from './ShowcaseSkeletons';
import { useShowcase } from './ShowcaseContext';
import { formatInr } from './quotePricing';

interface AccountPayload {
  customer: {
    id: string;
    mobile: string;
    name: string;
    email: string;
    buyerGstin: string | null;
    marketingOptIn: boolean;
    whatsappUpdates: boolean;
    addresses: Array<{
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
    }>;
  };
  orders: Array<{
    id: string;
    status: string;
    paymentStatus: string;
    totalInr: number;
    installDay: string | null;
    installSlot: string | null;
    placedAt: string;
    canSelfCancel: boolean;
    lines: Array<{
      id: string;
      title: string;
      sizeLabel: string;
      shadeName: string;
      qty: number;
      lineInr: number;
      currentStageIndex: number;
    }>;
    documents: Array<{ id: string; number: string; kind: string }>;
  }>;
  tickets: Array<{
    id: string;
    ticketCode: string;
    topic: string;
    status: string;
    createdAt: string;
  }>;
  dataRequests: Array<{
    id: string;
    kind: string;
    status: string;
    dueAt: string;
  }>;
}

export function AccountDashboardClient() {
  const router = useRouter();
  const { setAuthenticatedUser } = useShowcase();
  const [data, setData] = useState<AccountPayload | null>(null);
  const [wishlist, setWishlist] = useState<Array<{ id: string; product?: { slug: string; name: string; tagline: string } }>>([]);
  const [ordersLimit, setOrdersLimit] = useState(10);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [buyerGstin, setBuyerGstin] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [whatsappUpdates, setWhatsappUpdates] = useState(false);

  const [addrForm, setAddrForm] = useState({
    tag: 'Home',
    line1: '',
    city: '',
    state: 'Gujarat',
    stateCode: '24',
    pincode: '',
    floor: '',
    hasLift: false,
  });

  const loadAccount = useCallback(async (limit = 10) => {
    setLoading(true);
    try {
      const [res, wlRes] = await Promise.all([
        fetch(`/api/showcase/account?limit=${limit}&offset=0`, { cache: 'no-store' }),
        fetch('/api/showcase/wishlist', { cache: 'no-store' }),
      ]);
      if (res.status === 401) {
        setData(null);
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as AccountPayload;
      setData(json);
      setName(json.customer.name);
      setEmail(json.customer.email);
      setBuyerGstin(json.customer.buyerGstin || '');
      setMarketingOptIn(json.customer.marketingOptIn);
      setWhatsappUpdates(json.customer.whatsappUpdates);
      if (wlRes.ok) {
        const wlJson = await wlRes.json().catch(() => null);
        if (wlJson?.ok && Array.isArray(wlJson.items)) {
          setWishlist(wlJson.items);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccount(ordersLimit);
  }, [loadAccount, ordersLimit]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    try {
      const res = await fetch('/api/showcase/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_profile',
          name,
          email,
          buyerGstin,
          marketingOptIn,
          whatsappUpdates,
        }),
      });
      if (!res.ok) {
        toast.error('Failed to update profile.');
        return;
      }
      toast.success('Profile preferences updated.');
      await loadAccount();
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    try {
      const res = await fetch('/api/showcase/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_address', ...addrForm }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || 'Could not save address.');
        return;
      }
      toast.success('Address saved.');
      setAddrForm({
        tag: 'Home',
        line1: '',
        city: '',
        state: 'Gujarat',
        stateCode: '24',
        pincode: '',
        floor: '',
        hasLift: false,
      });
      await loadAccount();
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    await fetch('/api/showcase/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_address', addressId }),
    });
    await loadAccount();
  };

  const handleCancelOrder = async (orderId: string) => {
    setBusyAction(true);
    try {
      const res = await fetch('/api/showcase/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel_order', orderId }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || 'Unable to cancel order.');
        return;
      }
      toast.success(`Order ${orderId} cancelled.`);
      await loadAccount();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSignOutEverywhere = async () => {
    await fetch('/api/showcase/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'sign_out_everywhere' }),
    });
    setAuthenticatedUser(null);
    toast.success('All active sessions revoked.');
    router.push('/showcase/login');
  };

  const handleRemoveWishlist = async (slug: string) => {
    const snapshot = wishlist;
    // Optimistic UI removal before server responds
    setWishlist((prev) => prev.filter((w) => w.product?.slug !== slug));
    try {
      const res = await fetch(`/api/showcase/wishlist?slug=${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Remove failed');
      toast.success('Removed from wishlist.');
    } catch {
      setWishlist(snapshot);
      toast.error('Could not remove item. Please retry.');
    }
  };

  const handleDpdpRequest = async (kind: 'copy' | 'deletion') => {
    const res = await fetch('/api/showcase/account/data-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind }),
    });
    if (res.ok) {
      toast.success(
        kind === 'copy'
          ? 'Data export request logged (30-day DPDP SLA).'
          : 'Data deletion request logged (30-day DPDP SLA).'
      );
      await loadAccount();
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-28 pb-20 px-5 sm:px-8 lg:px-12">
        <div className="max-w-5xl mx-auto space-y-10">
          {loading ? (
            <DetailListSkeleton />
          ) : !data ? (
            <div className="border border-[#e6e3dd] p-8 space-y-4 max-w-lg">
              <h1 className="text-2xl font-medium">Sign in required</h1>
              <p className="text-sm text-[#5a564f]">
                Verify your 10-digit mobile OTP to inspect orders, GST invoices, installation slots, and saved addresses.
              </p>
              <Link
                href="/showcase/login?next=/showcase/account"
                className="inline-flex h-11 px-6 rounded-full bg-[#FF7700] text-white text-xs font-semibold uppercase tracking-[0.08em] items-center"
              >
                Sign in with OTP
              </Link>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e6e3dd] pb-6">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
                    Verified Account · +91 {data.customer.mobile}
                  </p>
                  <h1 className="text-[clamp(1.85rem,3vw,2.6rem)] font-normal tracking-[-0.03em]">
                    Welcome, {data.customer.name || 'Member'}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={handleSignOutEverywhere}
                  className="h-10 px-5 rounded-full border border-[#141311] text-xs font-semibold uppercase tracking-[0.08em] inline-flex items-center gap-2 hover:bg-black/5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign out everywhere</span>
                </button>
              </header>

              {/* Orders */}
              <section className="space-y-4">
                <h2 className="text-lg font-medium flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#FF7700]" aria-hidden="true" />
                  <span>Your Orders ({data.orders.length})</span>
                </h2>
                {data.orders.length === 0 ? (
                  <div className="p-6 border border-[#e6e3dd] text-sm text-[#5a564f]">
                    No online orders yet.{' '}
                    <Link href="/showcase/products" className="text-[#FF7700] underline">
                      Browse pieces
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.orders.map((order) => (
                      <div key={order.id} className="border border-[#e6e3dd] p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0ede6] pb-3">
                          <div>
                            <Link
                              href={`/showcase/order/${order.id}`}
                              className="text-base font-semibold hover:text-[#FF7700]"
                            >
                              {order.id}
                            </Link>
                            <p className="text-xs text-[#726d64]">
                              Placed {order.placedAt.slice(0, 10)} · Status:{' '}
                              <span className="uppercase font-medium text-[#141311]">
                                {order.status.replace(/_/g, ' ')}
                              </span>{' '}
                              · Payment: {order.paymentStatus}
                            </p>
                          </div>
                          <p className="text-base font-semibold">{formatInr(order.totalInr)}</p>
                        </div>

                        <ul className="space-y-1.5 text-sm text-[#4b4842]">
                          {order.lines.map((l) => (
                            <li key={l.id} className="flex justify-between gap-4">
                              <span>
                                {l.qty}x {l.title} · {l.sizeLabel} · {l.shadeName}
                              </span>
                              <span className="font-mono text-xs">{formatInr(l.lineInr)}</span>
                            </li>
                          ))}
                        </ul>

                        {order.installDay ? (
                          <p className="text-xs text-[#5a564f]">
                            Delivery / Crew Install Window: {order.installDay} ({order.installSlot || 'TBD'})
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-2.5 pt-2">
                          {order.documents.map((doc) => (
                            <a
                              key={doc.id}
                              href={`/api/showcase/account/orders/${order.id}/pdf?kind=${doc.kind}`}
                              className="h-9 px-4 rounded-full border border-[#cfc7b8] hover:border-[#141311] text-xs font-medium inline-flex items-center gap-1.5"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {doc.kind === 'invoice'
                                  ? 'Tax Invoice'
                                  : doc.kind === 'credit_note'
                                    ? 'Credit Note'
                                    : 'Receipt'}{' '}
                                ({doc.number})
                              </span>
                            </a>
                          ))}
                          <Link
                            href={`/showcase/order/${order.id}`}
                            className="h-9 px-4 rounded-full bg-[#141311] text-white text-xs font-medium inline-flex items-center"
                          >
                            Track Order
                          </Link>
                          {order.canSelfCancel ? (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleCancelOrder(order.id)}
                              className="h-9 px-4 rounded-full border border-[#E74C3C] text-[#E74C3C] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#E74C3C]/5"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Cancel Order (24h Window)</span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {data.orders.length >= ordersLimit ? (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setOrdersLimit((l) => l + 10)}
                      className="min-h-[44px] px-5 rounded-full border border-[#cfc7b8] text-xs font-medium hover:border-[#FF7700] cursor-pointer"
                    >
                      Load older orders
                    </button>
                  </div>
                ) : null}
              </section>

              {/* Profile + Addresses Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <section className="border border-[#e6e3dd] p-6 space-y-4">
                  <h2 className="text-base font-semibold">Profile &amp; GSTIN Preferences</h2>
                  <form onSubmit={handleSaveProfile} className="space-y-3.5">
                    <div>
                      <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">Name</label>
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full h-10 border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">Email</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full h-10 border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">
                        Buyer GSTIN (optional, for B2B tax credit)
                      </label>
                      <input
                        value={buyerGstin}
                        onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                        placeholder="24AABCU9603R1ZM"
                        className="w-full h-10 border-b border-[#cfc7b8] focus:border-[#141311] focus:outline-none text-sm font-mono"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-[#4b4842] pt-1">
                      <input
                        type="checkbox"
                        checked={whatsappUpdates}
                        onChange={(e) => setWhatsappUpdates(e.target.checked)}
                      />
                      <span>Send factory milestone &amp; delivery SMS/WhatsApp updates</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-[#4b4842]">
                      <input
                        type="checkbox"
                        checked={marketingOptIn}
                        onChange={(e) => setMarketingOptIn(e.target.checked)}
                      />
                      <span>Receive new fabric book releases &amp; seasonal previews</span>
                    </label>
                      <button
                        type="submit"
                        disabled={busyAction}
                        className="min-h-[44px] h-11 px-6 rounded-full bg-[#FF7700] hover:bg-[#e56a00] text-white text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer df-squash-press"
                      >
                        Save Preferences
                      </button>
                  </form>
                </section>

                <section className="border border-[#e6e3dd] p-6 space-y-4">
                  <h2 className="text-base font-semibold flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#FF7700]" aria-hidden="true" />
                    <span>Saved Addresses ({data.customer.addresses.length})</span>
                  </h2>
                  <div className="space-y-2">
                    {data.customer.addresses.map((a) => (
                      <div key={a.id} className="p-3 bg-[#FAF8F5] flex justify-between gap-3 text-xs">
                        <div>
                          <p className="font-semibold">
                            {a.tag} · {a.pincode}
                          </p>
                          <p className="text-[#5a564f]">
                            {a.line1}, {a.city}, {a.state}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(a.id)}
                          aria-label="Delete address"
                          className="text-[#726d64] hover:text-[#E74C3C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddAddress} className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#f0ede6]">
                    <input
                      placeholder="Address line"
                      value={addrForm.line1}
                      onChange={(e) => setAddrForm((p) => ({ ...p, line1: e.target.value }))}
                      className="col-span-2 h-9 border-b border-[#cfc7b8] text-xs focus:outline-none"
                    />
                    <input
                      placeholder="City"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                      className="h-9 border-b border-[#cfc7b8] text-xs focus:outline-none"
                    />
                    <input
                      placeholder="6-digit Pincode"
                      value={addrForm.pincode}
                      onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                      className="h-9 border-b border-[#cfc7b8] text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busyAction}
                      className="col-span-2 h-9 rounded-full bg-[#141311] text-white text-xs font-medium cursor-pointer"
                    >
                      Add Delivery Address
                    </button>
                  </form>
                </section>
              </div>

              {/* Saved Wishlist */}
              <section className="border border-[#e6e3dd] p-6 space-y-4">
                <h2 className="text-base font-semibold">Saved Wishlist ({wishlist.length})</h2>
                {wishlist.length === 0 ? (
                  <p className="text-xs text-[#5a564f]">No saved pieces in your wishlist yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {wishlist.map((w) => (
                      <div
                        key={w.id}
                        className="p-3.5 bg-[#FAF8F5] flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/showcase/products/${w.product?.slug || ''}`}
                            className="font-semibold text-[#141311] hover:text-[#FF7700] block truncate"
                          >
                            {w.product?.name || 'Saved Piece'}
                          </Link>
                          {w.product?.tagline && (
                            <span className="text-[#5a564f] block truncate">{w.product.tagline}</span>
                          )}
                        </div>
                        {w.product?.slug && (
                          <button
                            type="button"
                            onClick={() => handleRemoveWishlist(w.product!.slug)}
                            className="text-[#726d64] hover:text-[#E74C3C] shrink-0 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* DPDP Privacy */}
              <section className="border border-[#e6e3dd] p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#FF7700]" aria-hidden="true" />
                    <span>Privacy &amp; Data Rights (DPDP Act)</span>
                  </p>
                  <p className="text-xs text-[#5a564f]">
                    Request an archive of your personal data or initiate account erasure within 30 days.
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleDpdpRequest('copy')}
                    className="h-9 px-4 rounded-full border border-[#141311] text-xs font-medium cursor-pointer"
                  >
                    Download My Data
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDpdpRequest('deletion')}
                    className="h-9 px-4 rounded-full border border-[#E74C3C] text-[#E74C3C] text-xs font-medium cursor-pointer"
                  >
                    Request Erasure
                  </button>
                </div>
              </section>
            </>
          )}
        </div>
      </main>
      <D2cFooter />
    </div>
  );
}
