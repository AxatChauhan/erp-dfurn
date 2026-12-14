import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { todayCodeDate } from '@/lib/dates';
import { generateNextClientCode } from '@/app/api/clients/route';
import { canConvertToEnquiry, invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';
import { normalizeSiteVisitProducts } from '@/lib/lead-engine/lead-rules';
import { buildLeadToEnquiryTransfer } from '@/lib/lead-engine/conversion-mapper';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { toSecureMediaUrl } from '@/lib/telephony/supabase-storage';
import { sendPushToAdmins } from '@/lib/telephony/admin-notifications';

async function generateNextEnquiryCodeTx(tx: any): Promise<string> {
  const dateStr = todayCodeDate();
  const prefix = `DF_ENQ_${dateStr}_`;

  const latestToday = await tx.enquiry.findFirst({
    where: { enquiryNumber: { startsWith: prefix } },
    orderBy: { enquiryNumber: 'desc' },
    select: { enquiryNumber: true },
  });

  let nextSeq = 1;
  if (latestToday?.enquiryNumber) {
    const parts = latestToday.enquiryNumber.split('_');
    const parsed = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(parsed)) {
      nextSeq = parsed + 1;
    }
  }

  while (true) {
    const candidate = `${prefix}${String(nextSeq).padStart(2, '0')}`;
    const exists = await tx.enquiry.findUnique({
      where: { enquiryNumber: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
    nextSeq++;
  }
}

export async function POST(req: Request) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.convert');
    if (errorResponse) return errorResponse;
    const session = ctx.session;

    const body = await req.json().catch(() => ({}));
    const { leadId } = body;
    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    const lead = await prisma.leadEngineItem.findUnique({
      where: { id: leadId },
      include: {
        assignedTo: { select: { id: true, name: true, employeeCode: true } },
        _count: { select: { callSessions: true } },
      },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    if ((session.role === 'SALES' || session.role === 'USER') && lead.assignedToId !== session.employeeId) {
      return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
    }

    if (lead.convertedEnquiryId) {
      return NextResponse.json(
        { error: 'Lead is already converted to an enquiry', enquiryId: lead.convertedEnquiryId },
        { status: 409 }
      );
    }

    const eligibility = canConvertToEnquiry(lead);
    if (!eligibility.allowed) {
      return NextResponse.json(
        { error: eligibility.reason || 'Lead must be contacted and marked Interested before converting to Enquiry.' },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const freshLead = await tx.leadEngineItem.findUnique({
        where: { id: lead.id },
        select: { id: true, convertedEnquiryId: true },
      });
      if (freshLead?.convertedEnquiryId) {
        throw new Error('ALREADY_CONVERTED');
      }

      const [siteVisits, leadAttachments, callSessions, categories] = await Promise.all([
        tx.leadSiteVisit.findMany({
          where: { leadId: lead.id },
          orderBy: { scheduledAt: 'desc' },
        }),
        tx.leadAttachment.findMany({
          where: { leadId: lead.id },
        }),
        tx.telephonyCallSession.findMany({
          where: { leadId: lead.id },
          orderBy: { createdAt: 'desc' },
          include: { rep: { select: { name: true } } },
        }),
        tx.category.findMany({
          select: { id: true, name: true, code: true },
        }),
      ]);

      const normalizedProds = siteVisits.flatMap((v) => normalizeSiteVisitProducts(v.productRequirements));
      const productIds = Array.from(
        new Set(normalizedProds.map((p) => p.productId).filter((pid): pid is string => Boolean(pid)))
      );
      const productCodes = Array.from(
        new Set(normalizedProds.map((p) => p.productCode).filter((c): c is string => Boolean(c)))
      );

      const masterById = new Map<string, any>();
      const masterByCode = new Map<string, any>();
      if (productIds.length > 0 || productCodes.length > 0) {
        const masters = await tx.masterProduct.findMany({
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
            baseSellingRate: true,
            nakedDimensions: true,
            categoryId: true,
          },
        });
        for (const m of masters) {
          masterById.set(m.id, m);
          if (m.code) masterByCode.set(m.code, m);
        }
      }

      const matchedCat =
        categories.find((c) => {
          const n = c.name.toLowerCase();
          if (lead.category === 'IT_TECH' || lead.category === 'CORPORATE_OFFICE' || lead.segment === 'COMM-WKSP') {
            return n.includes('workstation') || n.includes('office');
          }
          if (lead.segment === 'HOSP-FURN' || lead.segment === 'COMM-HOST') {
            return n.includes('wardrobe') || n.includes('living');
          }
          return false;
        }) || null;

      const transfer = buildLeadToEnquiryTransfer({
        lead,
        siteVisits,
        callSessions,
        masterById,
        masterByCode,
        fallbackCategoryId: matchedCat?.id || null,
        convertedByName: session.name,
      });

      const pdmName =
        lead.primaryDecisionMaker &&
        typeof lead.primaryDecisionMaker === 'object' &&
        !Array.isArray(lead.primaryDecisionMaker)
          ? ((lead.primaryDecisionMaker as Record<string, any>).name as string | undefined)
          : undefined;

      let client = await tx.client.findFirst({
        where: {
          OR: [
            { name: { equals: lead.companyName, mode: 'insensitive' } },
            ...(lead.phone ? [{ phones: { array_contains: lead.phone } }] : []),
          ],
        },
      });

      if (!client) {
        const clientCode = await generateNextClientCode('B2B', tx);
        client = await tx.client.create({
          data: {
            clientCode,
            clientType: 'Business',
            businessMode: 'B2B',
            name: lead.companyName,
            companyName: transfer.clientCompanyName,
            contactPerson: lead.contactPerson || pdmName || undefined,
            phones: transfer.clientPhones,
            phoneDetails: transfer.clientPhoneDetails,
            emails: transfer.clientEmails,
            addresses: transfer.clientAddresses.length > 0 ? transfer.clientAddresses : undefined,
            taxId: transfer.clientTaxId,
            sourceCategory: 'LEAD_ENGINE',
            sourceName: lead.category,
            country: 'India',
            state: 'Gujarat',
          },
        });
      } else {
        const existingPhones = Array.isArray(client.phones) ? (client.phones as string[]) : [];
        const existingEmails = Array.isArray(client.emails) ? (client.emails as string[]) : [];
        const existingAddresses = Array.isArray(client.addresses) ? (client.addresses as any[]) : [];
        const mergedPhones = Array.from(new Set([...existingPhones, ...transfer.clientPhones]));
        const mergedEmails = Array.from(new Set([...existingEmails, ...transfer.clientEmails]));
        client = await tx.client.update({
          where: { id: client.id },
          data: {
            companyName: client.companyName || transfer.clientCompanyName,
            contactPerson: client.contactPerson || lead.contactPerson || pdmName || undefined,
            phones: mergedPhones,
            phoneDetails: client.phoneDetails ?? (transfer.clientPhoneDetails.length > 0 ? transfer.clientPhoneDetails : undefined),
            emails: mergedEmails,
            addresses: existingAddresses.length > 0 ? existingAddresses : (transfer.clientAddresses.length > 0 ? transfer.clientAddresses : undefined),
            taxId: client.taxId || transfer.clientTaxId,
          },
        });
      }

      const enquiryNumber = await generateNextEnquiryCodeTx(tx);
      const assignedSalesId = lead.assignedToId || session.employeeId || null;
      let assignedSalesName = lead.assignedTo?.name || null;
      if (!assignedSalesName && assignedSalesId) {
        const emp = await tx.employee.findUnique({
          where: { id: assignedSalesId },
          select: { name: true },
        });
        assignedSalesName = emp?.name || session.name || null;
      }

      const nowIso = new Date().toISOString();

      const enquiry = await tx.enquiry.create({
        data: {
          enquiryNumber,
          clientId: client.id,
          stage: 'Qualified',
          outcome: 'Open',
          brief: transfer.brief,
          notes: transfer.notes || null,
          propertyType: transfer.propertyType,
          opportunityValue: transfer.opportunityValue,
          estimatedBudget: transfer.opportunityValue,
          nextFollowUp: transfer.nextFollowUp,
          categoryId: transfer.inferredCategoryId,
          sourceCategory: 'LEAD_ENGINE',
          sourceName: lead.category,
          enteredById: session.userId,
          enteredByName: session.name,
          salespersonId: assignedSalesId,
          salespersonName: assignedSalesName,
          qualifiedById: session.userId,
          qualifiedByName: session.name,
          stageDates: { Qualified: nowIso },
          hasCommunication: true,
          history: [
            {
              type: 'QUALIFIED',
              at: nowIso,
              byId: session.userId,
              byName: session.name,
              atStage: 'Qualified',
              source: 'LEAD_ENGINE',
            },
          ],
          origin: {
            channel: 'LEAD_ENGINE',
            leadId: lead.id,
            leadCode: lead.leadCode,
            city: lead.city,
            segment: lead.segment,
            qualityScore: lead.qualityScore,
            leadTier: lead.leadTier,
            convertedAt: nowIso,
          },
          originKey: `lead_engine:${lead.leadCode.toLowerCase()}`,
        },
      });

      if (transfer.enquiryItems.length > 0) {
        await tx.enquiryItem.createMany({
          data: transfer.enquiryItems.map((it) => ({
            enquiryId: enquiry.id,
            ...it,
          })),
        });
      }

      if (siteVisits.length > 0) {
        await tx.leadSiteVisit.updateMany({
          where: { leadId: lead.id },
          data: { enquiryId: enquiry.id },
        });
      }

      if (callSessions.length > 0) {
        await tx.telephonyCallSession.updateMany({
          where: { leadId: lead.id },
          data: { enquiryId: enquiry.id, clientId: client.id },
        });
      }

      const enquiryFiles: any[] = leadAttachments.map((att) => ({
        enquiryId: enquiry.id,
        slot: att.category || 'SITE_PHOTO',
        originalName: att.originalName,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        url: toSecureMediaUrl(att.url) || att.url,
        stage: 'Enquiry',
        uploadedByName: att.uploadedByName,
      }));

      for (const cs of callSessions) {
        if (cs.recordingUrl) {
          enquiryFiles.push({
            enquiryId: enquiry.id,
            slot: 'CALL_RECORDING',
            originalName: `${cs.sessionCode || 'call-recording'}.m4a`,
            mimeType: 'audio/mp4',
            sizeBytes: 0,
            url: toSecureMediaUrl(cs.recordingUrl) || cs.recordingUrl,
            stage: 'Enquiry',
            uploadedByName: cs.rep?.name || assignedSalesName || 'Caller',
          });
        }
      }

      if (enquiryFiles.length > 0) {
        await tx.enquiryFile.createMany({ data: enquiryFiles });
      }

      if (transfer.communicationLogs.length > 0) {
        await tx.communicationLog.createMany({
          data: transfer.communicationLogs.map((log) => ({
            enquiryId: enquiry.id,
            ...log,
          })),
        });
      }

      const existingRaw = (lead.rawIntelligence as Record<string, any>) || {};
      const existingStageDates = (existingRaw.leadStageDates as Record<string, string>) || {};
      const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];

      await tx.leadEngineItem.update({
        where: { id: lead.id },
        data: {
          status: 'CONVERTED',
          convertedEnquiryId: enquiry.id,
          rawIntelligence: {
            ...existingRaw,
            leadStageDates: { ...existingStageDates, convertedAt: nowIso },
          },
          auditLog: [
            {
              timestamp: nowIso,
              action: 'STATUS_TRANSITION',
              previousStatus: lead.status,
              newStatus: 'CONVERTED',
              changedBy: session.name || session.username || 'Caller',
              userRole: session.role || 'USER',
              note: `Converted to Enquiry #${enquiry.enquiryNumber}`,
            },
            ...existingAudit,
          ].slice(0, 50),
        },
      });

      return { enquiry, client };
    });

    invalidateLeadKpiCache();
    sendPushToAdmins(
      'leadConverted',
      {
        title: 'Lead Converted to Enquiry',
        body: `${lead.companyName} -> ${result.enquiry.enquiryNumber} (by ${session.name || 'Rep'})`,
        data: {
          type: 'LEAD_CONVERTED',
          leadId: lead.id,
          enquiryId: result.enquiry.id,
        },
      },
      session.userId
    ).catch(() => {});

    return NextResponse.json({
      success: true,
      enquiry: {
        id: result.enquiry.id,
        enquiryNumber: result.enquiry.enquiryNumber,
        stage: result.enquiry.stage,
      },
      enquiryId: result.enquiry.id,
      enquiryNumber: result.enquiry.enquiryNumber,
      clientName: result.client.name,
    });
  } catch (err: any) {
    if (err?.message === 'ALREADY_CONVERTED') {
      return NextResponse.json({ error: 'Lead is already converted to an enquiry' }, { status: 409 });
    }
    console.error('Lead conversion error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to convert lead' }, { status: 500 });
  }
}
