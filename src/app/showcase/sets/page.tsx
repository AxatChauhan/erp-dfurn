import type { Metadata } from 'next';
import { SetsCatalogClient } from '@/components/showcase/SetsCatalogClient';
import { JsonLd } from '@/components/showcase/JsonLd';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

export const metadata: Metadata = {
  title: "Curated Room Sets · D'furn",
  description:
    'Explore premade modular furniture sets across Living, Bedroom, Outdoor, Work from Home, and Foyers with automatic room bundle savings.',
  alternates: { canonical: '/showcase/sets' },
  openGraph: {
    title: "Curated Room Sets · D'furn",
    description:
      'Complete room furniture bundles across Living, Bedroom, Outdoor, Work from Home, and Foyers.',
    url: `${SITE_URL}/showcase/sets`,
    type: 'website',
  },
};

export default function ShowcaseSetsPage() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: "Curated Room Sets · D'furn",
          url: `${SITE_URL}/showcase/sets`,
        }}
      />
      <SetsCatalogClient />
    </>
  );
}
