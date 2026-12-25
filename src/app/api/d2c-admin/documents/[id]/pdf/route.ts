import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { generateDocumentPdfBuffer } from '@/lib/d2c/documents-pdf';
import type { DocumentSnapshot } from '@/lib/d2c/order-rules';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.orders']);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const doc = await prisma.d2cDocument.findUnique({ where: { id } });
  if (!doc) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  const pdfBuffer = generateDocumentPdfBuffer(doc.number, doc.snapshotJson as unknown as DocumentSnapshot);
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${doc.number.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf"`,
    },
  });
}
