'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle, StatusBadge } from './AdminUIPrimitives';
import { isDpdpOverdue } from '@/lib/d2c/ops-rules';

export default function SupportClient({
  initialTickets,
  initialDealers,
  initialDataRequests,
  initialSubscribers,
  initialReviews = [],
  canEdit,
}: {
  initialTickets: any[];
  initialDealers: any[];
  initialDataRequests: any[];
  initialSubscribers: any[];
  initialReviews?: any[];
  canEdit: boolean;
}) {
  const [tab, setTab] = useState<'tickets' | 'dealers' | 'dpdp' | 'newsletter' | 'reviews'>('tickets');
  const [tickets, setTickets] = useState(initialTickets);
  const [dealers, setDealers] = useState(initialDealers);
  const [dataRequests, setDataRequests] = useState(initialDataRequests);
  const [reviews, setReviews] = useState(initialReviews);
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/support');
    const data = await res.json();
    if (data.ok) {
      setTickets(data.tickets);
      setDealers(data.dealers);
      setDataRequests(data.dataRequests);
    }
  };

  const updateTicketStatus = async (id: string, status: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'ticket', id, status }),
      });
      if (res.ok) {
        toast.success(`Ticket marked ${status}.`);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const completeDpdp = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'data_request', id }),
      });
      if (res.ok) {
        toast.success('DPDP request marked done.');
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const convertDealer = async (id: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'convert_dealer', id }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Converted to ERP Enquiry ${data.enquiryNumber}`);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const moderateReview = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
        toast.success(`Review marked ${status}.`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Customer Support, Dealers & Privacy Requests"
        subtitle="Manage customer support tickets, trade enquiries, verified reviews, 30-day data requests, and newsletter signups."
      />

      <PillToggle
        options={[
          { value: 'tickets', label: `Tickets (${tickets.length})` },
          { value: 'reviews', label: `Reviews (${reviews.length})` },
          { value: 'dealers', label: `Dealer Enquiries (${dealers.length})` },
          { value: 'dpdp', label: `Data Requests (${dataRequests.length})` },
          { value: 'newsletter', label: `Newsletter (${initialSubscribers.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'tickets' && (
        <div role="region" aria-label="Support tickets" tabIndex={0} className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Topic &amp; Message</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Update</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 px-4 font-bold">{t.ticketCode}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{t.topic}</div>
                    <div className="text-[12px] text-[#6B7280]">{t.message}</div>
                  </td>
                  <td className="py-3 px-4">
                    {t.mobile} · {t.preferredContact.toUpperCase()}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge
                      tone={t.status === 'Resolved' ? 'green' : t.status === 'Replied' ? 'orange' : 'red'}
                      label={t.status}
                    />
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right space-x-1.5">
                      {['Open', 'Replied', 'Resolved'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateTicketStatus(t.id, st)}
                          className={`h-7 px-2.5 rounded text-[11.5px] font-semibold cursor-pointer ${
                            t.status === st ? 'bg-[#000000] text-white' : 'border border-[#D8D3CB]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </td>
                  )}
                </tr>
              ))}
              {tickets.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6B7280]">No support tickets yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'dealers' && (
        <div role="region" aria-label="Dealer enquiries" tabIndex={0} className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-[13px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">Firm / Contact</th>
                <th className="py-3 px-4">City / GSTIN</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">ERP Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {dealers.map((d) => (
                <tr key={d.id}>
                  <td className="py-3 px-4">
                    <div className="font-bold">{d.firm || d.name}</div>
                    <div className="text-[12px] text-[#6B7280]">{d.mobile} · {d.email}</div>
                  </td>
                  <td className="py-3 px-4">{d.city} · {d.gstin || '–'}</td>
                  <td className="py-3 px-4">
                    <StatusBadge tone={d.status === 'CONVERTED' ? 'green' : 'orange'} label={d.status} />
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      {d.status !== 'CONVERTED' ? (
                        <button
                          type="button"
                          onClick={() => convertDealer(d.id)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#FF7700] text-white text-[12px] font-semibold cursor-pointer"
                        >
                          Send to ERP Enquiries
                        </button>
                      ) : (
                        <Link
                          href="/enquiries"
                          className="text-[12px] font-semibold text-[#27AE60] hover:underline"
                        >
                          View in ERP Enquiries &rarr;
                        </Link>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {dealers.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-[#6B7280]">No dealer applications yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'dpdp' && (
        <div role="region" aria-label="Customer data requests" tabIndex={0} className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-[13px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">Mobile</th>
                <th className="py-3 px-4">Request</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {dataRequests.map((dr) => {
                const overdue = isDpdpOverdue(new Date(dr.dueAt), dr.status);
                return (
                  <tr key={dr.id}>
                    <td className="py-3 px-4 font-bold">{dr.mobile}</td>
                    <td className="py-3 px-4">{dr.kind === 'copy' ? 'Copy of Data' : 'Delete Account'}</td>
                    <td className="py-3 px-4">
                      {new Date(dr.dueAt).toLocaleDateString('en-IN')}{' '}
                      {overdue && <StatusBadge tone="red" label="Overdue" />}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge tone={dr.status === 'done' ? 'green' : 'orange'} label={dr.status} />
                    </td>
                    {canEdit && (
                      <td className="py-3 px-4 text-right">
                        {dr.status === 'open' && (
                          <button
                            type="button"
                            onClick={() => completeDpdp(dr.id)}
                            className="h-8 px-3 rounded-lg bg-[#000000] text-white text-[12px] font-semibold cursor-pointer"
                          >
                            Mark Done
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
              {dataRequests.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6B7280]">No DPDP data requests yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[13px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Reviewer</th>
                <th className="py-3 px-4">Feedback</th>
                <th className="py-3 px-4">Status</th>
                {canEdit && <th className="py-3 px-4 text-right">Moderate</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {reviews.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-semibold">{r.product?.name || r.productId}</td>
                  <td className="py-3 px-4">
                    <div>{r.reviewerName}</div>
                    <div className="text-[11px] text-[#6B7280]">
                      {'★'.repeat(r.rating)} {r.isVerifiedBuyer ? '· Verified Buyer' : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {r.title && <div className="font-semibold">{r.title}</div>}
                    <div className="text-[12px] text-[#4B5563]">{r.comment}</div>
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge
                      tone={r.status === 'APPROVED' ? 'green' : r.status === 'REJECTED' ? 'red' : 'orange'}
                      label={r.status}
                    />
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => moderateReview(r.id, 'APPROVED')}
                        className="h-7 px-2.5 rounded bg-[#27AE60] text-white text-[11.5px] font-semibold cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => moderateReview(r.id, 'REJECTED')}
                        className="h-7 px-2.5 rounded border border-[#D8D3CB] text-[11.5px] font-semibold cursor-pointer"
                      >
                        Reject
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {reviews.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6B7280]">No product reviews yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'newsletter' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5">
          <div className="divide-y divide-[#F0ECE4] text-[13px]">
            {initialSubscribers.map((s) => (
              <div key={s.id} className="py-2 flex items-center justify-between">
                <span className="font-semibold">{s.email}</span>
                <span className="text-[12px] text-[#6B7280]">
                  {new Date(s.subscribedAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
            {initialSubscribers.length === 0 && (
              <p className="text-center text-[#6B7280] py-6">No newsletter subscribers yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
