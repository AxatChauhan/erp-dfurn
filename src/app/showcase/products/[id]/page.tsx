import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { D2C_PRODUCTS, getD2CProductById } from '@/components/showcase/d2cCatalogEnrichment';
import { ProductDetailClient } from '@/components/showcase/ProductDetailClient';
import { JsonLd } from '@/components/showcase/JsonLd';
import { getCachedCatalog } from '@/lib/d2c/storefront-service';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

export function generateStaticParams() {
  return D2C_PRODUCTS.map((product) => ({ id: product.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const catalog = await getCachedCatalog().catch(() => null);
  const product =
    catalog?.products.find((p) => p.id === id) ?? getD2CProductById(id);
  if (!product) {
    return { title: "Product Not Found · D'furn" };
  }
  return {
    title: `${product.name} · D'furn`,
    description: `${product.tagline} ${product.dimensions}. ${product.materials}.`,
    alternates: { canonical: `/showcase/products/${product.id}` },
    openGraph: {
      title: `${product.name} · D'furn`,
      description: `${product.tagline} ${product.dimensions}.`,
      url: `${SITE_URL}/showcase/products/${product.id}`,
      images: product.image ? [{ url: product.image }] : undefined,
      type: 'website',
    },
  };
}

async function ProductResolver({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const catalog = await getCachedCatalog().catch(() => null);
  const product =
    catalog?.products.find((p) => p.id === id) ?? getD2CProductById(id);

  if (!product) {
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
              name: product.name,
              description: `${product.tagline} Size: ${product.dimensions}. Materials: ${product.materials}.`,
              image: product.image ? `${SITE_URL}${product.image}` : undefined,
              brand: { '@type': 'Brand', name: "D'furn" },
              category: product.collectionCategory,
              material: product.materials,
              offers: {
                '@type': 'Offer',
                url: `${SITE_URL}/showcase/products/${product.id}`,
                priceCurrency: 'INR',
                price: product.numericPrice,
                availability: 'https://schema.org/InStock',
                itemCondition: 'https://schema.org/NewCondition',
              },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Showcase', item: `${SITE_URL}/showcase` },
                { '@type': 'ListItem', position: 2, name: 'Products', item: `${SITE_URL}/showcase/products` },
                { '@type': 'ListItem', position: 3, name: product.name, item: `${SITE_URL}/showcase/products/${product.id}` },
              ],
            },
          ],
        }}
      />
      <ProductDetailClient product={product} />
    </>
  );
}

export default function ShowcaseProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ProductResolver params={params} />
    </Suspense>
  );
}
