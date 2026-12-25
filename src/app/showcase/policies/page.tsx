import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { ShowcaseNavbar } from '@/components/showcase/ShowcaseNavbar';
import { D2cFooter } from '@/components/showcase/D2cFooter';
import { getCachedCms } from '@/lib/d2c/storefront-service';

export const metadata: Metadata = {
  title: "Policies & Legal Compliance · D'furn",
  description:
    "Read D'furn Modular Systems policies on privacy, terms of sale, cancellation and refunds, 5-year warranty, delivery, and customer grievance support in India.",
  alternates: { canonical: '/showcase/policies' },
};

async function PoliciesHubContent() {
  const cms = await getCachedCms().catch(() => null);
  const policies = cms?.policies ?? [];
  const cfg = cms?.config;

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-28 pb-20 px-5 sm:px-8 lg:px-12">
        <div className="max-w-4xl mx-auto space-y-10">
          <header className="space-y-3 border-b border-[#e6e3dd] pb-6">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#FF7700] font-semibold">
              Legal &amp; Buyer Protection
            </p>
            <h1 className="text-[clamp(1.85rem,4vw,2.9rem)] font-normal tracking-[-0.03em] leading-[1.1]">
              Policies &amp; Legal Information
            </h1>
            <p className="text-[15px] text-[#5a564f] max-w-2xl">
              Clear rules written in plain English covering your privacy rights, 24-hour free order cancellation, refunds, delivery, and our 5-year furniture warranty.
            </p>
          </header>

          {/* Statutory Seller & Grievance Officer Card (Indian E-Commerce & DPDP Compliance) */}
          <section
            aria-label="Seller and Grievance Officer details"
            className="rounded-2xl bg-[#FAF8F5] border border-[#e6e3dd] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#27AE60]" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold text-[#141311]">
                Seller &amp; Grievance Contact (India)
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13.5px] text-[#4b4842]">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">Registered Seller</p>
                <p className="font-medium text-[#141311]">
                  {cfg?.sellerLegalName || "D'furn Modular Systems"}
                </p>
                <p>Country of Origin: India</p>
                {cfg?.sellerGstin ? <p className="font-mono text-[12.5px]">GSTIN: {cfg.sellerGstin}</p> : null}
                {cfg?.sellerCin ? <p className="font-mono text-[12.5px]">CIN / Reg.: {cfg.sellerCin}</p> : null}
                {cfg?.sellerAddress ? <p>{cfg.sellerAddress}</p> : null}
              </div>

              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#726d64]">
                  Grievance &amp; Privacy Officer
                </p>
                <p className="font-medium text-[#141311]">
                  {cfg?.grievanceOfficerName || "D'furn Grievance Desk"}
                </p>
                {(cfg?.grievanceOfficerEmail || cfg?.supportEmail) ? (
                  <p>Email: {cfg.grievanceOfficerEmail || cfg.supportEmail}</p>
                ) : null}
                {(cfg?.grievanceOfficerPhone || cfg?.supportPhone) ? (
                  <p>Phone: {cfg.grievanceOfficerPhone || cfg.supportPhone}</p>
                ) : null}
                <p className="text-[12px] text-[#726d64]">
                  We acknowledge complaints within 48 hours and aim to resolve them within 30 days.
                </p>
              </div>
            </div>
          </section>

          {/* Policy Cards */}
          <section aria-label="Published policies" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {policies.map((pol) => (
              <Link
                key={pol.slug}
                href={`/showcase/policies/${pol.slug}`}
                className="group rounded-xl border border-[#e6e3dd] hover:border-[#141311] p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-1.5">
                  <h2 className="text-[17px] font-medium text-[#141311] group-hover:text-[#FF7700] transition-colors">
                    {pol.title}
                  </h2>
                  <p className="text-[13px] text-[#5a564f] line-clamp-3">
                    {pol.contentMarkdown.replace(/[#*`>-]/g, '').trim()}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#141311]">
                  <span>Read full policy</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </section>

          {/* DPDP Self-Service Data Rights */}
          <section className="rounded-2xl border border-[#e6e3dd] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[16px] font-medium text-[#141311]">
                Download your data or delete your account
              </h2>
              <p className="text-[13.5px] text-[#5a564f]">
                Under India&apos;s DPDP Act, you can request a copy of your saved details or delete your account anytime from My Account.
              </p>
            </div>
            <Link
              href="/showcase/account"
              className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-[#141311] hover:bg-[#FF7700] text-white text-[12px] font-semibold uppercase tracking-[0.08em] shrink-0 transition-colors"
            >
              Open My Account
            </Link>
          </section>
        </div>
      </main>
      <D2cFooter />
    </div>
  );
}

export default function ShowcasePoliciesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <PoliciesHubContent />
    </Suspense>
  );
}
