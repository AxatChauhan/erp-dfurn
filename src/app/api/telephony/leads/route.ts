import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { getIstDayWindow } from '@/lib/dates';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const url = new URL(req.url);
    const search = url.searchParams.get('search')?.trim() || '';
    const limit = Math.min(500, Math.max(1, parseInt(url.searchParams.get('limit') || '30', 10) || 30));
    const cursor = url.searchParams.get('cursor')?.trim() || '';
    const includeTranscription = url.searchParams.get('includeTranscription') === '1';
    const filter = (url.searchParams.get('filter') || 'ALL').toUpperCase();
    const adminFilterEmployeeId = url.searchParams.get('assignedTo')?.trim() || '';
    const categoryFilter = url.searchParams.get('category')?.trim() || '';

    const where: any = {};
    const andConditions: any[] = [];

    const assignedScopeWhere: any = {};
    // Rep isolation for sales/user role
    if (session.role === 'SALES' || session.role === 'USER') {
      where.assignedToId = session.employeeId || 'unassigned_blocked';
      assignedScopeWhere.assignedToId = session.employeeId || 'unassigned_blocked';
    } else if (adminFilterEmployeeId && adminFilterEmployeeId !== 'ALL') {
      const targetAssigned = adminFilterEmployeeId === 'UNASSIGNED' ? null : adminFilterEmployeeId;
      where.assignedToId = targetAssigned;
      assignedScopeWhere.assignedToId = targetAssigned;
    }

    if (categoryFilter && categoryFilter !== 'ALL') {
      where.category = categoryFilter;
    }

    if (search) {
      andConditions.push({
        OR: [
          { leadCode: { contains: search, mode: 'insensitive' } },
          { companyName: { contains: search, mode: 'insensitive' } },
          { contactPerson: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
          { city: { contains: search, mode: 'insensitive' } },
          { address: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    const { startUtc: todayStart, endUtc: todayEnd } = getIstDayWindow();

    if (filter === 'TODAY') {
      andConditions.push({
        OR: [
          { nextFollowUpAt: { gte: todayStart, lt: todayEnd } },
          { siteVisits: { some: { scheduledAt: { gte: todayStart, lt: todayEnd } } } },
        ],
      });
    } else if (filter === 'UNCALLED') {
      where.status = 'NEW';
      where.doNotCall = false;
      where.phone = { not: null };
      where.callSessions = { none: {} };
    } else if (filter === 'PRIORITY') {
      andConditions.push({
        OR: [
          { isStarredByBoss: true },
          { bossPriority: 'HIGH' },
        ],
      });
    } else if (filter === 'TIER_HIGH') {
      where.leadTier = { in: ['A+', 'A', 'TIER_1_ENTERPRISE', 'TIER_1', 'PRIORITY', 'ENTERPRISE'] };
    } else if (filter === 'FOLLOW_UP') {
      where.status = { in: ['CONTACTED', 'FOLLOW_UP'] };
    } else if (filter === 'INTERESTED') {
      where.status = 'INTERESTED';
    } else if (filter === 'QUALIFIED') {
      where.status = 'QUALIFIED';
    } else if (filter === 'CONVERTED') {
      andConditions.push({
        OR: [
          { status: 'CONVERTED' },
          { convertedEnquiryId: { not: null } },
        ],
      });
    } else if (filter === 'UNASSIGNED') {
      where.assignedToId = null;
    } else if (filter === 'VISIT_PENDING') {
      where.siteVisits = { some: { status: { in: ['SCHEDULED', 'IN_PROGRESS'] } } };
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const kpisPromise = !cursor
      ? Promise.all([
          prisma.leadEngineItem.count({ where: assignedScopeWhere }),
          prisma.leadEngineItem.count({
            where: {
              ...assignedScopeWhere,
              leadTier: { in: ['A+', 'A', 'TIER_1_ENTERPRISE', 'TIER_1', 'PRIORITY', 'ENTERPRISE'] },
            },
          }),
          prisma.leadEngineItem.count({
            where: {
              ...assignedScopeWhere,
              status: { notIn: ['CONVERTED', 'DISQUALIFIED'] },
              OR: [
                { nextFollowUpAt: { gte: todayStart, lt: todayEnd } },
                { siteVisits: { some: { scheduledAt: { gte: todayStart, lt: todayEnd } } } },
              ],
            },
          }),
          prisma.leadEngineItem.count({
            where: {
              ...assignedScopeWhere,
              OR: [{ isStarredByBoss: true }, { bossPriority: 'HIGH' }],
            },
          }),
        ])
      : Promise.resolve(null);

    const [items, kpiCounts] = await Promise.all([
      prisma.leadEngineItem.findMany({
        where,
        orderBy: [
          { isStarredByBoss: 'desc' },
          { bossPriority: 'desc' },
          { qualityScore: 'desc' },
          { createdAt: 'desc' },
          { id: 'asc' },
        ],
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        take: limit + 1,
        select: {
          id: true,
          leadCode: true,
          companyName: true,
          contactPerson: true,
          phone: true,
          whatsappPhone: true,
          email: true,
          website: true,
          mapsUrl: true,
          address: true,
          category: true,
          segment: true,
          leadTier: true,
          qualityScore: true,
          aiStatus: true,
          city: true,
          scaleSummary: true,
          officeSqFt: true,
          status: true,
          bossPriority: true,
          isStarredByBoss: true,
          bossNotes: true,
          doNotCall: true,
          doNotCallReason: true,
          erasedAt: true,
          jobId: true,
          assignedToId: true,
          assignedTo: { select: { name: true } },
          convertedEnquiryId: true,
          convertedEnquiry: { select: { enquiryNumber: true } },
          enrichmentLog: true,
          rawIntelligence: true,
          auditLog: true,
          nextFollowUpAt: true,
          _count: {
            select: {
              siteVisits: true,
              callSessions: true,
              attachments: true,
              outreachLogs: true,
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
              transcription: includeTranscription,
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
      }),
      kpisPromise,
    ]);

    const hasMore = items.length > limit;
    const pageItems = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore ? pageItems[pageItems.length - 1]?.id ?? null : null;

    const leads = pageItems.map((item) => {
      let archetype = item.category || 'Commercial Enterprise';
      const intel =
        item.rawIntelligence && typeof item.rawIntelligence === 'object'
          ? (item.rawIntelligence as Record<string, any>)
          : null;
      if (intel) {
        if (intel.archetype) archetype = String(intel.archetype);
        else if (intel.primaryDomain) archetype = String(intel.primaryDomain);
      }

      const rawContactChannels = Array.isArray(intel?.contactChannels)
        ? intel.contactChannels.map((c: unknown) => String(c)).filter(Boolean)
        : [];
      const auditEntries = Array.isArray(item.auditLog) ? item.auditLog.slice(0, 15) : [];

      const lastCall = item.callSessions[0] || null;
      const latestVisit = item.siteVisits[0] || null;
      const lastOutreach = item.outreachLogs[0] || null;

      return {
        id: item.id,
        leadCode: item.leadCode,
        companyName: item.companyName,
        contactPerson: item.contactPerson || 'Decision Maker',
        phone: item.phone || '',
        whatsappPhone: item.whatsappPhone || null,
        email: item.email || null,
        website: item.website || null,
        mapsUrl: item.mapsUrl || null,
        address: item.address,
        category: archetype,
        segment: item.segment || null,
        leadTier: item.leadTier || 'B',
        qualityScore: item.qualityScore ?? 0,
        aiStatus: item.aiStatus || 'PENDING',
        city: item.city || 'Ahmedabad',
        scaleSummary: item.scaleSummary || null,
        officeSqFt: item.officeSqFt ?? null,
        status: item.status,
        bossPriority: item.bossPriority || 'NORMAL',
        isStarredByBoss: item.isStarredByBoss || false,
        bossNotes: item.bossNotes || null,
        doNotCall: Boolean(item.doNotCall),
        doNotCallReason: item.doNotCallReason || null,
        erasedAt: item.erasedAt?.toISOString() ?? null,
        jobId: item.jobId || null,
        assignedToId: item.assignedToId || null,
        assignedToName: item.assignedTo?.name || null,
        convertedEnquiryId: item.convertedEnquiryId || null,
        convertedEnquiryNumber: item.convertedEnquiry?.enquiryNumber || null,
        enrichmentLog: item.enrichmentLog || null,
        contactedAt: intel?.leadStageDates?.contactedAt || null,
        rawContactChannels,
        auditLog: auditEntries,
        nextFollowUpAt: item.nextFollowUpAt || null,
        counts: {
          visits: item._count.siteVisits,
          calls: item._count.callSessions,
          photos: item._count.attachments,
          outreach: item._count.outreachLogs,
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

    const kpis = kpiCounts
      ? {
          totalLeads: kpiCounts[0],
          tierHighCount: kpiCounts[1],
          dueTodayCount: kpiCounts[2],
          priorityCount: kpiCounts[3],
        }
      : undefined;

    return NextResponse.json(
      {
        success: true,
        count: leads.length,
        hasMore,
        nextCursor,
        ...(kpis ? { kpis } : {}),
        leads,
        syncedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } }
    );
  } catch (err: any) {
    console.error('Telephony leads fetch error:', err);
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to load leads' },
      { status: 500 }
    );
  }
}
