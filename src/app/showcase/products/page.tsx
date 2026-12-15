import type { Metadata } from 'next';
import { ProductsCatalogClient } from '@/components/showcase/ProductsCatalogClient';

export const metadata: Metadata = {
  title: "Collection — D'furn Living & Outdoor Catalogue",
  description:
    'Explore D-furn modular living sofas, TIG-welded outdoor daybeds, braided lounge chairs, and solid acacia tables with live material finish previews.',
};

export default function ShowcaseProductsPage() {
  return <ProductsCatalogClient />;
}
