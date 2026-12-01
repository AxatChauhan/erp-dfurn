import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function POST(req: Request) {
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
  });

  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  if (lead.convertedEnquiryId) {
    return NextResponse.json(
      { error: 'Lead is already converted to an enquiry', enquiryId: lead.convertedEnquiryId },
      { status: 409 }
    );
  }

  // 1. Find or create Client
  let client = await prisma.client.findFirst({
    where: {
      OR: [
        { name: { equals: lead.companyName, mode: 'insensitive' } },
        ...(lead.phone ? [{ phones: { array_contains: lead.phone } }] : []),
      ],
    },
  });

  if (!client) {
    // Generate sequential client code
    const clientCount = await prisma.client.count();
    const clientCode = `DF/C/B2B/${String(clientCount + 1).padStart(5, '0')}`;

    client = await prisma.client.create({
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
  const enquiryCount = await prisma.enquiry.count();
  const enquiryNumber = `DF_ENQ_${String(enquiryCount + 1).padStart(6, '0')}`;

  const assignedSalesId = lead.assignedToId || session.employeeId || null;

  // Retrieve any site visits and attachments to carry over
  const [completedVisits, leadAttachments] = await Promise.all([
    prisma.leadSiteVisit.findMany({
      where: { leadId: lead.id },
      orderBy: { scheduledAt: 'desc' },
    }),
    prisma.leadAttachment.findMany({
      where: { leadId: lead.id },
    }),
  ]);

  const latestVisit = completedVisits[0] || null;
  const visitSummaryNotes = latestVisit?.visitNotes
    ? `Site Visit Summary: ${latestVisit.visitNotes} · Readiness: ${latestVisit.siteReadiness}`
    : '';

  const enquiry = await prisma.enquiry.create({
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

  // 3. Carry over Site Visit Products & Measurements into EnquiryItem rows
  if (latestVisit) {
    const itemsToCreate: any[] = [];

    // Products from quick-select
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

    // Custom Room Measurements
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
      await prisma.enquiryItem.createMany({
        data: itemsToCreate,
      });
    }

    // Link site visits to the newly generated Enquiry
    await prisma.leadSiteVisit.updateMany({
      where: { leadId: lead.id },
      data: { enquiryId: enquiry.id },
    });
  }

  // 4. Carry over Site Photos into EnquiryFile records
  if (leadAttachments.length > 0) {
    await prisma.enquiryFile.createMany({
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

  // 5. Create initial CommunicationLog entry
  const todayStr = new Date().toISOString().split('T')[0];
  await prisma.communicationLog.create({
    data: {
      enquiryId: enquiry.id,
      stage: 'Enquiry',
      date: todayStr,
      mode: latestVisit ? 'Site Visit' : 'Call',
      description: `Converted from Lead ${lead.leadCode} (${latestVisit ? 'Site Visit Completed' : 'Qualified Call'})`,
      comment: visitSummaryNotes || `Initial inquiry converted by ${session.name}`,
      loggedByName: session.name,
    },
  });

  // 6. Mark Lead as CONVERTED
  await prisma.leadEngineItem.update({
    where: { id: lead.id },
    data: {
      status: 'CONVERTED',
      convertedEnquiryId: enquiry.id,
    },
  });

  return NextResponse.json({
    success: true,
    enquiryId: enquiry.id,
    enquiryNumber: enquiry.enquiryNumber,
    clientName: client.name,
  });
}
