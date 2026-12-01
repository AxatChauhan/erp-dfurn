import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

const OUTCOME_LABELS: Record<string, string> = {
  INTERESTED_CATALOG: 'Interested: Send Catalog',
  QUOTE_REQUESTED: 'Need Workstation Quote',
  FOLLOW_UP: 'Follow Up Scheduled',
  GATEKEEPER: 'Gatekeeper Refused / Transferred',
  BUSY_CALLBACK: 'Busy / Callback Requested',
  NOT_ICP: 'Not ICP / Residential Only',
  WRONG_NUMBER: 'Wrong / Inactive Number',
};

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
    const outcomeLabel = OUTCOME_LABELS[outcome] || outcome;
    const notesSummary = quickNotes ? quickNotes.trim() : null;

    // 1. Update TelephonyCallSession
    const updatedSession = await prisma.telephonyCallSession.update({
      where: { id: sessionId },
      data: {
        outcome,
        quickNotes: notesSummary,
        nextFollowUpAt: parsedFollowUp,
        dispositionSaved: true,
        status: callSession.status === 'ENDED' ? 'ENDED' : 'ENDED',
      },
    });

    // Notify handset to dismiss floating mobile disposition prompt if active
    try {
      const rep = callSession.repId ? await prisma.employee.findUnique({ where: { id: callSession.repId }, select: { telephonyWebhookUrl: true } }) : null;
      const webhook = rep?.telephonyWebhookUrl || (callSession.userId ? (await prisma.user.findUnique({ where: { id: callSession.userId }, select: { telephonyWebhookUrl: true } }))?.telephonyWebhookUrl : null);
      if (webhook) {
        const phoneHost = webhook.replace(/\/dial.*$/, '');
        fetch(`${phoneHost}/dismiss-hud`, { method: 'POST', signal: AbortSignal.timeout(1500) }).catch(() => {});
      }
    } catch {}

    // 2. Lead Pipeline Updates
    if (callSession.leadId) {
      const currentLead = callSession.lead;
      if (currentLead) {
        const leadUpdates: any = {};

        if (outcome === 'NOT_ICP') {
          leadUpdates.status = 'DISQUALIFIED';
          leadUpdates.icpVerdictReason = notesSummary || 'Marked Not ICP / Residential by sales rep via mobile call';
        } else if (outcome === 'QUOTE_REQUESTED' || outcome === 'INTERESTED_CATALOG') {
          if (currentLead.status === 'NEW') {
            leadUpdates.status = 'CONTACTED';
          }
        }

        const logEntry = `Disposition [${outcomeLabel}]: ${notesSummary || 'No notes'}`;
        leadUpdates.enrichmentLog = `${currentLead.enrichmentLog || ''} · ${logEntry}`.trim();

        await prisma.leadEngineItem.update({
          where: { id: currentLead.id },
          data: leadUpdates,
        });
      }
    }

    // 3. Enquiry & CommunicationLog Updates
    const targetEnquiryId = callSession.enquiryId || callSession.lead?.convertedEnquiryId;
    if (targetEnquiryId) {
      const today = new Date().toISOString().split('T')[0];

      if (parsedFollowUp) {
        await prisma.enquiry.update({
          where: { id: targetEnquiryId },
          data: {
            nextFollowUp: parsedFollowUp,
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
