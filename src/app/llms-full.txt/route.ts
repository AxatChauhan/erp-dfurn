import { getCachedCatalog, getCachedCms, getCachedSets } from '@/lib/d2c/storefront-service';

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://dfurn.in';

  try {
    const [catalog, sets, cms] = await Promise.all([
      getCachedCatalog(),
      getCachedSets(),
      getCachedCms(),
    ]);

    const lines: string[] = [
      `# ${cms.config?.sellerLegalName || "D'furn Modular Systems"} · Complete Product & Policy Reference`,
      '',
      `Website: ${baseUrl}/showcase`,
      `Currency: INR (all listed prices include 18% GST)`,
      `Country of Origin: India`,
      `Free Delivery Threshold: ₹${Math.round((cms.config?.freeShippingThresholdPaise ?? 5000000) / 100).toLocaleString('en-IN')}`,
      '',
      '## Rooms & Categories',
      ...catalog.spaces.map(
        (sp) => `- **${sp.title}** (${baseUrl}/showcase/categories/${sp.slug}): ${sp.description}`
      ),
      '',
      '## Curated Room Sets',
      ...sets
        .filter((s) => s.active)
        .map((s) => `- **${s.name}** (${baseUrl}/showcase/sets/${s.slug}): ${s.tagline}`),
      '',
      `## Furniture Catalogue (${catalog.products.length} Designs)`,
      ...catalog.products.map(
        (p) =>
          `- **${p.name}** (${baseUrl}/showcase/products/${p.id}) | Category: ${p.collectionCategory} | Price: ${p.priceLabel} incl. GST | Dimensions: ${p.dimensions} | Materials: ${p.materials} | Lead Time: ${p.leadTime} | Warranty: ${p.warranty} · ${p.tagline}`
      ),
      '',
      '## Policies & Legal Summary',
      ...cms.policies.map(
        (pol) => `### ${pol.title} (${baseUrl}/showcase/policies/${pol.slug})\n${pol.contentMarkdown}`
      ),
    ];

    return new Response(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
      },
    });
  } catch {
    return new Response(`# D'furn Modular Systems\n\nExplore ${baseUrl}/showcase/products`, {
      headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
    });
  }
}
