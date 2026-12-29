import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShowcaseNavbar } from '@/components/showcase/ShowcaseNavbar';
import { D2cFooter } from '@/components/showcase/D2cFooter';
import { getCachedCms } from '@/lib/d2c/storefront-service';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cms = await getCachedCms().catch(() => null);
  const policy = cms?.policies.find((p) => p.slug === slug);
  if (!policy) {
    return { title: "Policy · D'furn" };
  }
  return {
    title: policy.seoTitle || `${policy.title} · D'furn`,
    description: policy.seoDescription || `${policy.title} for D'furn Modular Systems D2C orders.`,
    alternates: { canonical: `/showcase/policies/${policy.slug}` },
  };
}

function renderPolicyBlocks(markdown: string) {
  const blocks = markdown
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, idx) => {
    if (block.startsWith('## ')) {
      return (
        <h2 key={idx} className="text-[19px] font-medium text-[#141311] pt-3">
          {block.replace(/^##\s+/, '')}
        </h2>
      );
    }
    const lines = block.split('\n').map((l) => l.trim());
    if (lines.every((l) => l.startsWith('- '))) {
      return (
        <ul key={idx} className="list-disc pl-5 space-y-1.5 text-[15px] leading-relaxed text-[#3c3832]">
          {lines.map((l, i) => (
            <li key={i}>{l.replace(/^-\s+/, '')}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={idx} className="text-[15px] leading-relaxed text-[#3c3832]">
        {block}
      </p>
    );
  });
}

async function PolicyResolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cms = await getCachedCms().catch(() => null);
  const policy = cms?.policies.find((p) => p.slug === slug);
  if (!policy) {
    notFound();
  }
  const cfg = cms?.config;

  return (
    <div className="min-h-screen bg-white text-[#141311]">
      <ShowcaseNavbar />
      <main id="d2c-main-content" className="pt-28 pb-20 px-5 sm:px-8 lg:px-12">
        <article className="max-w-3xl mx-auto space-y-6">
          <div className="space-y-2 border-b border-[#e6e3dd] pb-6">
            <Link
              href="/showcase/policies"
              className="min-h-[44px] inline-flex items-center text-[11px] uppercase tracking-[0.12em] text-[#726d64] hover:text-[#FF7700]"
            >
              &larr; All Policies &amp; Legal Info
            </Link>
            <h1 className="text-[clamp(1.85rem,4vw,2.9rem)] font-normal tracking-[-0.03em] leading-[1.1]">
              {policy.title}
            </h1>
          </div>

          <div className="space-y-4">{renderPolicyBlocks(policy.contentMarkdown)}</div>

          <div className="mt-8 rounded-xl bg-[#FAF8F5] border border-[#e6e3dd] p-5 text-[13px] text-[#4b4842] space-y-1">
            <p className="font-semibold text-[#141311]">
              {cfg?.sellerLegalName || "D'furn Modular Systems"}
            </p>
            {cfg?.sellerAddress ? <p>{cfg.sellerAddress}</p> : null}
            {cfg?.sellerGstin ? <p className="font-mono text-[12px]">GSTIN: {cfg.sellerGstin}</p> : null}
            {cfg?.grievanceOfficerEmail || cfg?.supportEmail ? (
              <p>Grievance &amp; Privacy Email: {cfg.grievanceOfficerEmail || cfg.supportEmail}</p>
            ) : null}
          </div>
        </article>
      </main>
      <D2cFooter />
    </div>
  );
}

export default function ShowcasePolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <PolicyResolver params={params} />
    </Suspense>
  );
}
