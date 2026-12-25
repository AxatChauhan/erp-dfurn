import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  D2C_SHOWCASE_SETS,
  getShowcaseSetBySlug,
} from '@/components/showcase/showcaseSets';
import { SetDetailClient } from '@/components/showcase/SetDetailClient';
import { JsonLd } from '@/components/showcase/JsonLd';
import { getCachedCatalog, getCachedSets } from '@/lib/d2c/storefront-service';
import { hydrateShowcaseSets } from '@/lib/d2c/showcase-hydrator';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

export function generateStaticParams() {
  return D2C_SHOWCASE_SETS.map((set) => ({ slug: set.slug }));
}

async function resolveDbSetBySlug(slug: string) {
  try {
    const [catalog, setsRaw] = await Promise.all([getCachedCatalog(), getCachedSets()]);
    const hydrated = hydrateShowcaseSets(
      setsRaw.map((s) => ({
        ...s,
        galleryUrls: Array.isArray(s.galleryUrls) ? s.galleryUrls : [],
        highlights: Array.isArray(s.highlights) ? s.highlights : [],
      })),
      catalog.products,
      catalog.spaces
    );
    return hydrated.find((s) => s.slug === slug) ?? getShowcaseSetBySlug(slug);
  } catch {
    return getShowcaseSetBySlug(slug);
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const set = await resolveDbSetBySlug(slug);
  if (!set) {
    return { title: "Set Not Found · D'furn" };
  }
  return {
    title: `${set.name} · Curated Sets · D'furn`,
    description: `${set.tagline} Save ${set.pricing.discountPct}% on this ${set.pricing.totalUnits}-piece ${set.categoryTitle} bundle.`,
    alternates: { canonical: `/showcase/sets/${set.slug}` },
    openGraph: {
      title: `${set.name} · Curated Room Set · D'furn`,
      description: set.tagline,
      url: `${SITE_URL}/showcase/sets/${set.slug}`,
      type: 'website',
    },
  };
}

async function SetResolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const set = await resolveDbSetBySlug(slug);
  if (!set) {
    notFound();
  }
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Product',
              name: set.name,
              description: set.tagline,
              brand: { '@type': 'Brand', name: "D'furn" },
              offers: {
                '@type': 'Offer',
                url: `${SITE_URL}/showcase/sets/${set.slug}`,
                priceCurrency: 'INR',
                price: set.pricing.setPrice,
                availability: 'https://schema.org/InStock',
              },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Showcase', item: `${SITE_URL}/showcase` },
                { '@type': 'ListItem', position: 2, name: 'Curated Sets', item: `${SITE_URL}/showcase/sets` },
                { '@type': 'ListItem', position: 3, name: set.name, item: `${SITE_URL}/showcase/sets/${set.slug}` },
              ],
            },
          ],
        }}
      />
      <SetDetailClient set={set} />
    </>
  );
}

export default function ShowcaseSetDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <SetResolver params={params} />
    </Suspense>
  );
}
