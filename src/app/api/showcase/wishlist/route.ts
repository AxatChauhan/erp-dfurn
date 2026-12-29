import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';

export async function GET() {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const items = await prisma.d2cWishlistItem.findMany({
    where: { customerId: customer.id },
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { id: true, slug: true, name: true, tagline: true } },
    },
  });
  return NextResponse.json({ ok: true, items });
}

export async function POST(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Sign in to save wishlist items.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const slug = String(body?.slug || '').trim();
  if (!slug) {
    return NextResponse.json({ error: 'Product slug is required.' }, { status: 400 });
  }

  const product = await prisma.d2cProduct.findUnique({ where: { slug }, select: { id: true } });
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const item = await prisma.d2cWishlistItem.upsert({
    where: { customerId_productId: { customerId: customer.id, productId: product.id } },
    create: {
      customerId: customer.id,
      productId: product.id,
      variantKey: body?.variantKey ? String(body.variantKey) : null,
    },
    update: {
      variantKey: body?.variantKey ? String(body.variantKey) : null,
    },
  });

  return NextResponse.json({ ok: true, item }, { status: 201 });
}

export async function DELETE(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const slug = String(searchParams.get('slug') || '').trim();
  if (!slug) {
    return NextResponse.json({ error: 'Product slug is required.' }, { status: 400 });
  }

  const product = await prisma.d2cProduct.findUnique({ where: { slug }, select: { id: true } });
  if (product) {
    await prisma.d2cWishlistItem.deleteMany({
      where: { customerId: customer.id, productId: product.id },
    });
  }

  return NextResponse.json({ ok: true });
}
