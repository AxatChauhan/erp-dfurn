import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = new URL(req.url);
    const search = url.searchParams.get('search')?.trim() || '';
    const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '50', 10)));
    const filter = url.searchParams.get('filter') || 'ALL'; // ALL, TODAY, UNCALLED, PRIORITY, FOLLOW_UP, VISIT_PENDING

    const where: any = {
      phone: { not: null },
      doNotCall: false,
    };

    // Rep isolation for sales/user role
    if (session.role === 'SALES' || session.role === 'USER') {
      where.assignedToId = session.employeeId || 'unassigned_blocked';
    }

    if (search) {
      where.OR = [
        { companyName: { contains: search, mode: 'insensitive' } },
        { contactPerson: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { city: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
      ];
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);

    if (filter === 'TODAY') {
      where.OR = [
        { nextFollowUpAt: { gte: todayStart, lt: todayEnd } },
        { siteVisits: { some: { scheduledAt: { gte: todayStart, lt: todayEnd } } } },
      ];
    } else if (filter === 'UNCALLED') {
      where.status = 'NEW';
      where.callSessions = { none: {} };
    } else if (filter === 'PRIORITY') {
      where.OR = [
        { isStarredByBoss: true },
        { bossPriority: 'HIGH' },
        { leadTier: { in: ['A+', 'A', 'TIER_1_ENTERPRISE', 'TIER_1', 'PRIORITY', 'ENTERPRISE'] } },
      ];
    } else if (filter === 'FOLLOW_UP') {
      where.status = { in: ['CONTACTED', 'FOLLOW_UP'] };
    } else if (filter === 'VISIT_PENDING') {
      where.siteVisits = { some: { status: { in: ['SCHEDULED', 'IN_PROGRESS'] } } };
    }

    const items = await prisma.leadEngineItem.findMany({
      where,
      orderBy: [
        { isStarredByBoss: 'desc' },
        { bossPriority: 'desc' },
        { leadTier: 'asc' },
        { updatedAt: 'desc' },
      ],
      take: limit,
      select: {
        id: true,
        leadCode: true,
        companyName: true,
        contactPerson: true,
        phone: true,
        address: true,
        category: true,
        leadTier: true,
        city: true,
        status: true,
        bossPriority: true,
        isStarredByBoss: true,
        bossNotes: true,
        rawIntelligence: true,
        nextFollowUpAt: true,
        _count: {
          select: {
            siteVisits: true,
            callSessions: true,
            attachments: true,
          },
        },
        siteVisits: {
          orderBy: { scheduledAt: 'desc' },
          take: 1,
          select: {
            id: true,
            visitCode: true,
            status: true,
            scheduledAt: true,
            checkedInAt: true,
            isGeofenceVerified: true,
            distanceToSiteMeters: true,
          },
        },
        callSessions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            durationSeconds: true,
            durationFormatted: true,
            outcome: true,
            createdAt: true,
            aiSummary: true,
            transcription: true,
          },
        },
        outreachLogs: {
          orderBy: { dispatchedAt: 'desc' },
          take: 1,
          select: {
            channel: true,
            dispatchedAt: true,
            messageContent: true,
            templateType: true,
          },
        },
      },
    });

    const leads = items.map((item) => {
      let archetype = item.category || 'Commercial Enterprise';
      if (item.rawIntelligence && typeof item.rawIntelligence === 'object') {
        const intel = item.rawIntelligence as Record<string, any>;
        if (intel.archetype) archetype = String(intel.archetype);
        else if (intel.primaryDomain) archetype = String(intel.primaryDomain);
      }

      const lastCall = item.callSessions[0] || null;
      const latestVisit = item.siteVisits[0] || null;
      const lastOutreach = item.outreachLogs[0] || null;

      return {
        id: item.id,
        leadCode: item.leadCode,
        companyName: item.companyName,
        contactPerson: item.contactPerson || 'Decision Maker',
        phone: item.phone,
        address: item.address,
        category: archetype,
        leadTier: item.leadTier || 'B',
        city: item.city || 'Ahmedabad',
        status: item.status,
        bossPriority: item.bossPriority || 'NORMAL',
        isStarredByBoss: item.isStarredByBoss || false,
        bossNotes: item.bossNotes || null,
        nextFollowUpAt: item.nextFollowUpAt || null,
        counts: {
          visits: item._count.siteVisits,
          calls: item._count.callSessions,
          photos: item._count.attachments,
        },
        latestVisit: latestVisit
          ? {
              id: latestVisit.id,
              visitCode: latestVisit.visitCode,
              status: latestVisit.status,
              scheduledAt: latestVisit.scheduledAt,
              isGeofenceVerified: latestVisit.isGeofenceVerified,
              distanceToSiteMeters: latestVisit.distanceToSiteMeters,
            }
          : null,
        lastCall: lastCall
          ? {
              durationSeconds: lastCall.durationSeconds || 0,
              durationFormatted: lastCall.durationFormatted || `${lastCall.durationSeconds || 0}s`,
              outcome: lastCall.outcome || null,
              calledAt: lastCall.createdAt,
              aiSummary: lastCall.aiSummary || null,
              transcription: lastCall.transcription || null,
            }
          : null,
        lastOutreach: lastOutreach
          ? {
              channel: lastOutreach.channel,
              dispatchedAt: lastOutreach.dispatchedAt,
              templateType: lastOutreach.templateType,
              snippet: lastOutreach.messageContent.slice(0, 60),
            }
          : null,
      };
    });

    return NextResponse.json({
      success: true,
      count: leads.length,
      leads,
    });
  } catch (err: any) {
    console.error('Telephony leads fetch error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to load leads' },
      { status: 500 }
    );
  }
}
