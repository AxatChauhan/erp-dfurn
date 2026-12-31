import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { currentFinancialYearIst } from '@/lib/d2c/order-rules';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['jobOrders.view', 'd2c.orders', 'quotations.view']);
  if (auth.errorResponse) return auth.errorResponse;

  const [jobOrders, clients, wonQuotes] = await Promise.all([
    prisma.jobOrder.findMany({
      take: 150,
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true, clientCode: true, phones: true } },
        quotation: { select: { id: true, quotationNumber: true, code: true } },
        enquiry: { select: { id: true, enquiryNumber: true } },
        d2cOrders: { select: { id: true, status: true, installDate: true, installTime: true } },
      },
    }),
    prisma.client.findMany({
      where: { isActive: true },
      take: 200,
      orderBy: { name: 'asc' },
      select: { id: true, name: true, clientCode: true },
    }),
    prisma.quotation.findMany({
      where: { status: { in: ['Converted', 'Approved'] } },
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true } },
        versions: {
          orderBy: { versionNo: 'desc' },
          take: 1,
          include: { items: true },
        },
      },
    }),
  ]);

  return NextResponse.json({ ok: true, jobOrders, clients, wonQuotes });
}

export async function POST(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['jobOrders.edit', 'd2c.orders']);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  let clientId = String(body.clientId || '').trim();
  const quotationId = body.quotationId ? String(body.quotationId).trim() : null;
  let enquiryId = body.enquiryId ? String(body.enquiryId).trim() : null;
  let quotationCode = body.quotationCode ? String(body.quotationCode).trim() : null;
  let grandTotal = Number(body.grandTotal || 0);
  let boqLines = Array.isArray(body.boqLines) ? body.boqLines : [];

  if (quotationId) {
    const q = await prisma.quotation.findUnique({
      where: { id: quotationId },
      include: {
        versions: {
          orderBy: { versionNo: 'desc' },
          take: 1,
          include: { items: true },
        },
      },
    });
    if (!q) {
      return NextResponse.json({ error: 'Quotation not found.' }, { status: 404 });
    }
    clientId = q.clientId || clientId;
    enquiryId = q.enquiryId || enquiryId;
    quotationCode = q.quotationNumber || q.code || quotationCode;
    const v = q.versions[0];
    if (v) {
      if (!grandTotal) grandTotal = Number(v.grandTotal || 0);
      if (boqLines.length === 0) {
        boqLines = v.items.map((it) => {
          const snap = (it.snapshot && typeof it.snapshot === 'object' ? it.snapshot : {}) as Record<string, any>;
          return {
            name: it.description,
            quantity: it.quantity,
            unit: snap.unit || 'Nos',
            lineTotal: Math.round(Number(it.total || 0)),
            refId: it.refId || it.id,
          };
        });
      }
    }
  }

  if (!clientId) {
    return NextResponse.json({ error: 'Client is required to create a Job Order.' }, { status: 400 });
  }

  const fy = currentFinancialYearIst();
  const count = await prisma.jobOrder.count();
  let created = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const jobNumber = `DF/JO/${fy}/${String(count + 1 + attempt).padStart(5, '0')}`;
    try {
      created = await prisma.jobOrder.create({
        data: {
          jobNumber,
          clientId,
          enquiryId,
          quotationId,
          orderTypeName: String(body.orderTypeName || (quotationId ? 'Quotation Conversion' : 'Direct Order')),
          productionDueDate: body.productionDueDate ? new Date(String(body.productionDueDate)) : null,
          status: 'Planned',
          poNumber: body.poNumber ? String(body.poNumber).trim() : null,
          quotationCode,
          grandTotal: Math.max(0, grandTotal),
          projectManagerName: body.projectManagerName ? String(body.projectManagerName).trim() : auth.ctx.session.name,
          salespersonName: body.salespersonName ? String(body.salespersonName).trim() : null,
          boqLines,
        },
        include: {
          client: { select: { id: true, name: true, clientCode: true } },
        },
      });
      break;
    } catch {
      // retry on unique collision
    }
  }

  if (!created) {
    return NextResponse.json({ error: 'Could not allocate unique Job Order number.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, jobOrder: created }, { status: 201 });
}
