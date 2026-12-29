import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { signD2cPreviewToken } from '@/lib/d2c/preview-token';

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.catalog']);
  if (auth.errorResponse) return auth.errorResponse;

  const { slug } = await context.params;
  const product = await prisma.d2cProduct.findUnique({
    where: { slug },
    select: { slug: true },
  });
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const token = signD2cPreviewToken(product.slug, 24);
  return NextResponse.json({
    ok: true,
    token,
    previewPath: `/showcase/preview/${encodeURIComponent(token)}`,
  });
}
