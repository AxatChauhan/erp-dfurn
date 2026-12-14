import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';
import { normalizeSiteVisitProducts } from '@/lib/lead-engine/lead-rules';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { toSecureMediaUrl } from '@/lib/telephony/supabase-storage';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.view');
  if (errorResponse) return errorResponse;
  const session = ctx.session;

  const { id } = await params;
  const lead = await prisma.leadEngineItem.findUnique({
    where: { id },
    include: {
      assignedTo: {
        select: { id: true, name: true, employeeCode: true, designation: true },
      },
      convertedEnquiry: {
        select: { id: true, enquiryNumber: true, stage: true },
      },
      callSessions: {
        orderBy: { createdAt: 'desc' },
        take: 15,
        select: {
          id: true,
          sessionCode: true,
          phoneNumber: true,
          status: true,
          dispatchedAt: true,
          connectedAt: true,
          endedAt: true,
          durationSeconds: true,
          durationFormatted: true,
          outcome: true,
          quickNotes: true,
          recordingUrl: true,
          recordingDuration: true,
          transcription: true,
          aiSummary: true,
          detectedOutcome: true,
          aiDispositionReady: true,
          createdAt: true,
          rep: {
            select: { id: true, name: true, employeeCode: true },
          },
        },
      },
      outreachLogs: {
        orderBy: { dispatchedAt: 'desc' },
        take: 20,
        select: {
          id: true,
          channel: true,
          recipientPhone: true,
          messageContent: true,
          templateType: true,
          dispatchedAt: true,
          status: true,
          rep: {
            select: { id: true, name: true, employeeCode: true },
          },
        },
      },
      siteVisits: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          visitCode: true,
          enquiryId: true,
          status: true,
          scheduledAt: true,
          checkedInAt: true,
          checkedOutAt: true,
          checkInAddress: true,
          isGeofenceVerified: true,
          propertyType: true,
          siteReadiness: true,
          productRequirements: true,
          measurements: true,
          liftAvailable: true,
          loadingBayAccess: true,
          powerReady: true,
          floorPlanAvailable: true,
          metContactName: true,
          metContactRole: true,
          metContactPhone: true,
          visitNotes: true,
          nextAction: true,
          nextFollowUpAt: true,
          rep: {
            select: { id: true, name: true, employeeCode: true },
          },
          photos: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              url: true,
              category: true,
              originalName: true,
              caption: true,
              uploadedByName: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  if ((session.role === 'SALES' || session.role === 'USER') && lead.assignedToId !== session.employeeId) {
    return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
  }

  // Enrich site visit productRequirements with live MasterProduct thumbnails, SKUs, and rates
  const allVisitProds = (lead.siteVisits || []).flatMap((v) =>
    normalizeSiteVisitProducts(v.productRequirements)
  );
  const productIds = Array.from(
    new Set(allVisitProds.map((p) => p.productId).filter((pid): pid is string => Boolean(pid)))
  );
  const productCodes = Array.from(
    new Set(allVisitProds.map((p) => p.productCode).filter((c): c is string => Boolean(c)))
  );

  const masterById = new Map<string, any>();
  const masterByCode = new Map<string, any>();
  if (productIds.length > 0 || productCodes.length > 0) {
    const masters = await prisma.masterProduct.findMany({
      where: {
        OR: [
          ...(productIds.length > 0 ? [{ id: { in: productIds } }] : []),
          ...(productCodes.length > 0 ? [{ code: { in: productCodes } }] : []),
        ],
      },
      select: {
        id: true,
        code: true,
        name: true,
        thumbnail: true,
        baseSellingRate: true,
        unitOfMeasurement: true,
        nakedDimensions: true,
      },
    });
    for (const m of masters) {
      masterById.set(m.id, m);
      if (m.code) masterByCode.set(m.code, m);
    }
  }

  const enrichedLead = {
    ...lead,
    callSessions: (lead.callSessions || []).map((cs) => ({
      ...cs,
      recordingUrl: toSecureMediaUrl(cs.recordingUrl),
    })),
    siteVisits: (lead.siteVisits || []).map((visit) => ({
      ...visit,
      photos: (visit.photos || []).map((ph) => ({
        ...ph,
        url: toSecureMediaUrl(ph.url) || ph.url,
      })),
      productRequirements: Array.isArray(visit.productRequirements)
        ? (visit.productRequirements as any[]).map((rawProd: any) => {
            if (!rawProd || typeof rawProd !== 'object') return rawProd;
            const pid = rawProd.productId || rawProd.masterProductId || rawProd.refId;
            const pcode = rawProd.productCode || rawProd.code;
            const master = (pid && masterById.get(pid)) || (pcode && masterByCode.get(pcode)) || null;
            return {
              ...rawProd,
              productCode: pcode || master?.code || null,
              productName: rawProd.productName || rawProd.name || master?.name || 'Commercial Furniture Item',
              thumbnail: rawProd.thumbnail || master?.thumbnail || null,
              unitPrice: rawProd.unitPrice ?? master?.baseSellingRate ?? null,
              unit: rawProd.unit || master?.unitOfMeasurement || 'mm',
            };
          })
        : [],
    })),
  };

  return NextResponse.json({ lead: enrichedLead });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requirePermissionApi(req, 'leads.delete');
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const lead = await prisma.leadEngineItem.findUnique({
    where: { id },
    select: {
      id: true,
      leadCode: true,
      convertedEnquiryId: true,
      convertedEnquiry: { select: { enquiryNumber: true } },
    },
  });

  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  if (lead.convertedEnquiryId) {
    return NextResponse.json(
      {
        error: `Cannot delete lead ${lead.leadCode} because it is converted to Enquiry #${lead.convertedEnquiry?.enquiryNumber || lead.convertedEnquiryId}.`,
      },
      { status: 409 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.leadEngineItem.delete({ where: { id } });
  });

  invalidateLeadKpiCache();
  return NextResponse.json({ success: true, deletedId: id });
}
