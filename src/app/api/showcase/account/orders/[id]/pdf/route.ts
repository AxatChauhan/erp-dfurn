import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedD2cCustomer } from '@/lib/d2c/customer-session-server';
import { generateDocumentPdfBuffer } from '@/lib/d2c/documents-pdf';
import type { DocumentSnapshot } from '@/lib/d2c/order-rules';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const customer = await getAuthenticatedD2cCustomer();
  if (!customer) {
    return NextResponse.json({ error: 'Sign in to download order documents.' }, { status: 401 });
  }

  const { id } = await context.params;
  const url = new URL(req.url);
  const kind = (url.searchParams.get('kind') || 'receipt') as 'receipt' | 'invoice' | 'credit_note';

  const clean = customer.mobile.replace(/\D/g, '').slice(-10);
  const mobileCandidates = Array.from(new Set([customer.mobile, clean, `+91${clean}`]));

  const doc = await prisma.d2cDocument.findFirst({
    where: {
      orderId: id,
      kind,
      order: {
        OR: [{ customerId: customer.id }, { mobile: { in: mobileCandidates } }],
      },
    },
    orderBy: { issuedAt: 'desc' },
  });

  if (!doc) {
    return NextResponse.json({ error: 'Document not issued for this order yet.' }, { status: 404 });
  }

  const pdfBuffer = generateDocumentPdfBuffer(
    doc.number,
    doc.snapshotJson as unknown as DocumentSnapshot
  );

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${doc.number.replace(/[/\\]/g, '-')}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
