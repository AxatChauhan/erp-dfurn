import crypto from 'node:crypto';
import { after, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'local';

  // Rate limit: max 10 quote submissions per IP per hour
  const oneHourAgo = new Date(Date.now() - 3_600_000);
  after(async () => {
    await prisma.d2cFormAttempt.deleteMany({
      where: { createdAt: { lt: new Date(Date.now() - 86_400_000) } },
    }).catch(() => {});
  });
  const recent = await prisma.d2cFormAttempt.count({
    where: { form: 'quote_request', ip, createdAt: { gte: oneHourAgo } },
  });
  if (recent >= 10) {
    return NextResponse.json(
      { error: 'Too many quote requests from this connection. Please try again later.' },
      { status: 429 }
    );
  }
  await prisma.d2cFormAttempt.create({ data: { form: 'quote_request', ip } });

  const body = await req.json().catch(() => null);
  const name = String(body?.name || '').trim();
  const phoneDigits = String(body?.phone || '').replace(/\D/g, '').slice(-10);
  const email = String(body?.email || '').trim();
  const pincode = String(body?.pincode || '').trim();
  const city = String(body?.city || '').trim();
  const state = String(body?.state || '').trim();
  const address = String(body?.address || '').trim();
  const buyerMode = String(body?.buyerMode || 'Residential (B2C)');
  const notes = String(body?.notes || '').trim();
  const items = Array.isArray(body?.items) ? body.items : [];

  if (!name || phoneDigits.length !== 10 || items.length === 0) {
    return NextResponse.json(
      { error: 'Name, 10-digit mobile number, and at least one item are required.' },
      { status: 400 }
    );
  }

  const isB2b = buyerMode.toLowerCase().includes('b2b') || buyerMode.toLowerCase().includes('trade');
  const e164 = `+91${phoneDigits}`;
  const reqKey = `showcase:${phoneDigits}:${crypto.createHash('sha1').update(JSON.stringify({ items, pincode })).digest('hex').slice(0, 12)}`;

  const created = await prisma.$transaction(async (tx) => {
    const existingEnq = await tx.enquiry.findUnique({
      where: { originKey: reqKey },
      select: { enquiryNumber: true },
    });
    if (existingEnq) {
      return { enquiryNumber: existingEnq.enquiryNumber };
    }

    let client = await tx.client.findFirst({
      where: { phones: { array_contains: [e164] } },
      select: { id: true },
    });
    if (!client) {
      const mode = isB2b ? 'B2B' : 'B2C';
      const cCount = await tx.client.count({ where: { businessMode: mode } });
      client = await tx.client.create({
        data: {
          clientCode: `DF/C/${mode}/${String(cCount + 1).padStart(5, '0')}`,
          clientType: isB2b ? 'Business' : 'Individual',
          businessMode: mode,
          name,
          contactPerson: name,
          phones: [e164],
          emails: email ? [email] : [],
          state: state || null,
          country: 'India',
          countryIso2: 'IN',
          sourceCategory: 'WEBSITE',
          sourceName: 'Showcase Quote Bag',
          addresses: [
            {
              id: crypto.randomUUID(),
              addressLine1: address || city || 'India',
              city,
              state,
              pincode,
              country: 'India',
              isBilling: true,
            },
          ],
        },
        select: { id: true },
      });
    }

    const eCount = await tx.enquiry.count();
    let enquiryNumber = `DF_ENQ_${String(eCount + 1).padStart(6, '0')}`;
    for (let i = 0; i < 5; i++) {
      const candidate = `DF_ENQ_${String(eCount + 1 + i).padStart(6, '0')}`;
      const clash = await tx.enquiry.findUnique({ where: { enquiryNumber: candidate }, select: { id: true } });
      if (!clash) {
        enquiryNumber = candidate;
        break;
      }
    }

    const estTotal = items.reduce(
      (s: number, it: { unitPriceInr?: number; quantity?: number }) =>
        s + Number(it.unitPriceInr || 0) * Math.max(1, Number(it.quantity || 1)),
      0
    );

    const enq = await tx.enquiry.create({
      data: {
        enquiryNumber,
        clientId: client.id,
        stage: 'New',
        outcome: 'Open',
        brief: [
          `Showcase Quote Request (${buyerMode})`,
          pincode ? `Pincode: ${pincode} (${city}${state ? `, ${state}` : ''})` : '',
          notes ? `Notes: ${notes}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        estimatedBudget: estTotal,
        opportunityValue: estTotal,
        sourceCategory: 'WEBSITE',
        sourceName: 'Showcase Quote Bag',
        originKey: reqKey,
        origin: { channel: 'showcase', receivedAt: new Date().toISOString() },
        items: {
          create: items.map((it: { title?: string; swatch?: string; quantity?: number; unitPriceInr?: number }) => ({
            description: `${String(it.title || 'Furniture Piece')} (${String(it.swatch || 'Standard')})`,
            quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
            unitPrice: Math.round(Number(it.unitPriceInr || 0)),
            total: Math.round(Number(it.unitPriceInr || 0)) * Math.max(1, Math.round(Number(it.quantity || 1))),
            materialPreference: String(it.swatch || ''),
          })),
        },
      },
      select: { enquiryNumber: true },
    });

    return { enquiryNumber: enq.enquiryNumber };
  });

  return NextResponse.json({ ok: true, referenceCode: created.enquiryNumber }, { status: 201 });
}
