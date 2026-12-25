import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.support']);
  if (auth.errorResponse) return auth.errorResponse;

  const [tickets, dealers, dataRequests, subscribers] = await Promise.all([
    prisma.d2cSupportTicket.findMany({ take: 100, orderBy: { createdAt: 'desc' } }),
    prisma.d2cDealerEnquiry.findMany({ take: 100, orderBy: { createdAt: 'desc' } }),
    prisma.d2cDataRequest.findMany({ take: 100, orderBy: { dueAt: 'asc' } }),
    prisma.d2cNewsletterSub.findMany({ take: 100, orderBy: { subscribedAt: 'desc' } }),
  ]);

  return NextResponse.json({ ok: true, tickets, dealers, dataRequests, subscribers });
}

export async function PATCH(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.support');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind) {
    return NextResponse.json({ error: 'kind is required.' }, { status: 400 });
  }

  if (body.kind === 'ticket') {
    const ticket = await prisma.d2cSupportTicket.update({
      where: { id: String(body.id) },
      data: {
        status: String(body.status || 'Open'),
        ...(body.internalReplyNote !== undefined
          ? { internalReplyNote: String(body.internalReplyNote) }
          : {}),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Support',
      action: `Updated ticket ${ticket.ticketCode} to ${ticket.status}`,
      entity: 'ticket',
      entityId: ticket.id,
    });
    return NextResponse.json({ ok: true, ticket });
  }

  if (body.kind === 'data_request') {
    const dr = await prisma.d2cDataRequest.update({
      where: { id: String(body.id) },
      data: {
        status: 'done',
        handledAt: new Date(),
        handledById: auth.ctx.session.userId,
        notes: body.notes ? String(body.notes) : null,
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'DataRequests',
      action: `Completed DPDP ${dr.kind} request for ${dr.mobile}`,
      entity: 'data_request',
      entityId: dr.id,
    });
    return NextResponse.json({ ok: true, dataRequest: dr });
  }

  if (body.kind === 'convert_dealer') {
    const d = await prisma.d2cDealerEnquiry.findUnique({ where: { id: String(body.id) } });
    if (!d) return NextResponse.json({ error: 'Dealer enquiry not found.' }, { status: 404 });

    const e164 = d.mobile.startsWith('+') ? d.mobile : `+91${d.mobile}`;
    const result = await prisma.$transaction(async (tx) => {
      const cCount = await tx.client.count({ where: { businessMode: 'B2B' } });
      const client = await tx.client.create({
        data: {
          clientCode: `DF/C/B2B/${String(cCount + 1).padStart(5, '0')}`,
          clientType: 'Business',
          businessMode: 'B2B',
          name: d.firm || d.name,
          companyName: d.firm || d.name,
          contactPerson: d.name,
          phones: [e164],
          emails: d.email ? [d.email] : [],
          taxId: d.gstin || null,
          sourceCategory: 'WEBSITE',
          sourceName: 'D2C Dealer Application',
          addresses: [
            {
              id: crypto.randomUUID(),
              addressLine1: d.city || 'India',
              city: d.city || '',
              country: 'India',
              isBilling: true,
            },
          ],
        },
      });
      const eCount = await tx.enquiry.count();
      const enquiryNumber = `DF_ENQ_${String(eCount + 1).padStart(6, '0')}`;
      const enquiry = await tx.enquiry.create({
        data: {
          enquiryNumber,
          clientId: client.id,
          stage: 'New',
          outcome: 'Open',
          brief: d.message || `Dealer application from ${d.firm || d.name} (${d.city})`,
          sourceCategory: 'WEBSITE',
          sourceName: 'D2C Dealer Form',
          originKey: `d2c-dealer:${d.id}`.toLowerCase(),
        },
      });
      await tx.d2cDealerEnquiry.update({
        where: { id: d.id },
        data: { status: 'CONVERTED', erpEnquiryId: enquiry.id },
      });
      return { enquiryNumber, enquiryId: enquiry.id };
    });

    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'Support',
      action: `Converted dealer enquiry to ERP ${result.enquiryNumber}`,
      entity: 'ticket',
      entityId: d.id,
    });
    return NextResponse.json({ ok: true, ...result });
  }

  return NextResponse.json({ error: 'Unknown support action.' }, { status: 400 });
}
