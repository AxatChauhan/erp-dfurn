import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { todayCodeDate } from '@/lib/dates';
import { generateNextClientCode } from '@/app/api/clients/route';
import { canConvertToEnquiry, invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';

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
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { leadId } = body;
    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    const lead = await prisma.leadEngineItem.findUnique({
      where: { id: leadId },
      include: {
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
      // Re-check inside transaction to prevent double-click race conditions
      const freshLead = await tx.leadEngineItem.findUnique({
        where: { id: lead.id },
        select: { id: true, convertedEnquiryId: true },
      });
      if (freshLead?.convertedEnquiryId) {
        throw new Error('ALREADY_CONVERTED');
      }

      // 1. Find or create Client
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
            companyName: lead.companyName,
            contactPerson: lead.contactPerson || undefined,
            phones: lead.phone ? [lead.phone] : lead.whatsappPhone ? [lead.whatsappPhone] : [],
            emails: lead.email ? [lead.email] : [],
            sourceCategory: 'LEAD_ENGINE',
            sourceName: lead.category,
            country: 'India',
            state: 'Gujarat',
          },
        });
      }

      // 2. Generate sequential Enquiry Number
      const enquiryNumber = await generateNextEnquiryCodeTx(tx);
      const assignedSalesId = lead.assignedToId || session.employeeId || null;

      // 3. Retrieve any site visits and attachments to carry over
      const [completedVisits, leadAttachments] = await Promise.all([
        tx.leadSiteVisit.findMany({
          where: { leadId: lead.id },
          orderBy: { scheduledAt: 'desc' },
        }),
        tx.leadAttachment.findMany({
          where: { leadId: lead.id },
        }),
      ]);

      const latestVisit = completedVisits[0] || null;
      const visitSummaryNotes = latestVisit?.visitNotes
        ? `Site Visit Summary: ${latestVisit.visitNotes} · Readiness: ${latestVisit.siteReadiness}`
        : '';

      const enquiry = await tx.enquiry.create({
        data: {
          enquiryNumber,
          clientId: client.id,
          stage: 'Qualified',
          outcome: 'Open',
          brief: `Auto-converted from Lead (${lead.leadCode}) · Category: ${lead.category} · Score: ${lead.qualityScore} Pts.${visitSummaryNotes ? ` · ${visitSummaryNotes}` : ''}`,
          enteredById: session.userId,
          enteredByName: session.name,
          salespersonId: assignedSalesId,
          origin: {
            channel: 'LEAD_ENGINE',
            leadCode: lead.leadCode,
            convertedAt: new Date().toISOString(),
          },
          originKey: `lead_engine:${lead.leadCode.toLowerCase()}`,
        },
      });

      if (latestVisit) {
        const itemsToCreate: any[] = [];

        if (Array.isArray(latestVisit.productRequirements) && latestVisit.productRequirements.length > 0) {
          for (const prod of latestVisit.productRequirements as any[]) {
            const l = prod.l || 1200;
            const b = prod.b || 600;
            const h = prod.h || 750;
            itemsToCreate.push({
              enquiryId: enquiry.id,
              description: prod.productName || prod.categoryName || 'Commercial Furniture Item',
              quantity: Math.max(1, parseInt(String(prod.qty || 1), 10)),
              expectedDimensions: `L ${l} × B ${b} × H ${h} mm`,
              clientComment: prod.notes || null,
            });
          }
        }

        if (Array.isArray(latestVisit.measurements) && latestVisit.measurements.length > 0) {
          for (const m of latestVisit.measurements as any[]) {
            const l = m.l || 1000;
            const b = m.b || 1000;
            const h = m.h || 2800;
            itemsToCreate.push({
              enquiryId: enquiry.id,
              description: `${m.areaName || 'Site Room'} Millwork`,
              quantity: Math.max(1, parseInt(String(m.qty || 1), 10)),
              expectedDimensions: `L ${l} × B ${b} × H ${h} mm`,
              clientComment: m.notes || 'Measured on site visit',
            });
          }
        }

        if (itemsToCreate.length > 0) {
          await tx.enquiryItem.createMany({ data: itemsToCreate });
        }

        await tx.leadSiteVisit.updateMany({
          where: { leadId: lead.id },
          data: { enquiryId: enquiry.id },
        });
      }

      if (leadAttachments.length > 0) {
        await tx.enquiryFile.createMany({
          data: leadAttachments.map((att) => ({
            enquiryId: enquiry.id,
            slot: att.category || 'SITE_PHOTO',
            originalName: att.originalName,
            mimeType: att.mimeType,
            sizeBytes: att.sizeBytes,
            url: att.url,
            stage: 'Enquiry',
            uploadedByName: att.uploadedByName,
          })),
        });
      }

      const todayStr = new Date().toISOString().split('T')[0];
      await tx.communicationLog.create({
        data: {
          enquiryId: enquiry.id,
          stage: 'Enquiry',
          date: todayStr,
          mode: latestVisit ? 'Site Visit' : 'Call',
          description: `Converted from Lead ${lead.leadCode} (${latestVisit ? 'Site Visit Completed' : 'Interested Call'})`,
          comment: visitSummaryNotes || `Initial inquiry converted by ${session.name}`,
          loggedByName: session.name,
        },
      });

      const nowIso = new Date().toISOString();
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
