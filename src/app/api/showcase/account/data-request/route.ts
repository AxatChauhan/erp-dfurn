import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';

export async function POST(req: Request) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const kind = body?.kind === 'deletion' ? 'deletion' : body?.kind === 'copy' ? 'copy' : null;
  if (!kind) {
    return NextResponse.json(
      { error: 'Specify data request kind: copy or deletion.' },
      { status: 400 }
    );
  }

  const dueAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const reqRow = await prisma.d2cDataRequest.create({
    data: {
      customerId: customer.id,
      mobile: customer.mobile,
      kind,
      status: 'open',
      dueAt,
      notes: String(body?.notes || '').trim() || null,
    },
  });

  return NextResponse.json({ ok: true, dataRequest: reqRow }, { status: 201 });
}
