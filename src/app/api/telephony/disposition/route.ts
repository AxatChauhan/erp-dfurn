import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';
import { getIstDayWindow } from '@/lib/dates';
import { assertSafeWebhookUrl } from '@/lib/telephony/webhook-security';
import { OUTCOME_LABELS, resolveDispositionLeadUpdate } from '@/lib/telephony/disposition-mapper';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';
import { hashPhoneForSuppression, normalizeCompanySuppressionKey } from '@/lib/lead-engine/compliance';

export async function POST(req: Request) {
  try {
    const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
    if (errorResponse) return errorResponse;
    const session = ctx.session;

    const body = await req.json().catch(() => ({}));
    let sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const phoneNumber = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim() : '';
    const outcome = body.outcome || body.disposition;
    const quickNotes = body.quickNotes || body.notes;
    const nextFollowUpAt = body.nextFollowUpAt || body.followUpDate;

    if (!outcome) {
      return NextResponse.json({ error: 'outcome is required' }, { status: 400 });
    }

    let callSession: any = null;
    if (sessionId && !sessionId.startsWith('MOBILE-') && !sessionId.startsWith('DIRECT-')) {
      callSession = await prisma.telephonyCallSession.findUnique({
        where: { id: sessionId },
        include: { lead: true, enquiry: true },
      });
    }

    const last10 = phoneNumber.replace(/\D/g, '').slice(-10);
    if (!callSession && last10) {
      callSession = await prisma.telephonyCallSession.findFirst({
        where: { phoneNumber: { contains: last10 } },
        orderBy: { createdAt: 'desc' },
        include: { lead: true, enquiry: true },
      });
    }

    if (!callSession && last10) {
      const lead = await prisma.leadEngineItem.findFirst({
        where: {
          ...(session.role === 'SALES' || session.role === 'USER'
            ? { assignedToId: session.employeeId || 'unassigned_blocked' }
            : {}),
          OR: [
            { phone: { contains: last10 } },
            { whatsappPhone: { contains: last10 } },
          ],
        },
      });
      if (lead) {
        callSession = await prisma.telephonyCallSession.create({
          data: {
            sessionCode: `DF-MOB-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
            repId: session.employeeId || null,
            userId: session.userId,
            leadId: lead.id,
            companyName: lead.companyName,
            contactPerson: lead.contactPerson,
            phoneNumber: lead.phone || phoneNumber,
            status: 'ENDED',
            endedAt: new Date(),
          },
          include: { lead: true, enquiry: true },
        });
      }
    }

    if (!callSession) {
      return NextResponse.json({ error: 'Call session not found' }, { status: 404 });
    }
    if (
      (session.role === 'SALES' || session.role === 'USER') &&
      callSession.lead &&
      callSession.lead.assignedToId !== session.employeeId
    ) {
      return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
    }
    sessionId = callSession.id;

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

      if (leadUpdate.doNotCall) {
        const hashes = Array.from(
          new Set(
            [callSession.lead.phone, callSession.lead.whatsappPhone, callSession.phoneNumber]
              .map((p) => hashPhoneForSuppression(p))
              .filter((h): h is string => Boolean(h))
          )
        );
        const normalizedCompany = normalizeCompanySuppressionKey(callSession.lead.companyName);
        for (const phoneHash of hashes) {
          await prisma.dncSuppression
            .upsert({
              where: { phoneHash },
              update: {
                reason: leadUpdate.doNotCallReason || outcome,
                normalizedCompany,
                sourceLeadCode: callSession.lead.leadCode,
              },
              create: {
                phoneHash,
                normalizedCompany,
                reason: leadUpdate.doNotCallReason || outcome,
                sourceLeadCode: callSession.lead.leadCode,
                createdById: session.userId,
              },
            })
            .catch(() => {});
        }
      }

      invalidateLeadKpiCache();
    }

    // 3. Enquiry & CommunicationLog Updates
    const targetEnquiryId = callSession.enquiryId || callSession.lead?.convertedEnquiryId;
    if (targetEnquiryId) {
      const today = getIstDayWindow().isoDateIst;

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
