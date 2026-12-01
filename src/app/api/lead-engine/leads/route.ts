import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const segment = searchParams.get('segment');
  const area = searchParams.get('area');
  const tier = searchParams.get('tier');
  const corpItOnly = searchParams.get('corpItOnly') === 'true';
  const bossPriorityOnly = searchParams.get('bossPriorityOnly') === 'true';
  const aiPendingOnly = searchParams.get('aiPendingOnly') === 'true';
  const statusParam = searchParams.get('status');
  const sortBy = searchParams.get('sortBy') || 'priority';
  const search = searchParams.get('search')?.trim();
  const assignedTo = searchParams.get('assignedTo');
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const limit = Math.min(100, Math.max(10, parseInt(searchParams.get('limit') || '50', 10)));
  const skip = (page - 1) * limit;

  // Enforce Role-Based Visibility
  const where: any = {};

  if (session.role === 'SALES' || session.role === 'USER') {
    // Sales reps only see leads explicitly assigned to them
    where.assignedToId = session.employeeId || 'unassigned_blocked';
  } else if (assignedTo) {
    // Admin / Analyst filtering by specific sales rep
    if (assignedTo === 'UNASSIGNED') {
      where.assignedToId = null;
    } else {
      where.assignedToId = assignedTo;
    }
  }

  if (area && area !== 'ALL') {
    where.city = { contains: area, mode: 'insensitive' };
  }

  if (segment && segment !== 'ALL') {
    where.segment = segment;
  }

  if (category && category !== 'ALL') {
    where.category = category;
  }

  if (tier && tier !== 'ALL') {
    where.leadTier = tier;
  }

  if (statusParam && statusParam !== 'ALL') {
    where.status = statusParam;
  }

  if (bossPriorityOnly) {
    where.OR = [
      { isStarredByBoss: true },
      { bossPriority: 'HIGH' },
    ];
  }

  if (aiPendingOnly) {
    where.aiStatus = 'PENDING';
  }

  if (corpItOnly) {
    if (where.category) {
      where.AND = [
        ...(where.AND || []),
        { category: where.category },
        { category: { in: ['CORPORATE_OFFICE', 'IT_TECH'] } },
      ];
      delete where.category;
    } else {
      where.category = { in: ['CORPORATE_OFFICE', 'IT_TECH'] };
    }
  }

  if (search) {
    where.OR = [
      { companyName: { contains: search, mode: 'insensitive' } },
      { contactPerson: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { address: { contains: search, mode: 'insensitive' } },
      { scaleSummary: { contains: search, mode: 'insensitive' } },
      { employeeCount: { contains: search, mode: 'insensitive' } },
      { businessOverview: { contains: search, mode: 'insensitive' } },
    ];
  }

  const assignedScopeWhere =
    session.role === 'SALES' || session.role === 'USER'
      ? { assignedToId: session.employeeId || 'unassigned_blocked' }
      : {};

  const orderClauses: any[] =
    sortBy === 'newest'
      ? [{ createdAt: 'desc' }]
      : [
          { isStarredByBoss: 'desc' },
          { bossPriority: 'desc' },
          { qualityScore: 'desc' },
          { createdAt: 'desc' },
        ];

  const [leads, totalCount, kpiStats, tierACount, corpItCount, bossPriorityCount, pendingAiAuditCount, aiOptimizedCount] = await Promise.all([
    prisma.leadEngineItem.findMany({
      where,
      skip,
      take: limit,
      orderBy: orderClauses,
      include: {
        assignedTo: {
          select: { id: true, name: true, employeeCode: true, designation: true },
        },
        convertedEnquiry: {
          select: { id: true, enquiryNumber: true, stage: true },
        },
        callSessions: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            sessionCode: true,
            phoneNumber: true,
            status: true,
            dispatchedAt: true,
            connectedAt: true,
            endedAt: true,
            durationSeconds: true,
            durationFormatted: true,
            outcome: true,
            quickNotes: true,
            recordingUrl: true,
            recordingDuration: true,
            transcription: true,
            aiSummary: true,
            detectedOutcome: true,
            aiDispositionReady: true,
            createdAt: true,
            rep: {
              select: { id: true, name: true, employeeCode: true },
            },
          },
        },
        siteVisits: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            visitCode: true,
            status: true,
            scheduledAt: true,
            checkedInAt: true,
            checkedOutAt: true,
            checkInAddress: true,
            isGeofenceVerified: true,
            propertyType: true,
            siteReadiness: true,
            metContactName: true,
            metContactRole: true,
            metContactPhone: true,
            visitNotes: true,
            nextAction: true,
            rep: {
              select: { id: true, name: true, employeeCode: true },
            },
            photos: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                url: true,
                category: true,
                originalName: true,
                caption: true,
                uploadedByName: true,
                createdAt: true,
              },
            },
          },
        },
      },
    }),
    prisma.leadEngineItem.count({ where }),
    prisma.leadEngineItem.aggregate({
      _count: { id: true },
      where: assignedScopeWhere,
    }),
    prisma.leadEngineItem.count({
      where: {
        ...assignedScopeWhere,
        leadTier: { in: ['A+', 'A'] },
      },
    }),
    prisma.leadEngineItem.count({
      where: {
        ...assignedScopeWhere,
        category: { in: ['CORPORATE_OFFICE', 'IT_TECH'] },
      },
    }),
    prisma.leadEngineItem.count({
      where: {
        ...assignedScopeWhere,
        OR: [{ isStarredByBoss: true }, { bossPriority: 'HIGH' }],
      },
    }),
    prisma.leadEngineItem.count({
      where: {
        ...assignedScopeWhere,
        aiStatus: 'PENDING',
      },
    }),
    prisma.leadEngineItem.count({
      where: {
        ...assignedScopeWhere,
        aiStatus: 'OPTIMIZED',
      },
    }),
  ]);

  const statusCountsRaw = await prisma.leadEngineItem.groupBy({
    by: ['status'],
    _count: true,
    where: assignedScopeWhere,
  });

  const statusTallies: Record<string, number> = {
    ALL: kpiStats._count.id,
    NEW: 0,
    CONTACTED: 0,
    INTERESTED: 0,
    FOLLOW_UP: 0,
    QUALIFIED: 0,
    CONVERTED: 0,
    DISQUALIFIED: 0,
  };

  statusCountsRaw.forEach(item => {
    if (item.status) {
      statusTallies[item.status] = item._count;
    }
  });

  return NextResponse.json({
    leads,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
    },
    statusTallies,
    kpis: {
      totalLeads: kpiStats._count.id,
      highTierCount: tierACount,
      corpItCount,
      bossPriorityCount,
      pendingAiAuditCount,
      aiOptimizedCount,
      userRole: session.role,
    },
  });
}

export async function PATCH(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { id, ids, isStarredByBoss, bossPriority, bossNotes, segment, assignedToId } = body;

  const updateData: any = {
    ...(typeof isStarredByBoss === 'boolean' ? { isStarredByBoss } : {}),
    ...(bossPriority ? { bossPriority } : {}),
    ...(typeof bossNotes === 'string' ? { bossNotes } : {}),
    ...(segment ? { segment } : {}),
    ...(assignedToId !== undefined ? { assignedToId } : {}),
  };

  // Support bulk updates if ids array is provided
  if (Array.isArray(ids) && ids.length > 0) {
    const bulkResult = await prisma.leadEngineItem.updateMany({
      where: { id: { in: ids } },
      data: updateData,
    });
    return NextResponse.json({ success: true, count: bulkResult.count });
  }

  if (!id) {
    return NextResponse.json({ error: 'Lead ID or IDs array is required' }, { status: 400 });
  }

  const updated = await prisma.leadEngineItem.update({
    where: { id },
    data: updateData,
  });

  return NextResponse.json({ success: true, lead: updated });
}
