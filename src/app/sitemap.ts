import type { MetadataRoute } from 'next';
import { D2C_PRODUCTS } from '@/components/showcase/d2cCatalogEnrichment';
import { D2C_PRIMARY_CATEGORIES } from '@/components/showcase/showcaseCategories';
import { D2C_SHOWCASE_SETS } from '@/components/showcase/showcaseSets';
import { getCachedCatalog, getCachedCms, getCachedSets } from '@/lib/d2c/storefront-service';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/showcase`, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/showcase/products`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/showcase/sets`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/showcase/about`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/showcase/policies`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/showcase/help`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/showcase/dealer`, changeFrequency: 'monthly', priority: 0.5 },
  ];

  try {
    const [catalog, sets, cms] = await Promise.all([
      getCachedCatalog(),
      getCachedSets(),
      getCachedCms(),
    ]);

    const spaceUrls: MetadataRoute.Sitemap = catalog.spaces.map((s) => ({
      url: `${baseUrl}/showcase/categories/${s.slug}`,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));
    const prodUrls: MetadataRoute.Sitemap = catalog.products.map((p) => ({
      url: `${baseUrl}/showcase/products/${p.id}`,
      changeFrequency: 'weekly',
      priority: 0.85,
    }));
    const setUrls: MetadataRoute.Sitemap = sets
      .filter((s) => s.active)
      .map((s) => ({
        url: `${baseUrl}/showcase/sets/${s.slug}`,
        changeFrequency: 'weekly',
        priority: 0.75,
      }));
    const policyUrls: MetadataRoute.Sitemap = cms.policies.map((pol) => ({
      url: `${baseUrl}/showcase/policies/${pol.slug}`,
      changeFrequency: 'monthly',
      priority: 0.4,
    }));

    return [...staticRoutes, ...spaceUrls, ...prodUrls, ...setUrls, ...policyUrls];
  } catch {
    return [
      ...staticRoutes,
      ...D2C_PRIMARY_CATEGORIES.map((s) => ({
        url: `${baseUrl}/showcase/categories/${s.slug}`,
      })),
      ...D2C_PRODUCTS.map((p) => ({
        url: `${baseUrl}/showcase/products/${p.id}`,
      })),
      ...D2C_SHOWCASE_SETS.map((s) => ({
        url: `${baseUrl}/showcase/sets/${s.slug}`,
      })),
    ];
  }
}
