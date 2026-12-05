import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));

    const {
      leadId,
      channel = 'WHATSAPP', // WHATSAPP, SMS, EMAIL
      recipientPhone,
      messageContent,
      templateType = 'CUSTOM',
      repId,
      repName,
      status = 'SENT',
    } = body;

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    if (!recipientPhone || !messageContent) {
      return NextResponse.json({ error: 'recipientPhone and messageContent are required' }, { status: 400 });
    }

    const lead = await prisma.leadEngineItem.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const assignedRepId = repId || session?.employeeId || lead.assignedToId || null;
    const actorName = repName || session?.name || 'Field Sales Rep';

    // 1. Create permanent LeadOutreachLog record
    const outreachLog = await prisma.leadOutreachLog.create({
      data: {
        leadId,
        repId: assignedRepId,
        channel: String(channel).toUpperCase(),
        recipientPhone: String(recipientPhone).trim(),
        messageContent: String(messageContent).trim(),
        templateType: String(templateType).toUpperCase(),
        status: String(status).toUpperCase(),
      },
    });

    // 2. Add entry to Lead's enrichment log and auditLog
    const todayStr = new Date().toISOString().split('T')[0];
    const logTag = `[${channel} Logged] (${todayStr}): ${templateType} sent to ${recipientPhone}`;
    const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
    const auditEntry = {
      timestamp: new Date().toISOString(),
      action: `${channel}_OUTREACH_SENT`,
      recipientPhone,
      templateType,
      changedBy: actorName,
      contentSnippet: messageContent.slice(0, 80),
    };

    await prisma.leadEngineItem.update({
      where: { id: leadId },
      data: {
        enrichmentLog: `${lead.enrichmentLog || ''} · ${logTag}`.trim(),
        auditLog: [auditEntry, ...existingAudit].slice(0, 50),
      },
    });

    // 3. If lead is already converted to Enquiry, log into CommunicationLog too
    if (lead.convertedEnquiryId) {
      await prisma.communicationLog.create({
        data: {
          enquiryId: lead.convertedEnquiryId,
          stage: 'Enquiry',
          date: todayStr,
          mode: channel === 'WHATSAPP' ? 'WhatsApp' : 'Call',
          description: `${channel} outreach (${templateType})`,
          comment: messageContent,
          loggedByName: actorName,
        },
      });
      await prisma.enquiry.update({
        where: { id: lead.convertedEnquiryId },
        data: { hasCommunication: true },
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Outreach message logged successfully',
      log: outreachLog,
    });
  } catch (err: any) {
    console.error('Telephony message-log POST error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
