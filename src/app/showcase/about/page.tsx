import type { Metadata } from 'next';
import { AboutClient } from '@/components/showcase/AboutClient';
import { JsonLd } from '@/components/showcase/JsonLd';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

export const metadata: Metadata = {
  title: "About Us · D'furn",
  description:
    "Learn about D'furn Modular Systems, our Indian furniture workshops, all-weather outdoor materials, and 5-year structural warranty.",
  alternates: { canonical: '/showcase/about' },
  openGraph: {
    title: "About D'furn Modular Systems",
    description:
      "Inside D'furn's Indian furniture workshops, quality checks, and 5-year frame warranty.",
    url: `${SITE_URL}/showcase/about`,
    type: 'website',
  },
};

export default function ShowcaseAboutPage() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: "About D'furn Modular Systems",
          url: `${SITE_URL}/showcase/about`,
          mainEntity: {
            '@type': 'Organization',
            name: "D'furn Modular Systems",
            url: `${SITE_URL}/showcase`,
            areaServed: 'IN',
          },
        }}
      />
      <AboutClient />
    </>
  );
}
