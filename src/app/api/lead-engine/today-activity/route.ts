import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';

function getIstDayWindow(): { startUtc: Date; endUtc: Date; dateLabelIst: string } {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const now = new Date();
  const istNow = new Date(now.getTime() + istOffsetMs);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate();

  const istMidnightUtcMs = Date.UTC(year, month, day, 0, 0, 0) - istOffsetMs;
  const startUtc = new Date(istMidnightUtcMs);
  const endUtc = new Date(istMidnightUtcMs + 24 * 60 * 60 * 1000 - 1);

  const dateLabelIst = istNow.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return { startUtc, endUtc, dateLabelIst };
}

export async function GET(req: Request) {
  try {
    const { ctx, errorResponse } = await requireAnyPermissionApi(req, [
      'leads.todayActivity',
      'leads.teamActivity',
    ]);
    if (errorResponse) return errorResponse;
    const { session } = ctx;

    const { startUtc, endUtc, dateLabelIst } = getIstDayWindow();

    const callWhere: any = {
      createdAt: { gte: startUtc, lte: endUtc },
      OR: [
        { userId: session.userId },
        ...(session.employeeId ? [{ repId: session.employeeId }] : []),
      ],
    };

    const outreachPromise = session.employeeId
      ? prisma.leadOutreachLog.findMany({
          where: {
            dispatchedAt: { gte: startUtc, lte: endUtc },
            OR: [
              { repId: session.employeeId },
              { lead: { assignedToId: session.employeeId } },
            ],
          },
          orderBy: { dispatchedAt: 'desc' },
          take: 100,
          select: {
            id: true,
            channel: true,
            recipientPhone: true,
            messageContent: true,
            templateType: true,
            dispatchedAt: true,
            leadId: true,
            lead: { select: { companyName: true, leadCode: true } },
          },
        })
      : Promise.resolve([]);

    const visitsPromise = session.employeeId
      ? prisma.leadSiteVisit.findMany({
          where: {
            OR: [
              { repId: session.employeeId },
              { lead: { assignedToId: session.employeeId } },
            ],
            AND: [
              {
                OR: [
                  { scheduledAt: { gte: startUtc, lte: endUtc } },
                  { checkedInAt: { gte: startUtc, lte: endUtc } },
                ],
              },
            ],
          },
          orderBy: { scheduledAt: 'desc' },
          take: 50,
          select: {
            id: true,
            visitCode: true,
            status: true,
            scheduledAt: true,
            checkedInAt: true,
            visitNotes: true,
            leadId: true,
            lead: { select: { companyName: true, leadCode: true } },
          },
        })
      : Promise.resolve([]);

    const [calls, outreachLogs, siteVisits, assignedCount, followUpsDueCount] = await Promise.all([
      prisma.telephonyCallSession.findMany({
        where: callWhere,
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          companyName: true,
          phoneNumber: true,
          status: true,
          outcome: true,
          detectedOutcome: true,
          durationSeconds: true,
          durationFormatted: true,
          quickNotes: true,
          createdAt: true,
          leadId: true,
          lead: { select: { leadCode: true } },
        },
      }),
      outreachPromise,
      visitsPromise,
      session.employeeId
        ? prisma.leadEngineItem.count({ where: { assignedToId: session.employeeId } })
        : Promise.resolve(0),
      session.employeeId
        ? prisma.leadEngineItem.count({
            where: {
              assignedToId: session.employeeId,
              status: { notIn: ['CONVERTED', 'DISQUALIFIED'] },
              nextFollowUpAt: { gte: startUtc, lte: endUtc },
            },
          })
        : Promise.resolve(0),
    ]);

    const touchedLeadIds = new Set<string>();
    for (const c of calls) {
      if (c.leadId) touchedLeadIds.add(c.leadId);
    }
    for (const o of outreachLogs) {
      if (o.leadId) touchedLeadIds.add(o.leadId);
    }
    for (const v of siteVisits) {
      if (v.leadId) touchedLeadIds.add(v.leadId);
    }

    const totalTalkSeconds = calls.reduce((acc, c) => acc + (c.durationSeconds || 0), 0);

    return NextResponse.json({
      dateLabelIst,
      repName: session.name,
      summary: {
        callsCount: calls.length,
        textsCount: outreachLogs.length,
        visitsCount: siteVisits.length,
        touchedLeadsCount: touchedLeadIds.size,
        assignedCount,
        followUpsDueCount,
        totalTalkSeconds,
      },
      calls: calls.map((c) => ({
        id: c.id,
        companyName: c.companyName,
        leadCode: c.lead?.leadCode || null,
        phoneNumber: c.phoneNumber,
        outcome: c.outcome || c.detectedOutcome || c.status,
        durationFormatted: c.durationFormatted || `${c.durationSeconds || 0}s`,
        quickNotes: c.quickNotes,
        at: c.createdAt.toISOString(),
      })),
      texts: outreachLogs.map((o) => ({
        id: o.id,
        companyName: o.lead?.companyName || 'Lead Prospect',
        leadCode: o.lead?.leadCode || null,
        channel: o.channel,
        recipientPhone: o.recipientPhone,
        messageContent: o.messageContent,
        at: o.dispatchedAt.toISOString(),
      })),
      visits: siteVisits.map((v) => ({
        id: v.id,
        visitCode: v.visitCode,
        companyName: v.lead?.companyName || 'Lead Account',
        leadCode: v.lead?.leadCode || null,
        status: v.status,
        visitNotes: v.visitNotes,
        at: (v.checkedInAt || v.scheduledAt).toISOString(),
      })),
    });
  } catch (err: any) {
    console.error('Today activity API error:', err);
    return NextResponse.json({ error: err?.message || 'Internal server error' }, { status: 500 });
  }
}
