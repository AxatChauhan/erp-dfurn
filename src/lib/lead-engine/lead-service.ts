import { prisma } from '@/lib/prisma';
import type { SessionPayload } from '@/lib/auth';
import { canConvertToEnquiry, isManagerOrAdminRole } from './lead-rules';

export { canConvertToEnquiry, isManagerOrAdminRole };

export interface LeadQueryParams {
  category?: string | null;
  segment?: string | null;
  zone?: string | null;
  area?: string | null;
  tier?: string | null;
  corpItOnly?: boolean;
  bossPriorityOnly?: boolean;
  aiPendingOnly?: boolean;
  status?: string | null;
  sortBy?: string | null;
  search?: string | null;
  assignedTo?: string | null;
  assignedToId?: string | null;
  page?: number;
  limit?: number;
}

const KPI_CACHE_TTL_MS = 30 * 1000;
const kpiCacheMap = new Map<string, { data: any; ts: number }>();

export function invalidateLeadKpiCache() {
  kpiCacheMap.clear();
}

export function buildLeadWhereClause(params: LeadQueryParams, session: SessionPayload): Record<string, any> {
  const where: Record<string, any> = {};
  const andConditions: Record<string, any>[] = [];

  const assignedFilter = params.assignedTo || params.assignedToId;

  if (session.role === 'SALES' || session.role === 'USER') {
    where.assignedToId = session.employeeId || 'unassigned_blocked';
  } else if (assignedFilter) {
    if (assignedFilter === 'UNASSIGNED') {
      where.assignedToId = null;
    } else {
      where.assignedToId = assignedFilter;
    }
  }

  const areaOrZone = (params.zone && params.zone !== 'ALL' ? params.zone : params.area)?.trim();
  if (areaOrZone && areaOrZone !== 'ALL') {
    andConditions.push({
      OR: [
        { city: { contains: areaOrZone, mode: 'insensitive' } },
        { address: { contains: areaOrZone, mode: 'insensitive' } },
        { job: { is: { zone: { contains: areaOrZone, mode: 'insensitive' } } } },
      ],
    });
  }

  if (params.segment && params.segment !== 'ALL') {
    where.segment = params.segment;
  }

  if (params.category && params.category !== 'ALL') {
    where.category = params.category;
  }

  if (params.tier && params.tier !== 'ALL') {
    where.leadTier = params.tier;
  }

  if (params.status && params.status !== 'ALL') {
    where.status = params.status;
  }

  if (params.bossPriorityOnly) {
    andConditions.push({
      OR: [{ isStarredByBoss: true }, { bossPriority: 'HIGH' }],
    });
  }

  if (params.aiPendingOnly) {
    where.aiStatus = 'PENDING';
  }

  if (params.corpItOnly) {
    andConditions.push({
      category: { in: ['CORPORATE_OFFICE', 'IT_TECH'] },
    });
  }

  const search = params.search?.trim();
  if (search) {
    andConditions.push({
      OR: [
        { companyName: { contains: search, mode: 'insensitive' } },
        { contactPerson: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { address: { contains: search, mode: 'insensitive' } },
        { scaleSummary: { contains: search, mode: 'insensitive' } },
        { employeeCount: { contains: search, mode: 'insensitive' } },
        { businessOverview: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  return where;
}

async function getOrComputeLeadKpis(assignedScopeWhere: Record<string, any>, cacheKey: string, userRole: string) {
  const now = Date.now();
  const cached = kpiCacheMap.get(cacheKey);
  if (cached && now - cached.ts < KPI_CACHE_TTL_MS) {
    return cached.data;
  }

  const [totalLeads, highTierCount, corpItCount, bossPriorityCount, pendingAiAuditCount, aiOptimizedCount] =
    await Promise.all([
      prisma.leadEngineItem.count({ where: assignedScopeWhere }),
      prisma.leadEngineItem.count({
        where: { ...assignedScopeWhere, leadTier: { in: ['A+', 'A'] } },
      }),
      prisma.leadEngineItem.count({
        where: { ...assignedScopeWhere, category: { in: ['CORPORATE_OFFICE', 'IT_TECH'] } },
      }),
      prisma.leadEngineItem.count({
        where: { ...assignedScopeWhere, OR: [{ isStarredByBoss: true }, { bossPriority: 'HIGH' }] },
      }),
      prisma.leadEngineItem.count({
        where: { ...assignedScopeWhere, aiStatus: 'PENDING' },
      }),
      prisma.leadEngineItem.count({
        where: { ...assignedScopeWhere, aiStatus: 'OPTIMIZED' },
      }),
    ]);

  const data = {
    totalLeads,
    highTierCount,
    corpItCount,
    bossPriorityCount,
    pendingAiAuditCount,
    aiOptimizedCount,
    userRole,
  };

  kpiCacheMap.set(cacheKey, { data, ts: now });
  return data;
}

export async function generateNextLeadCode(tx?: any): Promise<string> {
  const db = tx || prisma;
  const year = new Date().getFullYear();
  const prefix = `DF-LEAD-${year}-`;

  const highest = await db.leadEngineItem.findFirst({
    where: { leadCode: { startsWith: prefix } },
    orderBy: { leadCode: 'desc' },
    select: { leadCode: true },
  });

  let maxSeq = 0;
  if (highest?.leadCode) {
    const match = highest.leadCode.match(/(\d+)$/);
    if (match) maxSeq = parseInt(match[1], 10) || 0;
  }

  let nextSeq = maxSeq + 1;
  while (true) {
    const candidate = `${prefix}${String(nextSeq).padStart(5, '0')}`;
    const exists = await db.leadEngineItem.findUnique({
      where: { leadCode: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
    nextSeq++;
  }
}

export async function fetchLeadsData(params: LeadQueryParams, session: SessionPayload) {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(10, Number(params.limit) || 50));
  const skip = (page - 1) * limit;

  const where = buildLeadWhereClause(params, session);
  const assignedScopeWhere =
    session.role === 'SALES' || session.role === 'USER'
      ? { assignedToId: session.employeeId || 'unassigned_blocked' }
      : {};
  const cacheKey =
    session.role === 'SALES' || session.role === 'USER'
      ? `emp:${session.employeeId || 'none'}`
      : 'global';

  const orderClauses: any[] =
    params.sortBy === 'newest'
      ? [{ createdAt: 'desc' }]
      : [
          { isStarredByBoss: 'desc' },
          { bossPriority: 'desc' },
          { qualityScore: 'desc' },
          { createdAt: 'desc' },
        ];

  const [leads, totalCount, kpis, statusCountsRaw, activeJob] = await Promise.all([
    prisma.leadEngineItem.findMany({
      where,
      skip,
      take: limit,
      orderBy: orderClauses,
      select: {
        id: true,
        leadCode: true,
        companyName: true,
        category: true,
        segment: true,
        scaleSummary: true,
        employeeCount: true,
        notableProjects: true,
        businessOverview: true,
        aiStatus: true,
        auditLog: true,
        bossPriority: true,
        bossNotes: true,
        isStarredByBoss: true,
        contactPerson: true,
        phone: true,
        whatsappPhone: true,
        email: true,
        website: true,
        mapsUrl: true,
        address: true,
        city: true,
        commercialFit: true,
        qualityScore: true,
        leadTier: true,
        status: true,
        doNotCall: true,
        icpVerdictReason: true,
        primaryDecisionMaker: true,
        rawIntelligence: true,
        commercialKeywords: true,
        socialLinks: true,
        enrichmentLog: true,
        nextFollowUpAt: true,
        createdAt: true,
        assignedTo: {
          select: { id: true, name: true, employeeCode: true, designation: true },
        },
        convertedEnquiry: {
          select: { id: true, enquiryNumber: true, stage: true },
        },
        _count: {
          select: { callSessions: true, outreachLogs: true, siteVisits: true },
        },
      },
    }),
    prisma.leadEngineItem.count({ where }),
    getOrComputeLeadKpis(assignedScopeWhere, cacheKey, session.role),
    prisma.leadEngineItem.groupBy({
      by: ['status'],
      _count: true,
      where: assignedScopeWhere,
    }),
    isManagerOrAdminRole(session.role)
      ? prisma.leadGenerationJob.findFirst({
          where: { status: { in: ['PENDING', 'PROCESSING'] } },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            category: true,
            zone: true,
            query: true,
            targetLimit: true,
            status: true,
            progress: true,
            statusMessage: true,
            commercialCount: true,
            totalDiscovered: true,
            discardedCount: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const statusTallies: Record<string, number> = {
    ALL: kpis.totalLeads,
    NEW: 0,
    CONTACTED: 0,
    INTERESTED: 0,
    FOLLOW_UP: 0,
    QUALIFIED: 0,
    CONVERTED: 0,
    DISQUALIFIED: 0,
  };

  statusCountsRaw.forEach((item) => {
    if (item.status) {
      statusTallies[item.status] = item._count;
    }
  });

  return {
    leads,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
    statusTallies,
    kpis,
    activeJob,
  };
}
