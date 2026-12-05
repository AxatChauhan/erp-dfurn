import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

let cachedProducts: any = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 60s micro-cache

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const now = Date.now();
    if (cachedProducts && now - lastCacheTime < CACHE_TTL_MS) {
      return NextResponse.json(cachedProducts);
    }

    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        masterProducts: {
          select: {
            id: true,
            code: true,
            name: true,
            nakedDimensions: true,
            unitOfMeasurement: true,
            baseSellingRate: true,
            thumbnail: true,
            images: true,
          },
          orderBy: { name: 'asc' },
        },
      },
    });

    // Format strictly following D'furn ERP rules: L × B × H (Breadth, never Width)
    const formattedCategories = categories.map((cat) => {
      const products = cat.masterProducts.map((p) => {
        const rawDims = (p.nakedDimensions as any) || {};
        const l = Number(rawDims.l || 1200);
        // Stored key is w/b, owner mandate: always Breadth 'b' in display
        const b = Number(rawDims.w || rawDims.b || 600);
        const h = Number(rawDims.h || 750);

        const imgArray = Array.isArray(p.images) ? (p.images as any[]) : [];
        const primaryImg = imgArray.find((img) => img?.isPrimary)?.url || imgArray[0]?.url || null;
        const rawImageUrl = p.thumbnail || primaryImg || null;
        const imageUrl =
          typeof rawImageUrl === 'string' && rawImageUrl.includes('/storage/v1/object/public/')
            ? `${rawImageUrl.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/')}${rawImageUrl.includes('?') ? '&' : '?'}width=160&height=160&quality=65&resize=contain`
            : rawImageUrl;

        return {
          id: p.id,
          code: p.code,
          name: p.name,
          dimensions: { l, b, h },
          dimensionsFormatted: `L ${l} × B ${b} × H ${h} mm`,
          unit: p.unitOfMeasurement || 'Nos',
          rate: p.baseSellingRate || 0,
          imageUrl,
        };
      });

      return {
        id: cat.id,
        name: cat.name,
        code: cat.code || 'CAT',
        products,
      };
    });

    cachedProducts = {
      success: true,
      categories: formattedCategories,
      count: formattedCategories.reduce((acc, c) => acc + c.products.length, 0),
    };
    lastCacheTime = now;

    return NextResponse.json(cachedProducts);
  } catch (err: any) {
    console.error('Telephony products GET error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to fetch products' },
      { status: 500 }
    );
  }
}
