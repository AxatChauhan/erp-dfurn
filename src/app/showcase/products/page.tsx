import type { Metadata } from 'next';
import { ProductsCatalogClient } from '@/components/showcase/ProductsCatalogClient';
import { JsonLd } from '@/components/showcase/JsonLd';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

export const metadata: Metadata = {
  title: "All Furniture · D'furn",
  description:
    "Browse D'furn living room sofas, beds, all-weather outdoor seating, home office desks, and entryway furniture.",
  alternates: { canonical: '/showcase/products' },
  openGraph: {
    title: "All Furniture · D'furn",
    description:
      "Browse made-to-order sofas, beds, outdoor lounges, desks, and foyer furniture crafted in India.",
    url: `${SITE_URL}/showcase/products`,
    type: 'website',
  },
};

export default function ShowcaseProductsPage() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: "D'furn Furniture Catalogue",
          url: `${SITE_URL}/showcase/products`,
        }}
      />
      <ProductsCatalogClient />
    </>
  );
}
