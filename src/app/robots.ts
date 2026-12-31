import type { MetadataRoute } from 'next';

const PUBLIC_ALLOW = [
  '/showcase',
  '/showcase/products',
  '/showcase/categories',
  '/showcase/sets',
  '/showcase/about',
  '/showcase/policies',
  '/showcase/help',
  '/showcase/dealer',
  '/llms.txt',
  '/llms-full.txt',
];

const PRIVATE_DISALLOW = [
  '/app',
  '/d2c',
  '/api/',
  '/showcase/checkout',
  '/showcase/account',
  '/showcase/order',
  '/showcase/cart',
  '/showcase/login',
  '/login',
];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';
  return {
    rules: [
      {
        userAgent: '*',
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'],
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
