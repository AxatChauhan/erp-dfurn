import type { Metadata } from 'next';
import { ProductsCatalogClient } from '@/components/showcase/ProductsCatalogClient';

export const metadata: Metadata = {
  title: "Products · D'furn",
  description:
    'Explore D-furn living sofas, beds, all-weather outdoor lounges, desks, and foyer furniture with live finish previews.',
};

export default function ShowcaseProductsPage() {
  return <ProductsCatalogClient />;
}
