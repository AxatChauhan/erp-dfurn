import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import {
  D2C_PRIMARY_CATEGORIES,
  LEGACY_CATEGORY_REDIRECTS,
  getPrimaryCategoryBySlug,
} from '@/components/showcase/showcaseCategories';
import { CategoryLandingClient } from '@/components/showcase/CategoryLandingClient';
import { JsonLd } from '@/components/showcase/JsonLd';
import { getCachedCatalog } from '@/lib/d2c/storefront-service';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

export function generateStaticParams() {
  return [
    ...D2C_PRIMARY_CATEGORIES.map((category) => ({ slug: category.slug })),
    ...Object.keys(LEGACY_CATEGORY_REDIRECTS).map((slug) => ({ slug })),
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const legacy = LEGACY_CATEGORY_REDIRECTS[slug];
  const resolvedSlug = legacy ? legacy.slug : slug;
  const catalog = await getCachedCatalog().catch(() => null);
  const category =
    catalog?.spaces.find((s) => s.slug === resolvedSlug) ??
    getPrimaryCategoryBySlug(resolvedSlug);
  if (!category) {
    return { title: "Category Not Found · D'furn" };
  }
  return {
    title: `${category.title} · D'furn`,
    description: category.description,
    alternates: { canonical: `/showcase/categories/${category.slug}` },
    openGraph: {
      title: `${category.title} · D'furn`,
      description: category.description,
      url: `${SITE_URL}/showcase/categories/${category.slug}`,
      type: 'website',
    },
  };
}

async function CategoryResolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const legacy = LEGACY_CATEGORY_REDIRECTS[slug];
  if (legacy) {
    redirect(`/showcase/categories/${legacy.slug}?range=${encodeURIComponent(legacy.range)}`);
  }
  const catalog = await getCachedCatalog().catch(() => null);
  const category =
    catalog?.spaces.find((s) => s.slug === slug) ?? getPrimaryCategoryBySlug(slug);
  if (!category) {
    notFound();
  }
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              name: `${category.title} · D'furn`,
              description: category.description,
              url: `${SITE_URL}/showcase/categories/${category.slug}`,
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Showcase', item: `${SITE_URL}/showcase` },
                { '@type': 'ListItem', position: 2, name: category.title, item: `${SITE_URL}/showcase/categories/${category.slug}` },
              ],
            },
          ],
        }}
      />
      <CategoryLandingClient category={category} />
    </>
  );
}

export default function ShowcaseCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <CategoryResolver params={params} />
    </Suspense>
  );
}
