import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { D2C_PRODUCTS, getD2CProductById } from '@/components/showcase/d2cCatalogEnrichment';
import { ProductDetailClient } from '@/components/showcase/ProductDetailClient';

export function generateStaticParams() {
  return D2C_PRODUCTS.map((product) => ({ id: product.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = getD2CProductById(id);
  if (!product) {
    return { title: "Product Not Found · D'furn" };
  }
  return {
    title: `${product.name} · D'furn`,
    description: `${product.tagline} ${product.dimensions}. ${product.materials}.`,
  };
}

export default async function ShowcaseProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = getD2CProductById(id);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}
