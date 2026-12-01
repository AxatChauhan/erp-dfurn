import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

const VALID_STATUSES = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'QUALIFIED',
  'CONVERTED',
  'DISQUALIFIED',
] as const;

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { leadId, status, note, disqualifiedReason, disqualifiedNote, nextFollowUpAt } = body;

    if (!leadId) {
      return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
    }

    if (!status || !VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    const lead = await prisma.leadEngineItem.findUnique({
      where: { id: leadId },
    });

    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const existingRaw = (lead.rawIntelligence as Record<string, any>) || {};
    const existingStageDates = (existingRaw.leadStageDates as Record<string, string>) || {
      newAt: lead.createdAt ? new Date(lead.createdAt).toISOString() : nowIso,
    };

    // Update timestamp for the newly set status
    const stageKey = `${status.toLowerCase()}At`;
    const updatedStageDates = {
      ...existingStageDates,
      [stageKey]: nowIso,
    };

    // Build audit log entry
    const existingAudit = Array.isArray(lead.auditLog) ? (lead.auditLog as any[]) : [];
    const auditEntry = {
      timestamp: nowIso,
      action: 'STATUS_TRANSITION',
      previousStatus: lead.status,
      newStatus: status,
      changedBy: session.name || session.username || 'Caller',
      userRole: session.role || 'USER',
      note: note || (status === 'DISQUALIFIED' ? disqualifiedNote : undefined) || null,
      disqualifiedReason: status === 'DISQUALIFIED' ? disqualifiedReason : undefined,
    };

    const updateData: any = {
      status,
      auditLog: [auditEntry, ...existingAudit].slice(0, 50),
      rawIntelligence: {
        ...existingRaw,
        leadStageDates: updatedStageDates,
        disqualifiedReason: status === 'DISQUALIFIED' ? (disqualifiedReason || null) : existingRaw.disqualifiedReason,
        disqualifiedNote: status === 'DISQUALIFIED' ? (disqualifiedNote || null) : existingRaw.disqualifiedNote,
        nextFollowUpAt: nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : existingRaw.nextFollowUpAt,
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
