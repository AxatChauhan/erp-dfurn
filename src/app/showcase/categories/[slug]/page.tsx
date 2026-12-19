import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import {
  D2C_PRIMARY_CATEGORIES,
  LEGACY_CATEGORY_REDIRECTS,
  getPrimaryCategoryBySlug,
} from '@/components/showcase/showcaseCategories';
import { CategoryLandingClient } from '@/components/showcase/CategoryLandingClient';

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
  const category = getPrimaryCategoryBySlug(legacy ? legacy.slug : slug);
  if (!category) {
    return { title: "Category Not Found · D'furn" };
  }
  return {
    title: `${category.title} · D'furn`,
    description: category.description,
  };
}

async function CategoryResolver({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const legacy = LEGACY_CATEGORY_REDIRECTS[slug];
  if (legacy) {
    redirect(`/showcase/categories/${legacy.slug}?range=${encodeURIComponent(legacy.range)}`);
  }
  const category = getPrimaryCategoryBySlug(slug);
  if (!category) {
    notFound();
  }
  return <CategoryLandingClient category={category} />;
}

export default function ShowcaseCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#fbf7ef]" />}>
      <CategoryResolver params={params} />
    </Suspense>
  );
}
