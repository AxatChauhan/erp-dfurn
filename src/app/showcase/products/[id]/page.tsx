import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SHOWCASE_PRODUCTS } from '@/components/showcase/showcaseData';
import { ProductDetailClient } from '@/components/showcase/ProductDetailClient';

export function generateStaticParams() {
  return SHOWCASE_PRODUCTS.map((product) => ({ id: product.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = SHOWCASE_PRODUCTS.find((p) => p.id === id);
  if (!product) {
    return { title: "Product Not Found — D'furn" };
  }
  return {
    title: `${product.name} — D'furn Showcase`,
    description: `${product.tagline} ${product.dimensions}. ${product.materials}.`,
  };
}

export default async function ShowcaseProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = SHOWCASE_PRODUCTS.find((p) => p.id === id);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}
