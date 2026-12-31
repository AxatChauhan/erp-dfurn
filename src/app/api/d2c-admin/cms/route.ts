import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi, requirePermissionApi } from '@/lib/rbac/server-access';
import { logD2cAudit } from '@/lib/d2c/audit';
import { revalidateD2cTags } from '@/lib/d2c/storefront-service';

export async function GET(req: Request) {
  const auth = await requireAnyPermissionApi(req, ['d2c.view', 'd2c.cms']);
  if (auth.errorResponse) return auth.errorResponse;

  const [config, sections, policies, audit] = await Promise.all([
    prisma.d2cSiteConfig.findUnique({ where: { id: 'default' } }),
    prisma.d2cPageSection.findMany({ orderBy: [{ pageKey: 'asc' }, { sortOrder: 'asc' }] }),
    prisma.d2cPolicyPage.findMany({ orderBy: { slug: 'asc' } }),
    prisma.d2cAuditLog.findMany({ take: 60, orderBy: { createdAt: 'desc' } }),
  ]);

  return NextResponse.json({ ok: true, config, sections, policies, audit });
}

export async function PUT(req: Request) {
  const auth = await requirePermissionApi(req, 'd2c.cms');
  if (auth.errorResponse) return auth.errorResponse;

  const body = await req.json().catch(() => null);
  if (!body || !body.kind) {
    return NextResponse.json({ error: 'kind is required.' }, { status: 400 });
  }

  if (body.kind === 'config') {
    const config = await prisma.d2cSiteConfig.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        brandName: String(body.brandName || "d'furn"),
        tagline: String(body.tagline || ''),
        whatsappNumber: String(body.whatsappNumber || ''),
        supportPhone: String(body.supportPhone || ''),
        supportEmail: String(body.supportEmail || ''),
        sellerLegalName: String(body.sellerLegalName || "D'furn Modular Systems"),
        sellerGstin: String(body.sellerGstin || ''),
        sellerCin: String(body.sellerCin || ''),
        sellerStateCode: String(body.sellerStateCode || '24'),
        sellerAddress: String(body.sellerAddress || ''),
        grievanceOfficerName: String(body.grievanceOfficerName || ''),
        grievanceOfficerEmail: String(body.grievanceOfficerEmail || ''),
        grievanceOfficerPhone: String(body.grievanceOfficerPhone || ''),
        announcementText: String(body.announcementText || ''),
        announcementHref: String(body.announcementHref || ''),
        announcementActive: Boolean(body.announcementActive),
        defaultSeoTitle: String(body.defaultSeoTitle || ''),
        defaultSeoDescription: String(body.defaultSeoDescription || ''),
        ga4Id: String(body.ga4Id || '').trim(),
        metaPixelId: String(body.metaPixelId || '').trim(),
        freeShippingThresholdPaise: Math.max(0, Math.round(Number(body.freeShippingThresholdInr ?? 50000) * 100)),
        perSlotCapacity: Math.max(1, Math.min(20, Math.round(Number(body.perSlotCapacity ?? 2)))),
        installLeadDays: Math.max(0, Math.min(60, Math.round(Number(body.installLeadDays ?? 14)))),
      },
      update: {
        ...(body.brandName !== undefined ? { brandName: String(body.brandName) } : {}),
        ...(body.tagline !== undefined ? { tagline: String(body.tagline) } : {}),
        ...(body.whatsappNumber !== undefined ? { whatsappNumber: String(body.whatsappNumber) } : {}),
        ...(body.supportPhone !== undefined ? { supportPhone: String(body.supportPhone) } : {}),
        ...(body.supportEmail !== undefined ? { supportEmail: String(body.supportEmail) } : {}),
        ...(body.sellerLegalName !== undefined ? { sellerLegalName: String(body.sellerLegalName) } : {}),
        ...(body.sellerGstin !== undefined ? { sellerGstin: String(body.sellerGstin) } : {}),
        ...(body.sellerCin !== undefined ? { sellerCin: String(body.sellerCin) } : {}),
        ...(body.sellerStateCode !== undefined ? { sellerStateCode: String(body.sellerStateCode) } : {}),
        ...(body.sellerAddress !== undefined ? { sellerAddress: String(body.sellerAddress) } : {}),
        ...(body.grievanceOfficerName !== undefined
          ? { grievanceOfficerName: String(body.grievanceOfficerName) }
          : {}),
        ...(body.grievanceOfficerEmail !== undefined
          ? { grievanceOfficerEmail: String(body.grievanceOfficerEmail) }
          : {}),
        ...(body.grievanceOfficerPhone !== undefined
          ? { grievanceOfficerPhone: String(body.grievanceOfficerPhone) }
          : {}),
        ...(body.announcementText !== undefined ? { announcementText: String(body.announcementText) } : {}),
        ...(body.announcementHref !== undefined ? { announcementHref: String(body.announcementHref) } : {}),
        ...(body.announcementActive !== undefined ? { announcementActive: Boolean(body.announcementActive) } : {}),
        ...(body.defaultSeoTitle !== undefined ? { defaultSeoTitle: String(body.defaultSeoTitle) } : {}),
        ...(body.defaultSeoDescription !== undefined ? { defaultSeoDescription: String(body.defaultSeoDescription) } : {}),
        ...(body.ga4Id !== undefined ? { ga4Id: String(body.ga4Id).trim() } : {}),
        ...(body.metaPixelId !== undefined ? { metaPixelId: String(body.metaPixelId).trim() } : {}),
        ...(body.freeShippingThresholdInr !== undefined
          ? { freeShippingThresholdPaise: Math.max(0, Math.round(Number(body.freeShippingThresholdInr) * 100)) }
          : {}),
        ...(body.perSlotCapacity !== undefined
          ? { perSlotCapacity: Math.max(1, Math.min(20, Math.round(Number(body.perSlotCapacity)))) }
          : {}),
        ...(body.installLeadDays !== undefined
          ? { installLeadDays: Math.max(0, Math.min(60, Math.round(Number(body.installLeadDays)))) }
          : {}),
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'CMS',
      action: 'Updated storefront site config & seller details',
      entity: 'setting',
      entityId: 'default',
    });
    revalidateD2cTags(['cms', 'catalog']);
    return NextResponse.json({ ok: true, config });
  }

  if (body.kind === 'section') {
    const sec = await prisma.d2cPageSection.upsert({
      where: {
        pageKey_sectionKey: {
          pageKey: String(body.pageKey || 'home'),
          sectionKey: String(body.sectionKey),
        },
      },
      create: {
        pageKey: String(body.pageKey || 'home'),
        sectionKey: String(body.sectionKey),
        title: String(body.title || ''),
        subtitle: String(body.subtitle || ''),
        payloadJson: body.payloadJson ?? {},
        isActive: body.isActive !== false,
        updatedById: auth.ctx.session.userId,
      },
      update: {
        title: String(body.title || ''),
        subtitle: String(body.subtitle || ''),
        ...(body.payloadJson !== undefined ? { payloadJson: body.payloadJson } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        updatedById: auth.ctx.session.userId,
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'CMS',
      action: `Updated CMS section ${sec.pageKey}.${sec.sectionKey}`,
      entity: 'setting',
      entityId: sec.sectionKey,
    });
    revalidateD2cTags(['cms']);
    return NextResponse.json({ ok: true, section: sec });
  }

  if (body.kind === 'policy') {
    const pol = await prisma.d2cPolicyPage.upsert({
      where: { slug: String(body.slug) },
      create: {
        slug: String(body.slug),
        title: String(body.title || body.slug),
        contentMarkdown: String(body.contentMarkdown || ''),
        isPublished: body.isPublished !== false,
        updatedById: auth.ctx.session.userId,
      },
      update: {
        title: String(body.title || body.slug),
        contentMarkdown: String(body.contentMarkdown || ''),
        ...(body.isPublished !== undefined ? { isPublished: Boolean(body.isPublished) } : {}),
        updatedById: auth.ctx.session.userId,
      },
    });
    await logD2cAudit({
      actorUserId: auth.ctx.session.userId,
      actorName: auth.ctx.session.name,
      area: 'CMS',
      action: `Updated policy page ${pol.slug}`,
      entity: 'setting',
      entityId: pol.slug,
    });
    revalidateD2cTags(['cms']);
    return NextResponse.json({ ok: true, policy: pol });
  }

  return NextResponse.json({ error: 'Unknown CMS kind.' }, { status: 400 });
}
