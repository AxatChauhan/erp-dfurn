import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';

export async function GET() {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const items = await prisma.d2cCustomerCartItem.findMany({
    where: { customerId: customer.id },
    orderBy: { updatedAt: 'desc' },
  });
  return NextResponse.json({ ok: true, items });
}

export async function PUT(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  const clean = rawItems
    .filter((x: any) => x && typeof x.slug === 'string' && x.slug.trim())
    .slice(0, 40)
    .map((x: any) => ({
      customerId: customer.id,
      slug: String(x.slug).trim(),
      sizeCode: String(x.sizeCode || 'std').trim(),
      shadeCode: x.shadeCode ? String(x.shadeCode).trim() : null,
      swatchName: x.swatchName ? String(x.swatchName).trim() : null,
      qty: Math.max(1, Math.min(20, Math.round(Number(x.qty || 1)))),
      selectedOptionsJson: x.selectedOptions ?? {},
    }));

  const deduped = new Map<string, (typeof clean)[number]>();
  for (const item of clean) {
    const shade = item.shadeCode ?? '';
    const key = `${item.slug}::${item.sizeCode}::${shade}`;
    const prev = deduped.get(key);
    if (prev) {
      prev.qty = Math.min(20, prev.qty + item.qty);
      prev.swatchName = item.swatchName ?? prev.swatchName;
    } else {
      deduped.set(key, { ...item, shadeCode: shade });
    }
  }

  const rows = Array.from(deduped.values());

  await prisma.$transaction(async (tx) => {
    await tx.d2cCustomerCartItem.deleteMany({ where: { customerId: customer.id } });
    if (rows.length > 0) {
      await tx.d2cCustomerCartItem.createMany({ data: rows });
    }
  });

  return NextResponse.json({ ok: true, count: rows.length });
}
