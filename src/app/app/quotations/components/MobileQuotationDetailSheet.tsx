'use client';

import React, { useState } from 'react';
import {
  X,
  Download,
  MessageCircle,
  Loader2,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Send,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import { generateQuotationPDF } from '@/lib/quotations/quotePdfGenerator';
import { normalizeQuoteStatus } from '@/lib/quotations/quoteService';
import { toast } from 'sonner';

interface MobileQuotationDetailSheetProps {
  quotation: any;
  onClose: () => void;
  onUpdate?: (updated: any) => void;
  onReload?: () => Promise<void>;
  userRole?: string;
  canEdit?: boolean;
  canApprove?: boolean;
}

export default function MobileQuotationDetailSheet({
  quotation,
  onClose,
  onReload,
  userRole = 'USER',
  canEdit = false,
  canApprove = false,
}: MobileQuotationDetailSheetProps) {
  const [downloading, setDownloading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [itemsExpanded, setItemsExpanded] = useState(true);

  if (!quotation) return null;

  const quoteNo = quotation.quotationNumber || 'Draft – Unsubmitted';
  const clientName = quotation.client?.name || quotation.clientName || 'Direct Client';
  const phone = Array.isArray(quotation.client?.phones) && quotation.client.phones.length > 0
    ? quotation.client.phones[0]
    : quotation.clientPhone || '';
  const cleanPhone = String(phone).replace(/[^0-9]/g, '');
  const status = normalizeQuoteStatus(quotation.status);
  const isSuperAdmin = userRole === 'SUPER_ADMIN';

  const latestVersion = quotation.versions?.[0] || {};
  const items = latestVersion.items || [];
  const versionNo = latestVersion.versionNo || quotation.currentVersionNo || 1;

  const grossTotal = Number(latestVersion.grossTotal || quotation.totalAmount || 0);
  const discountAmount = Number(latestVersion.overallDiscountAmount || 0);
  const discountedGross = grossTotal - discountAmount;
  const additionalCharges = Number(latestVersion.additionalChargesTotal || 0);
  const gstAmount = Number(latestVersion.gstAmount || 0);
  const grandTotal = Number(latestVersion.grandTotal || quotation.totalAmount || 0);

  const runAction = async (action: string, extra: Record<string, any> = {}) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/quotations/${quotation.id}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || `Action ${action} failed.`);
        return;
      }
      toast.success(`Updated status: ${data.status || action}`);
      if (onReload) await onReload();
    } finally {
      setBusy(false);
    }
  };

  const createJobOrder = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/job-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quotationId: quotation.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Could not create Job Order.');
        return;
      }
      toast.success(`Job Order ${data.jobOrder.jobNumber} created.`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      await generateQuotationPDF(quotation, latestVersion, { autoDownload: true });
      toast.success('Quotation PDF generated');
    } catch (err: any) {
      toast.error(err.message || 'Failed to generate PDF');
    } finally {
      setDownloading(false);
    }
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(
      `Hello ${clientName},\nHere is your quotation reference ${quoteNo} from D'furn Modular Systems.\nGrand Total: ₹${Math.round(grandTotal).toLocaleString('en-IN')}.\nPlease let us know if you have any questions!`
    );
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(url, '_blank');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      {(downloading || busy) && (
        <div className="fixed inset-0 z-60 bg-black/70 flex flex-col items-center justify-center text-white">
          <Loader2 className="w-8 h-8 animate-spin text-[#FF7700] mb-2" />
          <span className="text-sm font-semibold tracking-wide">
            {downloading ? 'Generating PDF...' : 'Updating quotation...'}
          </span>
        </div>
      )}

      <div
        className="w-full max-w-md bg-white rounded-t-3xl p-5 shadow-2xl border-t border-gray-200 flex flex-col max-h-[88vh] animate-in slide-in-from-bottom duration-200"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mb-3" />

        <div className="flex items-start justify-between pb-3 border-b border-gray-100">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono font-bold text-gray-900">{quoteNo}</span>
              <span className="text-[10px] font-bold font-mono px-1.5 py-0.2 bg-[#FAF9F5] text-gray-700 rounded border border-gray-200">
                v{versionNo}
              </span>
            </div>
            <h2 className="text-base font-bold text-gray-900 leading-tight mt-0.5">{clientName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloading}
              className="flex-1 py-2.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-[#FF7700] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="flex-1 py-2.5 rounded-xl bg-green-50 hover:bg-green-100 text-[#27AE60] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Share</span>
            </button>
          </div>

          {/* Workflow & Admin Approval Controls */}
          {(canEdit || canApprove) && (
            <div className="flex flex-wrap gap-1.5">
              {status === 'Draft' && canEdit && (
                <button
                  type="button"
                  onClick={() => runAction('SUBMIT_FOR_VERIFICATION')}
                  className="px-3 py-2 rounded-xl bg-black text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Submit for Verification
                </button>
              )}
              {status === 'Verification Required' && canApprove && (
                <button
                  type="button"
                  onClick={() => runAction('VERIFY')}
                  className="px-3 py-2 rounded-xl bg-black text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Verify Quote
                </button>
              )}
              {status === 'Admin Approval Required' && isSuperAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => runAction('APPROVE')}
                    className="px-3 py-2 rounded-xl bg-[#27AE60] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Quote
                  </button>
                  <button
                    type="button"
                    onClick={() => runAction('REJECT')}
                    className="px-3 py-2 rounded-xl border border-red-200 text-[#E74C3C] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </>
              )}
              {status === 'Approved' && canApprove && (
                <button
                  type="button"
                  onClick={() => runAction('MARK_SENT')}
                  className="px-3 py-2 rounded-xl bg-[#FF7700] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Mark Sent
                </button>
              )}
              {(status === 'Sent' || status === 'Followup Needed') && canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => runAction('CONVERT')}
                    className="px-3 py-2 rounded-xl bg-[#27AE60] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Won
                  </button>
                  <button
                    type="button"
                    onClick={() => runAction('REJECT_CLIENT', { reason: 'Client Declined' })}
                    className="px-3 py-2 rounded-xl border border-red-200 text-[#E74C3C] text-[11px] font-bold cursor-pointer"
                  >
                    Mark Lost
                  </button>
                </>
              )}
              {(status === 'Converted' || status === 'Approved') && (canEdit || isSuperAdmin) && (
                <button
                  type="button"
                  onClick={createJobOrder}
                  className="px-3 py-2 rounded-xl bg-black text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" /> Create Job Order
                </button>
              )}
            </div>
          )}

          <div className="border border-gray-200 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setItemsExpanded(!itemsExpanded)}
              className="w-full px-3.5 py-2.5 bg-[#FAF9F5] flex items-center justify-between text-xs font-bold text-gray-800 cursor-pointer"
            >
              <span>Line Items ({items.length})</span>
              {itemsExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {itemsExpanded && (
              <div className="p-3 divide-y divide-gray-100 max-h-48 overflow-y-auto">
                {items.length === 0 ? (
                  <div className="text-xs text-gray-400 py-2 text-center">No line items in this version</div>
                ) : (
                  items.map((item: any, idx: number) => {
                    const l = item.lengthMm || item.l || 0;
                    const b = item.breadthMm || item.b || item.w || 0;
                    const h = item.heightMm || item.h || 0;
                    const hasDims = l > 0 || b > 0 || h > 0;

                    return (
                      <div key={item.id || idx} className="py-2 first:pt-0 last:pb-0 text-xs">
                        <div className="flex justify-between font-semibold text-gray-900">
                          <span className="truncate">{item.description || item.productName || `Item #${idx + 1}`}</span>
                          <span>₹{Math.round(Number(item.total ?? item.totalPrice ?? item.finalPrice ?? 0)).toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-gray-500 mt-0.5">
                          {hasDims ? (
                            <span>L {l} × B {b} × H {h} mm</span>
                          ) : (
                            <span>Qty: {item.quantity || 1}</span>
                          )}
                          <span>Rate: ₹{Math.round(Number(item.unitPrice ?? item.unitRate ?? 0)).toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div className="bg-[#FAF9F5] p-3.5 rounded-2xl border border-gray-200 space-y-2 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Gross Total:</span>
              <span className="font-semibold text-gray-900">₹{Math.round(grossTotal).toLocaleString('en-IN')}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#27AE60]">
                <span>Overall Discount:</span>
                <span>– ₹{Math.round(discountAmount).toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>Discounted Gross:</span>
              <span className="font-medium text-gray-800">₹{Math.round(discountedGross).toLocaleString('en-IN')}</span>
            </div>
            {additionalCharges > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Additional Charges:</span>
                <span>+ ₹{Math.round(additionalCharges).toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between text-gray-600">
              <span>GST (18%):</span>
              <span className="font-medium text-gray-800">+ ₹{Math.round(gstAmount).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-gray-300/80 text-sm font-black text-gray-900">
              <span>Grand Total:</span>
              <span>₹{Math.round(grandTotal).toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-600">
            <span>Status:</span>
            <span className="font-bold text-gray-900">{status}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100 space-y-2">
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={downloading}
            className="w-full py-3 rounded-xl bg-[#FF7700] hover:bg-[#E06900] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>Download Quotation PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
