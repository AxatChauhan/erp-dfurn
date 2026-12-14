import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { getIstDayWindow } from '@/lib/dates';
import { canTransitionLeadStatus } from '@/lib/lead-engine/lead-rules';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';
import { extractPhoneLast10, isSyntheticPhoneLeadId } from '@/lib/telephony/mobile-helpers';

export async function POST(req: Request) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
    if (errorResponse) return errorResponse;
    const session = ctx.session;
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

    if (!recipientPhone || !messageContent) {
      return NextResponse.json({ error: 'recipientPhone and messageContent are required' }, { status: 400 });
    }

    let lead = null;
    if (leadId && !isSyntheticPhoneLeadId(leadId)) {
      lead = await prisma.leadEngineItem.findUnique({
        where: { id: leadId },
      });
    }
    if (!lead) {
      const last10 = extractPhoneLast10(isSyntheticPhoneLeadId(leadId) ? leadId : recipientPhone) || extractPhoneLast10(recipientPhone);
      if (last10.length >= 7) {
        lead = await prisma.leadEngineItem.findFirst({
          where: {
            OR: [
              { phone: { contains: last10 } },
              { whatsappPhone: { contains: last10 } },
            ],
          },
          orderBy: { updatedAt: 'desc' },
        });
      }
    }

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }
    if ((session.role === 'SALES' || session.role === 'USER') && lead.assignedToId !== session.employeeId) {
      return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
    }
    const resolvedLeadId = lead.id;

    if (lead.doNotCall) {
      return NextResponse.json(
        { error: 'Outreach blocked: Lead is marked Do Not Call / Opt-Out.' },
        { status: 403 }
      );
    }

    const assignedRepId = repId || session?.employeeId || lead.assignedToId || null;
    const actorName = repName || session?.name || 'Field Sales Rep';

    // 1. Create permanent LeadOutreachLog record
    const outreachLog = await prisma.leadOutreachLog.create({
      data: {
        leadId: resolvedLeadId,
        repId: assignedRepId,
        channel: String(channel).toUpperCase(),
        recipientPhone: String(recipientPhone).trim(),
        messageContent: String(messageContent).trim(),
        templateType: String(templateType).toUpperCase(),
        status: String(status).toUpperCase(),
      },
    });

    // 2. Add entry to Lead's enrichment log, contactChannels, stage dates, and auditLog
    const nowIso = new Date().toISOString();
    const todayStr = getIstDayWindow().isoDateIst;
    const normalizedChannel = String(channel).toUpperCase();
    const logTag = `[${normalizedChannel} Logged] (${todayStr}): ${templateType} sent to ${recipientPhone}`;
    const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
    const auditEntry = {
      timestamp: nowIso,
      action: `${normalizedChannel}_OUTREACH_SENT`,
      contactChannel: 'TEXT',
      channel: normalizedChannel,
      recipientPhone,
      templateType,
      changedBy: actorName,
      contentSnippet: messageContent.slice(0, 80),
    };

    const existingRaw = (lead.rawIntelligence as Record<string, any>) || {};
    const existingStageDates: Record<string, string> =
      existingRaw.leadStageDates && typeof existingRaw.leadStageDates === 'object'
        ? { ...(existingRaw.leadStageDates as Record<string, string>) }
        : { newAt: lead.createdAt ? new Date(lead.createdAt).toISOString() : nowIso };
    if (!existingStageDates.contactedAt) {
      existingStageDates.contactedAt = nowIso;
    }
    const existingChannels = Array.isArray(existingRaw.contactChannels)
      ? existingRaw.contactChannels.map((c: unknown) => String(c).toUpperCase())
      : [];
    const updatedChannels = existingChannels.includes('TEXT')
      ? existingChannels
      : [...existingChannels, 'TEXT'];

    const canAdvanceToContacted =
      lead.status === 'NEW' && canTransitionLeadStatus(lead, 'CONTACTED').allowed;

    const updatedLead = await prisma.leadEngineItem.update({
      where: { id: resolvedLeadId },
      data: {
        ...(canAdvanceToContacted ? { status: 'CONTACTED' } : {}),
        enrichmentLog: [lead.enrichmentLog, logTag].filter(Boolean).join(' · '),
        auditLog: [auditEntry, ...existingAudit].slice(0, 50),
        rawIntelligence: {
          ...existingRaw,
          contactChannels: updatedChannels,
          leadStageDates: existingStageDates,
        },
      },
      select: {
        status: true,
        auditLog: true,
        rawIntelligence: true,
        enrichmentLog: true,
      },
    });
    invalidateLeadKpiCache();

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
      leadStatus: updatedLead.status,
      auditLog: updatedLead.auditLog,
      rawIntelligence: updatedLead.rawIntelligence,
    });
  } catch (err: any) {
    console.error('Telephony message-log POST error:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
