import type { D2CProduct } from '../../components/showcase/d2cCatalogEnrichment';
import type { PrimaryCategorySlug } from '../../components/showcase/showcaseCategories';

export interface D2cSearchParams {
  q?: string;
  space?: string;
  range?: string;
  material?: string;
  readyOnly?: boolean;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  limit?: number;
}

export interface D2cSearchResult<T = D2CProduct> {
  engine: 'elasticsearch' | 'postgres';
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
}

export function paginateSearchItems<T>(
  items: T[],
  page = 1,
  limit = 12
): Omit<D2cSearchResult<T>, 'engine'> {
  const safeLimit = Math.max(1, Math.min(48, Math.round(limit)));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.max(1, Math.min(totalPages, Math.round(page)));
  const start = (safePage - 1) * safeLimit;
  const slice = items.slice(start, start + safeLimit);

  return {
    items: slice,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
    hasMore: safePage < totalPages,
  };
}

function getElasticConfig(): { url: string; index: string; headers: Record<string, string> } | null {
  const url = process.env.ELASTICSEARCH_URL?.trim();
  if (!url) return null;
  const index = process.env.ELASTICSEARCH_INDEX?.trim() || 'dfurn_d2c_products';
  const apiKey = process.env.ELASTICSEARCH_API_KEY?.trim();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) {
    headers.Authorization = `ApiKey ${apiKey}`;
  }
  return { url: url.replace(/\/+$/, ''), index, headers };
}

async function queryElasticsearchIds(
  params: D2cSearchParams
): Promise<{ ids: string[]; total: number } | null> {
  const es = getElasticConfig();
  if (!es) return null;

  const page = Math.max(1, Math.round(params.page ?? 1));
  const limit = Math.max(1, Math.min(48, Math.round(params.limit ?? 12)));
  const from = (page - 1) * limit;

  const must: unknown[] = [];
  const filter: unknown[] = [];

  const q = (params.q ?? '').trim();
  if (q) {
    must.push({
      multi_match: {
        query: q,
        fields: [
          'name^4',
          'collectionCategory^2',
          'rangeLabel^2',
          'materialFamily^2',
          'materials^1.5',
          'tagline',
        ],
        fuzziness: 'AUTO',
        prefix_length: 1,
      },
    });
  } else {
    must.push({ match_all: {} });
  }

  if (params.space && params.space !== 'all') {
    filter.push({ term: { primaryCategories: params.space } });
  }
  if (params.range && params.range !== 'all') {
    filter.push({ term: { rangeSlug: params.range } });
  }
  if (params.material && params.material !== 'All') {
    filter.push({ term: { 'materialFamily.keyword': params.material } });
  }
  if (params.readyOnly) {
    filter.push({ term: { readyToDeliver: true } });
  }
  if (
    (typeof params.minPrice === 'number' && params.minPrice > 0) ||
    (typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice))
  ) {
    const range: Record<string, number> = {};
    if (typeof params.minPrice === 'number' && params.minPrice > 0) range.gte = params.minPrice;
    if (typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice)) {
      range.lte = params.maxPrice;
    }
    filter.push({ range: { numericPrice: range } });
  }

  try {
    const res = await fetch(`${es.url}/${encodeURIComponent(es.index)}/_search`, {
      method: 'POST',
      headers: es.headers,
      body: JSON.stringify({
        from,
        size: limit,
        _source: false,
        query: { bool: { must, filter } },
        sort: q ? ['_score', { isBestseller: 'desc' }] : [{ isBestseller: 'desc' }, { numericPrice: 'asc' }],
      }),
      signal: AbortSignal.timeout(1800),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      hits?: { total?: { value?: number } | number; hits?: Array<{ _id: string }> };
    };
    const hits = json.hits?.hits ?? [];
    const totalRaw = json.hits?.total;
    const total = typeof totalRaw === 'number' ? totalRaw : totalRaw?.value ?? hits.length;
    return { ids: hits.map((h) => h._id), total };
  } catch {
    return null;
  }
}

export async function syncProductToElasticsearch(product: D2CProduct & { readyToDeliver?: boolean }) {
  const es = getElasticConfig();
  if (!es) return;
  try {
    await fetch(
      `${es.url}/${encodeURIComponent(es.index)}/_doc/${encodeURIComponent(product.id)}`,
      {
        method: 'PUT',
        headers: es.headers,
        body: JSON.stringify({
          id: product.id,
          name: product.name,
          tagline: product.tagline,
          collectionCategory: product.collectionCategory ?? '',
          rangeSlug: product.rangeSlug,
          rangeLabel: product.rangeLabel,
          primaryCategories: product.primaryCategories,
          materialFamily: product.materialFamily,
          materials: product.materials,
          numericPrice: product.numericPrice,
          isBestseller: Boolean(product.isBestseller),
          readyToDeliver: Boolean(product.readyToDeliver),
        }),
        signal: AbortSignal.timeout(1800),
      }
    );
  } catch {
    // Non-fatal indexing hook
  }
}

export async function searchStorefrontProducts(
  params: D2cSearchParams
): Promise<D2cSearchResult> {
  const page = Math.max(1, Math.round(params.page ?? 1));
  const limit = Math.max(1, Math.min(48, Math.round(params.limit ?? 12)));
  const cacheKey = `d2c:search:${JSON.stringify({ ...params, page, limit })}`;

  const { cacheGetOrSet } = await import('./cache');
  return cacheGetOrSet(cacheKey, 30, async () => {
    const [
      { getCachedCatalog },
      { D2C_PRODUCTS },
      { getProductsByCategoryAndRange },
      { filterProductsByQuery },
    ] = await Promise.all([
      import('./storefront-service'),
      import('../../components/showcase/d2cCatalogEnrichment'),
      import('../../components/showcase/showcaseCategories'),
      import('../../components/showcase/searchUtils'),
    ]);
    const catalog = await getCachedCatalog().catch(() => null);
    const allProducts: D2CProduct[] =
      catalog && catalog.products.length > 0 ? catalog.products : D2C_PRODUCTS;

    const esHits = await queryElasticsearchIds({ ...params, page, limit });
    if (esHits) {
      const byId = new Map(allProducts.map((p) => [p.id, p]));
      const items = esHits.ids
        .map((id) => byId.get(id))
        .filter((p): p is D2CProduct => Boolean(p));
      const totalPages = Math.max(1, Math.ceil(esHits.total / limit));
      return {
        engine: 'elasticsearch' as const,
        items,
        total: esHits.total,
        page,
        limit,
        totalPages,
        hasMore: page < totalPages,
      };
    }

    const space = (params.space || 'all') as PrimaryCategorySlug | 'all';
    const range = params.range || 'all';
    const bySpace = getProductsByCategoryAndRange(allProducts, space, range);
    const byQuery = (params.q ?? '').trim()
      ? filterProductsByQuery(bySpace, params.q ?? '')
      : bySpace;
    const byMat =
      params.material && params.material !== 'All'
        ? byQuery.filter((p) => p.materialFamily === params.material)
        : byQuery;
    const byReady = params.readyOnly
      ? byMat.filter(
          (p) =>
            'readyToDeliver' in p &&
            Boolean((p as { readyToDeliver?: boolean }).readyToDeliver)
        )
      : byMat;
    const minP = typeof params.minPrice === 'number' ? params.minPrice : 0;
    const maxP =
      typeof params.maxPrice === 'number' && Number.isFinite(params.maxPrice)
        ? params.maxPrice
        : Infinity;
    const filtered = byReady.filter((p) => p.numericPrice >= minP && p.numericPrice <= maxP);

    return {
      engine: 'postgres' as const,
      ...paginateSearchItems(filtered, page, limit),
    };
  });
}
