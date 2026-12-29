import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = String(searchParams.get('slug') || '').trim();
  if (!slug) {
    return NextResponse.json({ error: 'Product slug is required.' }, { status: 400 });
  }

  const product = await prisma.d2cProduct.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!product) {
    return NextResponse.json({ ok: true, reviews: [], averageRating: 0, count: 0 });
  }

  const reviews = await prisma.d2cProductReview.findMany({
    where: { productId: product.id, status: 'APPROVED' },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const avg = reviews.length
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
    : 0;

  return NextResponse.json({ ok: true, reviews, averageRating: avg, count: reviews.length });
}

export async function POST(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Sign in with your mobile OTP to leave a review.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const slug = String(body?.slug || '').trim();
  const rating = Math.max(1, Math.min(5, Math.round(Number(body?.rating || 5))));
  const title = String(body?.title || '').trim().slice(0, 120);
  const comment = String(body?.comment || '').trim().slice(0, 1500);

  if (!slug || comment.length < 10) {
    return NextResponse.json(
      { error: 'Please write at least 10 characters for your review.' },
      { status: 400 }
    );
  }

  const product = await prisma.d2cProduct.findUnique({
    where: { slug },
    select: { id: true },
  });
  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  const cleanMobile = customer.mobile.replace(/\D/g, '').slice(-10);
  const paidOrder = await prisma.d2cOrder.findFirst({
    where: {
      OR: [{ customerId: customer.id }, { mobile: { in: [customer.mobile, cleanMobile, `+91${cleanMobile}`] } }],
      paidPaise: { gt: 0 },
      status: { not: 'cancelled' },
      lines: { some: { slug } },
    },
    select: { id: true },
  });

  const review = await prisma.d2cProductReview.create({
    data: {
      productId: product.id,
      orderId: paidOrder?.id ?? null,
      customerId: customer.id,
      reviewerName: customer.name || "D'furn Member",
      rating,
      title,
      comment,
      isVerifiedBuyer: Boolean(paidOrder),
      status: 'PENDING',
    },
  });

  return NextResponse.json({ ok: true, review }, { status: 201 });
}
