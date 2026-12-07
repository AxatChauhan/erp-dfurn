import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { VALID_LEAD_STATUSES, canTransitionLeadStatus } from '@/lib/lead-engine/lead-rules';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';
import { requirePermissionApi } from '@/lib/rbac/server-access';

export async function POST(req: Request) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
    if (errorResponse) return errorResponse;
    const session = ctx.session;

    const body = await req.json().catch(() => ({}));
    const {
      leadId,
      status,
      note,
      contactChannel,
      disqualifiedReason,
      disqualifiedNote,
      nextFollowUpAt,
    } = body;

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    if (!status || !(VALID_LEAD_STATUSES as readonly string[]).includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_LEAD_STATUSES.join(', ')}` },
        { status: 400 }
      );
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

    const transition = canTransitionLeadStatus(lead, status);
    if (!transition.allowed) {
      return NextResponse.json(
        { error: transition.reason || 'Cannot move lead stage backward.' },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const existingRaw = (lead.rawIntelligence as Record<string, any>) || {};
    const existingStageDates = (existingRaw.leadStageDates as Record<string, string>) || {
      newAt: lead.createdAt ? new Date(lead.createdAt).toISOString() : nowIso,
    };

    const stageKey = `${status.toLowerCase()}At`;
    const updatedStageDates: Record<string, string> = {
      ...existingStageDates,
      [stageKey]: nowIso,
    };

    if ((lead._count.callSessions > 0 || lead.status === 'CONTACTED') && !updatedStageDates.contactedAt) {
      updatedStageDates.contactedAt = nowIso;
    }

    const normalizedChannel =
      typeof contactChannel === 'string' && ['CALL', 'TEXT'].includes(contactChannel.trim().toUpperCase())
        ? contactChannel.trim().toUpperCase()
        : null;

    const existingChannels: string[] = Array.isArray(existingRaw.contactChannels)
      ? existingRaw.contactChannels.map((c: unknown) => String(c).toUpperCase())
      : [];
    const updatedChannels =
      normalizedChannel && !existingChannels.includes(normalizedChannel)
        ? [...existingChannels, normalizedChannel]
        : existingChannels;

    const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
    const auditEntry = {
      timestamp: nowIso,
      action: 'STATUS_TRANSITION',
      previousStatus: lead.status,
      newStatus: status,
      contactChannel: normalizedChannel,
      changedBy: session.name || session.username || 'Caller',
      userRole: session.role || 'USER',
      note: note || (status === 'DISQUALIFIED' ? disqualifiedNote : undefined) || null,
      disqualifiedReason: status === 'DISQUALIFIED' ? disqualifiedReason : undefined,
    };

    const parsedFollowUp = nextFollowUpAt ? new Date(nextFollowUpAt) : null;
    const validFollowUp = parsedFollowUp && !isNaN(parsedFollowUp.getTime()) ? parsedFollowUp : null;

    const updateData: any = {
      status,
      auditLog: [auditEntry, ...existingAudit].slice(0, 50),
      ...(validFollowUp ? { nextFollowUpAt: validFollowUp } : {}),
      rawIntelligence: {
        ...existingRaw,
        contactChannels: updatedChannels,
        leadStageDates: updatedStageDates,
        disqualifiedReason: status === 'DISQUALIFIED' ? (disqualifiedReason || null) : existingRaw.disqualifiedReason,
        disqualifiedNote: status === 'DISQUALIFIED' ? (disqualifiedNote || null) : existingRaw.disqualifiedNote,
        nextFollowUpAt: validFollowUp ? validFollowUp.toISOString() : existingRaw.nextFollowUpAt,
      },
    };

    if (note && status !== 'DISQUALIFIED') {
      const existingEnrichment = lead.enrichmentLog || '';
      updateData.enrichmentLog = `${existingEnrichment} | [${status}]: ${note}`.trim();
    }

    const updatedLead = await prisma.leadEngineItem.update({
      where: { id: leadId },
      data: updateData,
      include: {
        assignedTo: {
          select: { id: true, name: true, employeeCode: true, designation: true },
        },
        convertedEnquiry: {
          select: { id: true, enquiryNumber: true, stage: true },
        },
      },
    });

    invalidateLeadKpiCache();

    return NextResponse.json({
      success: true,
      lead: updatedLead,
      status: updatedLead.status,
      leadStageDates: updatedStageDates,
    });
  } catch (err: any) {
    console.error('Error updating lead status:', err);
    return NextResponse.json({ error: err.message || 'Failed to update status' }, { status: 500 });
  }
}
