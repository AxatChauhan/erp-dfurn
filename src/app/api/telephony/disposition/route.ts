import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { assertSafeWebhookUrl } from '@/lib/telephony/webhook-security';
import { OUTCOME_LABELS, resolveDispositionLeadUpdate } from '@/lib/telephony/disposition-mapper';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const sessionId = body.sessionId;
    const outcome = body.outcome || body.disposition;
    const quickNotes = body.quickNotes || body.notes;
    const nextFollowUpAt = body.nextFollowUpAt || body.followUpDate;

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    if (!outcome) {
      return NextResponse.json({ error: 'outcome is required' }, { status: 400 });
    }

    const callSession = await prisma.telephonyCallSession.findUnique({
      where: { id: sessionId },
      include: { lead: true, enquiry: true },
    });

    if (!callSession) {
      return NextResponse.json({ error: 'Call session not found' }, { status: 404 });
    }

    const parsedFollowUp = nextFollowUpAt ? new Date(nextFollowUpAt) : null;
    const validFollowUp = parsedFollowUp && !isNaN(parsedFollowUp.getTime()) ? parsedFollowUp : null;
    const outcomeLabel = OUTCOME_LABELS[outcome] || outcome;
    const notesSummary = quickNotes ? String(quickNotes).trim() : null;

    // 1. Update TelephonyCallSession
    const updatedSession = await prisma.telephonyCallSession.update({
      where: { id: sessionId },
      data: {
        outcome,
        quickNotes: notesSummary,
        nextFollowUpAt: validFollowUp,
        dispositionSaved: true,
        status: 'ENDED',
        ...(callSession.endedAt ? {} : { endedAt: new Date() }),
      },
    });

    // Notify handset to dismiss floating mobile disposition prompt if active
    try {
      const rep = callSession.repId
        ? await prisma.employee.findUnique({ where: { id: callSession.repId }, select: { telephonyWebhookUrl: true } })
        : null;
      const webhook =
        rep?.telephonyWebhookUrl ||
        (callSession.userId
          ? (await prisma.user.findUnique({ where: { id: callSession.userId }, select: { telephonyWebhookUrl: true } }))?.telephonyWebhookUrl
          : null);
      if (webhook) {
        const phoneHost = assertSafeWebhookUrl(webhook.replace(/\/dial.*$/, '')).toString();
        fetch(`${phoneHost}/dismiss-hud`, { method: 'POST', signal: AbortSignal.timeout(1500) }).catch(() => {});
      }
    } catch {}

    // 2. Lead Pipeline Updates (unified status, nextFollowUpAt, leadStageDates, auditLog)
    if (callSession.leadId && callSession.lead) {
      const leadUpdate = resolveDispositionLeadUpdate({
        outcome,
        currentStatus: callSession.lead.status,
        currentEnrichmentLog: callSession.lead.enrichmentLog,
        currentRawIntelligence: callSession.lead.rawIntelligence,
        currentAuditLog: callSession.lead.auditLog,
        notesSummary,
        nextFollowUpAt: validFollowUp,
        actorName: session.name || session.username || 'Caller',
        actorRole: session.role || 'USER',
      });

      await prisma.leadEngineItem.update({
        where: { id: callSession.lead.id },
        data: leadUpdate,
      });
      invalidateLeadKpiCache();
    }

    // 3. Enquiry & CommunicationLog Updates
    const targetEnquiryId = callSession.enquiryId || callSession.lead?.convertedEnquiryId;
    if (targetEnquiryId) {
      const today = new Date().toISOString().split('T')[0];

      if (validFollowUp) {
        await prisma.enquiry.update({
          where: { id: targetEnquiryId },
          data: {
            nextFollowUp: validFollowUp,
            hasCommunication: true,
          },
        });
      }

      await prisma.communicationLog.create({
        data: {
          enquiryId: targetEnquiryId,
          stage: 'Enquiry',
          date: today,
          mode: 'Call',
          description: `Call Outcome: ${outcomeLabel} (Duration: ${callSession.durationFormatted || 'Logged'})`,
          comment: notesSummary,
          loggedByName: session.name,
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Call disposition saved successfully',
      session: updatedSession,
    });
  } catch (err: any) {
    console.error('Telephony disposition error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
