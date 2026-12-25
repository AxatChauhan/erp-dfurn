import type { Metadata } from 'next';
import { ShowcaseClient } from '@/components/showcase/ShowcaseClient';
import { JsonLd } from '@/components/showcase/JsonLd';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

export const metadata: Metadata = {
  title: "D'furn · Living, Bedroom, Outdoor & Workspace Furniture",
  description:
    'Made-to-order sofas, beds, all-weather outdoor seating, home office desks, and entryway furniture built in India.',
  alternates: { canonical: '/showcase' },
  openGraph: {
    title: "D'furn · Made-to-Order Indian Furniture",
    description:
      'Custom modular sofas, beds, outdoor seating, and home workspace furniture built in our Indian workshops.',
    url: `${SITE_URL}/showcase`,
    siteName: "D'furn",
    type: 'website',
  },
};

export default function ShowcasePage() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'FurnitureStore',
              name: "D'furn Modular Systems",
              url: `${SITE_URL}/showcase`,
              description:
                'Made-to-order modular sofas, beds, outdoor seating, home office desks, and foyer furniture crafted in India.',
              areaServed: 'IN',
              priceRange: '₹₹₹',
            },
            {
              '@type': 'WebSite',
              name: "D'furn Showcase",
              url: `${SITE_URL}/showcase`,
              potentialAction: {
                '@type': 'SearchAction',
                target: `${SITE_URL}/showcase/products?q={search_term_string}`,
                'query-input': 'required name=search_term_string',
              },
            },
          ],
        }}
      />
      <ShowcaseClient />
    </>
  );
}
