import { prisma } from '@/lib/prisma';
import type { SessionPayload } from '@/lib/auth';
import { LEAD_CATEGORIES } from './config';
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
  viewMode?: 'list' | 'batch' | string | null;
  batchId?: string | null;
  batchPage?: number;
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

const LEAD_ITEM_SELECT = {
  id: true,
  leadCode: true,
  jobId: true,
  companyName: true,
  category: true,
  segment: true,
  scaleSummary: true,
  officeSqFt: true,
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
  doNotCallReason: true,
  doNotCallAt: true,
  erasedAt: true,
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
} as const;

function buildEmptyStatusTallies(totalCount: number): Record<string, number> {
  return {
    ALL: totalCount,
    NEW: 0,
    CONTACTED: 0,
    INTERESTED: 0,
    FOLLOW_UP: 0,
    QUALIFIED: 0,
    CONVERTED: 0,
    DISQUALIFIED: 0,
  };
}

export async function fetchLeadsData(params: LeadQueryParams, session: SessionPayload) {
  const isSalesRestricted = session.role === 'SALES' || session.role === 'USER';
  const effectiveViewMode = !isSalesRestricted && params.viewMode === 'batch' ? 'batch' : 'list';

  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(10, Number(params.limit) || 50));
  const skip = (page - 1) * limit;

  const where = buildLeadWhereClause(params, session);
  const assignedScopeWhere = isSalesRestricted
    ? { assignedToId: session.employeeId || 'unassigned_blocked' }
    : {};
  const cacheKey = isSalesRestricted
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

  if (effectiveViewMode === 'batch') {
    return fetchBatchLeadsData(params, session, orderClauses, assignedScopeWhere, cacheKey);
  }

  const [leads, totalCount, kpis, statusCountsRaw, activeJob] = await Promise.all([
    prisma.leadEngineItem.findMany({
      where,
      skip,
      take: limit,
      orderBy: orderClauses,
      select: LEAD_ITEM_SELECT,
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
            batchName: true,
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

  const statusTallies = buildEmptyStatusTallies(kpis.totalLeads);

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
    batchView: null,
  };
}

async function fetchBatchLeadsData(
  params: LeadQueryParams,
  session: SessionPayload,
  orderClauses: any[],
  assignedScopeWhere: Record<string, any>,
  cacheKey: string
) {
  const searchTerm = params.search?.trim().toLowerCase() || '';
  const baseWhereNoSearch = buildLeadWhereClause({ ...params, search: null }, session);
  const whereWithSearch = buildLeadWhereClause(params, session);

  const [jobs, baseCountsRaw, searchCountsRaw, kpis, statusCountsRaw, activeJob] = await Promise.all([
    prisma.leadGenerationJob.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        batchName: true,
        category: true,
        zone: true,
        query: true,
        targetLimit: true,
        status: true,
        progress: true,
        statusMessage: true,
        totalDiscovered: true,
        commercialCount: true,
        discardedCount: true,
        assignedToId: true,
        assignedTo: {
          select: { id: true, name: true, employeeCode: true },
        },
        createdAt: true,
        completedAt: true,
        _count: {
          select: { leads: true },
        },
      },
    }),
    prisma.leadEngineItem.groupBy({
      by: ['jobId'],
      _count: true,
      where: baseWhereNoSearch,
    }),
    searchTerm
      ? prisma.leadEngineItem.groupBy({
          by: ['jobId'],
          _count: true,
          where: whereWithSearch,
        })
      : Promise.resolve(null),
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
            batchName: true,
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

  const baseCountMap = new Map<string, number>();
  for (const row of baseCountsRaw) {
    baseCountMap.set(row.jobId ?? 'UNBATCHED', row._count);
  }

  const searchCountMap = new Map<string, number>();
  if (searchCountsRaw) {
    for (const row of searchCountsRaw) {
      searchCountMap.set(row.jobId ?? 'UNBATCHED', row._count);
    }
  }

  const hasNonSearchFilter = Boolean(
    (params.category && params.category !== 'ALL') ||
      (params.segment && params.segment !== 'ALL') ||
      (params.zone && params.zone !== 'ALL') ||
      (params.area && params.area !== 'ALL') ||
      (params.tier && params.tier !== 'ALL') ||
      (params.status && params.status !== 'ALL') ||
      params.corpItOnly ||
      params.bossPriorityOnly ||
      params.aiPendingOnly ||
      params.assignedTo ||
      params.assignedToId
  );

  type BatchEntry = {
    id: string;
    batchName: string | null;
    displayName: string;
    category: string;
    zone: string;
    query: string;
    targetLimit: number;
    status: string;
    progress: number;
    totalDiscovered: number;
    commercialCount: number;
    leadCount: number;
    assignedToId: string | null;
    assignedTo: { id: string; name: string; employeeCode: string } | null;
    createdAt: Date;
    completedAt: Date | null;
    isVirtual: boolean;
    matchedByBatchMeta: boolean;
  };

  const batches: BatchEntry[] = [];

  for (const job of jobs) {
    const fallbackDate = new Date(job.createdAt).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    });
    const catLabel =
      LEAD_CATEGORIES[job.category]?.label.replace(/\(.*?\)/g, '').trim() || job.category;
    const displayName = job.batchName?.trim() || `${job.zone} · ${catLabel} · ${fallbackDate}`;
    const metaText = `${displayName} ${job.zone} ${catLabel} ${job.category} ${job.query}`.toLowerCase();
    const matchedByBatchMeta = searchTerm ? metaText.includes(searchTerm) : false;

    const baseCount = baseCountMap.get(job.id) || 0;
    const searchCount = searchTerm ? searchCountMap.get(job.id) || 0 : baseCount;
    const effectiveCount = matchedByBatchMeta ? baseCount : searchCount;
    const isLive = job.status === 'PENDING' || job.status === 'PROCESSING';

    if (searchTerm) {
      if (!matchedByBatchMeta && effectiveCount === 0) continue;
      if (matchedByBatchMeta && hasNonSearchFilter && effectiveCount === 0) continue;
    } else if (hasNonSearchFilter) {
      if (effectiveCount === 0) continue;
    } else if (effectiveCount === 0 && !isLive && job._count.leads === 0) {
      continue;
    }

    batches.push({
      id: job.id,
      batchName: job.batchName,
      displayName,
      category: job.category,
      zone: job.zone,
      query: job.query,
      targetLimit: job.targetLimit,
      status: job.status,
      progress: job.progress,
      totalDiscovered: job.totalDiscovered,
      commercialCount: job.commercialCount,
      leadCount: effectiveCount,
      assignedToId: job.assignedToId,
      assignedTo: job.assignedTo,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
      isVirtual: false,
      matchedByBatchMeta,
    });
  }

  const unbatchedBaseCount = baseCountMap.get('UNBATCHED') || 0;
  const unbatchedSearchCount = searchTerm ? searchCountMap.get('UNBATCHED') || 0 : unbatchedBaseCount;
  const unbatchedMetaMatch = searchTerm ? 'manual unbatched leads'.includes(searchTerm) : false;
  const unbatchedEffectiveCount = unbatchedMetaMatch ? unbatchedBaseCount : unbatchedSearchCount;

  if (unbatchedEffectiveCount > 0) {
    batches.push({
      id: 'UNBATCHED',
      batchName: 'Manual / Unbatched Leads',
      displayName: 'Manual / Unbatched Leads',
      category: 'MANUAL',
      zone: 'All Zones',
      query: 'Manually added or unbatched leads',
      targetLimit: unbatchedEffectiveCount,
      status: 'COMPLETED',
      progress: 100,
      totalDiscovered: unbatchedEffectiveCount,
      commercialCount: unbatchedEffectiveCount,
      leadCount: unbatchedEffectiveCount,
      assignedToId: null,
      assignedTo: null,
      createdAt: new Date(),
      completedAt: null,
      isVirtual: true,
      matchedByBatchMeta: unbatchedMetaMatch,
    });
  }

  const totalBatches = batches.length;
  let currentIndex = 0;
  if (params.batchId) {
    const foundIdx = batches.findIndex((b) => b.id === params.batchId);
    if (foundIdx >= 0) currentIndex = foundIdx;
  } else {
    const requestedPage = Math.max(1, Number(params.batchPage || params.page) || 1);
    currentIndex = Math.min(Math.max(0, totalBatches - 1), requestedPage - 1);
  }

  const currentBatch = totalBatches > 0 ? batches[currentIndex] : null;
  let leads: any[] = [];
  const batchStatusTallies = buildEmptyStatusTallies(0);

  if (currentBatch) {
    const batchLeadFilter = currentBatch.matchedByBatchMeta ? baseWhereNoSearch : whereWithSearch;
    const batchLeadWhere = {
      ...batchLeadFilter,
      jobId: currentBatch.id === 'UNBATCHED' ? null : currentBatch.id,
    };

    const [batchLeads, batchStatusRaw] = await Promise.all([
      prisma.leadEngineItem.findMany({
        where: batchLeadWhere,
        take: 500,
        orderBy: orderClauses,
        select: LEAD_ITEM_SELECT,
      }),
      prisma.leadEngineItem.groupBy({
        by: ['status'],
        _count: true,
        where: {
          ...assignedScopeWhere,
          jobId: currentBatch.id === 'UNBATCHED' ? null : currentBatch.id,
        },
      }),
    ]);

    leads = batchLeads;
    let batchTotal = 0;
    for (const row of batchStatusRaw) {
      if (row.status) {
        batchStatusTallies[row.status] = row._count;
        batchTotal += row._count;
      }
    }
    batchStatusTallies.ALL = batchTotal;
  }

  const statusTallies = buildEmptyStatusTallies(kpis.totalLeads);
  statusCountsRaw.forEach((item) => {
    if (item.status) {
      statusTallies[item.status] = item._count;
    }
  });

  return {
    leads,
    pagination: {
      page: totalBatches > 0 ? currentIndex + 1 : 1,
      limit: leads.length || 50,
      totalCount: leads.length,
      totalPages: Math.max(1, totalBatches),
    },
    statusTallies,
    kpis,
    activeJob,
    batchView: {
      currentBatch,
      batches: batches.map(({ matchedByBatchMeta: _m, ...rest }) => rest),
      totalBatches,
      batchIndex: totalBatches > 0 ? currentIndex + 1 : 1,
      batchStatusTallies,
    },
  };
}
