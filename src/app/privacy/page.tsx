import React from 'react';
import { ShieldCheck, PhoneOff, Trash2, MapPin, Mic, Mail } from 'lucide-react';

export const metadata = {
  title: "Privacy Notice & Grievance Redressal | D'furn Modular Systems",
  description:
    "DPDP Act 2023 privacy notice, call recording & AI transcription disclosure, work-shift GPS telemetry notice, and Grievance Officer contact details.",
};

export default function PrivacyNoticePage() {
  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#000000] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#666258]">
            D&apos;furn Modular Systems
          </span>
          <span className="rounded-full border border-[#E5DFD3] bg-[#F4F3ED] px-3 py-1 text-[11px] font-semibold text-[#666258]">
            DPDP Act 2023 Notice
          </span>
        </div>

        <section className="rounded-2xl border border-[#E5DFD3] bg-white p-6 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#000000] text-[#FF7700]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#000000]">
                Privacy Notice &amp; Data Protection Policy
              </h1>
              <p className="text-xs text-[#666258]">
                D&apos;furn Modular Systems · Ahmedabad, Gujarat · Effective December 2026
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-[#333333]">
            This notice explains how D&apos;furn Modular Systems collects, protects, and retains personal data under the Digital Personal Data Protection (DPDP) Act, 2023 and applicable Indian telecom and IT security regulations across our ERP platform and internal Field CRM Android application.
          </p>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E5DFD3] bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-[#000000]">
              <Mic className="h-4 w-4 text-[#FF7700]" />
              <span>B2B Prospect Calls &amp; AI Transcription</span>
            </div>
            <p className="text-xs leading-relaxed text-[#666258]">
              Commercial enquiry calls may be recorded after verbal disclosure and stored in private access-controlled cloud buckets. Server-side transcription runs under the company Google Gemini API account solely to summarize project requirements. Sensitive numbers (PAN, Aadhaar, payment card digits) are automatically masked prior to storage.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5DFD3] bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-[#000000]">
              <MapPin className="h-4 w-4 text-[#FF7700]" />
              <span>Employee Shift Attendance &amp; GPS</span>
            </div>
            <p className="text-xs leading-relaxed text-[#666258]">
              Field team location telemetry runs strictly while a team member manually activates the &quot;On Duty&quot; toggle during active field shifts and during client site-visit check-ins. GPS logging stops immediately when switched &quot;Off Duty&quot;. Aadhaar and banking records are masked under least-privilege RBAC rules.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5DFD3] bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-[#000000]">
              <PhoneOff className="h-4 w-4 text-[#FF7700]" />
              <span>Do Not Call (DNC) &amp; Opt-Out</span>
            </div>
            <p className="text-xs leading-relaxed text-[#666258]">
              Any business contact who requests not to be contacted or provides a wrong-number notice is permanently added to our cryptographic DNC Suppression List (`DncSuppression`), blocking automated SMS, manual calls, WhatsApp triggers, and duplicate lead re-imports.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5DFD3] bg-white p-5 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-[#000000]">
              <Trash2 className="h-4 w-4 text-[#FF7700]" />
              <span>Data Retention &amp; Erasure Rights</span>
            </div>
            <p className="text-xs leading-relaxed text-[#666258]">
              Unengaged prospect leads auto-purge after 180 days. Field GPS pings auto-delete after 60 days. Confirmed quotations, GST invoices, and job orders are retained for 6 to 8 years as required under Indian GST and Income Tax statutes. Unlinked personal contact data is erased on verified request under DPDP Section 12.
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E5DFD3] bg-white p-6 space-y-3">
          <div className="flex items-center gap-2 font-bold text-base text-[#000000]">
            <Mail className="h-4 w-4 text-[#FF7700]" />
            <span>Grievance Officer &amp; Data Rights Requests</span>
          </div>
          <p className="text-xs leading-relaxed text-[#333333]">
            To exercise Do Not Call suppression, access/correction, or erasure of your personal data under the DPDP Act, 2023, please contact our Grievance Officer:
          </p>
          <div className="rounded-xl border border-[#E5DFD3] bg-[#FAF9F5] p-4 text-xs text-[#333333] space-y-1">
            <div>
              <strong className="text-[#000000]">Designation:</strong> Grievance Officer, Operations &amp; Compliance (D&apos;furn Modular Systems)
            </div>
            <div>
              <strong className="text-[#000000]">Email:</strong> privacy@dfurn.in (cc: sales@dfurn.in)
            </div>
            <div>
              <strong className="text-[#000000]">Address:</strong> Plot 14, GIDC Industrial Estate, Ahmedabad, Gujarat - 382445
            </div>
            <div>
              <strong className="text-[#000000]">Response Timeline:</strong> Confirmed opt-out or erasure actioned within 7 business days.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
