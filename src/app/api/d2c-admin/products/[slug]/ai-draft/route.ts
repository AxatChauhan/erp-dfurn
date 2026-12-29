import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { parseSizesJson } from '@/lib/d2c/readiness';
import { buildDeterministicCopyDraft } from '@/lib/d2c/variant-warnings';

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requirePermissionApi(req, 'd2c.catalog');
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const product = await prisma.d2cProduct.findUnique({
    where: { slug },
    include: { category: { select: { name: true } } },
  });
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const shades = product.offeredShadeCodes.length
    ? await prisma.d2cShade.findMany({
        where: { code: { in: product.offeredShadeCodes }, isHidden: false },
        select: { code: true, name: true },
      })
    : [];

  const sizes = parseSizesJson(product.sizesJson);
  const draft = buildDeterministicCopyDraft({
    name: product.name,
    categoryName: product.category.name,
    tagline: product.tagline,
    shades,
    sizes,
  });

  return NextResponse.json({ ok: true, draft });
}
