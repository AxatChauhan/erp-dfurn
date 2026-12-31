import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { hasAnyPermission, hasPermission, resolveUserPermissionsFromDb } from '@/lib/rbac/server-access';

export interface ErpSearchResult {
  kind: 'Order' | 'Job Order' | 'Quotation' | 'Enquiry' | 'Client' | 'Lead' | 'Product';
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  desktopHref: string;
  appHref: string;
}

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const q = String(url.searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return NextResponse.json({ ok: true, items: [] });
  }

  const { permissions: perms } = await resolveUserPermissionsFromDb(session.userId, session.role);

  const canOrders = hasAnyPermission(perms, ['d2c.view', 'd2c.orders', 'd2c.logistics']);
  const canJobs = hasAnyPermission(perms, ['jobOrders.view', 'd2c.orders']);
  const canQuotes = hasPermission(perms, 'quotations.view');
  const canEnquiries = hasPermission(perms, 'enquiries.view');
  const canClients = hasPermission(perms, 'clients.view');
  const canLeads = hasPermission(perms, 'leads.view');
  const canProducts = hasAnyPermission(perms, ['products.catalogue', 'd2c.view', 'd2c.catalog']);

  const [orders, jobs, quotes, enquiries, clients, leads, products] = await Promise.all([
    canOrders
      ? prisma.d2cOrder.findMany({
          where: {
            OR: [
              { id: { contains: q, mode: 'insensitive' } },
              { customerName: { contains: q, mode: 'insensitive' } },
              { mobile: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, customerName: true, mobile: true, status: true },
          take: 5,
          orderBy: { placedAt: 'desc' },
        })
      : [],
    canJobs
      ? prisma.jobOrder.findMany({
          where: {
            OR: [
              { jobNumber: { contains: q, mode: 'insensitive' } },
              { poNumber: { contains: q, mode: 'insensitive' } },
              { quotationCode: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, jobNumber: true, status: true, productionStatus: true, client: { select: { name: true } } },
          take: 5,
          orderBy: { createdAt: 'desc' },
        })
      : [],
    canQuotes
      ? prisma.quotation.findMany({
          where: {
            OR: [
              { quotationNumber: { contains: q, mode: 'insensitive' } },
              { code: { contains: q, mode: 'insensitive' } },
              { enquiryCode: { contains: q, mode: 'insensitive' } },
              { client: { name: { contains: q, mode: 'insensitive' } } },
            ],
          },
          select: { id: true, quotationNumber: true, code: true, status: true, client: { select: { name: true } } },
          take: 5,
          orderBy: { createdAt: 'desc' },
        })
      : [],
    canEnquiries
      ? prisma.enquiry.findMany({
          where: {
            OR: [
              { enquiryNumber: { contains: q, mode: 'insensitive' } },
              { client: { name: { contains: q, mode: 'insensitive' } } },
            ],
          },
          select: { id: true, enquiryNumber: true, stage: true, outcome: true, client: { select: { name: true } } },
          take: 5,
          orderBy: { createdAt: 'desc' },
        })
      : [],
    canClients
      ? prisma.client.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { clientCode: { contains: q, mode: 'insensitive' } },
              { companyName: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, name: true, clientCode: true, businessMode: true },
          take: 5,
          orderBy: { updatedAt: 'desc' },
        })
      : [],
    canLeads
      ? prisma.leadEngineItem.findMany({
          where: {
            OR: [
              { leadCode: { contains: q, mode: 'insensitive' } },
              { companyName: { contains: q, mode: 'insensitive' } },
              { contactPerson: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, leadCode: true, companyName: true, status: true, city: true },
          take: 5,
          orderBy: { createdAt: 'desc' },
        })
      : [],
    canProducts
      ? prisma.d2cProduct.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
            ],
          },
          select: { id: true, name: true, slug: true, kind: true, isPaused: true },
          take: 5,
        })
      : [],
  ]);

  const items: ErpSearchResult[] = [
    ...orders.map((o) => ({
      kind: 'Order' as const,
      id: o.id,
      title: o.id,
      subtitle: `${o.customerName} · ${o.mobile}`,
      badge: o.status,
      desktopHref: `/d2c/orders/${encodeURIComponent(o.id)}`,
      appHref: `/app/orders`,
    })),
    ...jobs.map((j) => ({
      kind: 'Job Order' as const,
      id: j.id,
      title: j.jobNumber,
      subtitle: `${j.client?.name || 'Client'} · ${j.productionStatus}`,
      badge: j.status,
      desktopHref: `/job-orders`,
      appHref: `/app/jobs`,
    })),
    ...quotes.map((qt) => ({
      kind: 'Quotation' as const,
      id: qt.id,
      title: qt.code || qt.quotationNumber,
      subtitle: qt.client?.name || 'Client',
      badge: qt.status,
      desktopHref: `/quotations`,
      appHref: `/app/quotations`,
    })),
    ...enquiries.map((e) => ({
      kind: 'Enquiry' as const,
      id: e.id,
      title: e.enquiryNumber,
      subtitle: e.client?.name || 'Client',
      badge: e.outcome === 'Lost' ? 'Lost' : e.stage,
      desktopHref: `/enquiries`,
      appHref: `/app/enquiries`,
    })),
    ...clients.map((c) => ({
      kind: 'Client' as const,
      id: c.id,
      title: c.name,
      subtitle: `${c.clientCode || 'Client'} · ${c.businessMode}`,
      badge: c.businessMode,
      desktopHref: `/clients`,
      appHref: `/app/clients`,
    })),
    ...leads.map((l) => ({
      kind: 'Lead' as const,
      id: l.id,
      title: l.companyName,
      subtitle: `${l.leadCode} · ${l.city}`,
      badge: l.status,
      desktopHref: `/lead-engine`,
      appHref: `/app/leads`,
    })),
    ...products.map((p) => ({
      kind: 'Product' as const,
      id: p.id,
      title: p.name,
      subtitle: p.slug,
      badge: p.isPaused ? 'Paused' : p.kind,
      desktopHref: `/d2c/products/${encodeURIComponent(p.slug)}`,
      appHref: `/app/products`,
    })),
  ];

  return NextResponse.json({ ok: true, items: items.slice(0, 24) });
}
