import { NextResponse } from 'next/server';
import { searchStorefrontProducts } from '@/lib/d2c/search-service';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') ?? '';
  const space = searchParams.get('space') ?? 'all';
  const range = searchParams.get('range') ?? 'all';
  const material = searchParams.get('material') ?? 'All';
  const readyOnly = searchParams.get('readyOnly') === 'true';

  const minRaw = searchParams.get('minPrice');
  const maxRaw = searchParams.get('maxPrice');
  const minPrice = minRaw !== null && minRaw !== '' ? Number(minRaw) : undefined;
  const maxPrice = maxRaw !== null && maxRaw !== '' ? Number(maxRaw) : undefined;
  const page = Number(searchParams.get('page') ?? '1') || 1;
  const limit = Number(searchParams.get('limit') ?? '12') || 12;

  const result = await searchStorefrontProducts({
    q,
    space,
    range,
    material,
    readyOnly,
    minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    page,
    limit,
  });

  return NextResponse.json(
    { ok: true, ...result },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
      },
    }
  );
}
