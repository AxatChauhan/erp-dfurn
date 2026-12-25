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
      `# ${cms.config?.sellerLegalName || "D'furn Modular Systems"}`,
      '',
      `> Made-to-order indoor and all-weather outdoor furniture built in India. Prices include 18% GST and pan-India room delivery & setup across serviceable pincodes.`,
      '',
      '## Main Storefront Pages',
      `- [Showcase Home](${baseUrl}/showcase): Browse room collections, bestsellers, and custom options`,
      `- [All Furniture](${baseUrl}/showcase/products): Complete catalogue (${catalog.products.length} designs)`,
      `- [Curated Room Sets](${baseUrl}/showcase/sets): Multi-piece room bundles with savings (${sets.filter((s) => s.active).length} active sets)`,
      `- [About D'furn](${baseUrl}/showcase/about): Our Indian workshops, materials, and 5-year warranty`,
      `- [Policies & Legal](${baseUrl}/showcase/policies): Privacy, terms, cancellation, warranty, and grievance contact`,
      `- [Help & Support](${baseUrl}/showcase/help): Customer care and order help`,
      `- [Dealer & Trade](${baseUrl}/showcase/dealer): Architect and bulk partner enquiries`,
      '',
      '## Furniture Rooms',
      ...catalog.spaces.map(
        (sp) => `- [${sp.title}](${baseUrl}/showcase/categories/${sp.slug}): ${sp.description}`
      ),
      '',
      '## Policies',
      ...cms.policies.map(
        (pol) => `- [${pol.title}](${baseUrl}/showcase/policies/${pol.slug})`
      ),
      '',
      '## Complete Product Reference',
      `- [Full Catalog Markdown (${baseUrl}/llms-full.txt)](${baseUrl}/llms-full.txt)`,
    ];

    return new Response(lines.join('\n'), {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
      },
    });
  } catch {
    return new Response(
      `# D'furn Modular Systems\n\nMade-to-order indoor and outdoor furniture crafted in India.\n- ${baseUrl}/showcase\n- ${baseUrl}/showcase/products\n`,
      { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } }
    );
  }
}
