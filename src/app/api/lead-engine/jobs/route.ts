import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { isJobLocked, registerActiveRun } from '@/lib/lead-engine/mutex';
import { executeScoutMission } from '@/lib/lead-engine/scout-runner';
import { LEAD_CATEGORIES } from '@/lib/lead-engine/config';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN' && session.role !== 'LEAD_ANALYST' && session.role !== 'MANAGER')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const jobs = await prisma.leadGenerationJob.findMany({
    take: 20,
    orderBy: { createdAt: 'desc' },
    include: {
      assignedTo: {
        select: { id: true, name: true, employeeCode: true },
      },
    },
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN' && session.role !== 'MANAGER' && session.role !== 'LEAD_ANALYST')) {
    return NextResponse.json({ error: 'Forbidden: Admin access required to launch lead generation.' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const category = body.category || 'CORPORATE_OFFICE';
  const zone = body.zone || 'Bodakdev';
  const targetLimit = Math.min(300, Math.max(1, parseInt(body.targetLimit, 10) || 25));
  const assignedToId = body.assignedToId || null;

  // Derive default search query if custom not provided
  const catConfig = LEAD_CATEGORIES[category] || LEAD_CATEGORIES.CORPORATE_OFFICE;
  const searchKeyword = catConfig.searchKeyword || catConfig.label.replace(/\(.*?\)/g, '').trim();
  const rawQuery = body.query?.trim() || body.customQuery?.trim();
  const query = rawQuery
    ? rawQuery.replace(/\((?:priority|b2b)\)/gi, '').trim()
    : `${searchKeyword} ${zone} Ahmedabad`;

  // 1. Check Mutex Lock
  const lock = await isJobLocked();
  if (lock.locked) {
    return NextResponse.json(
      {
        error: `A discovery run is already in progress for "${lock.activeQuery}". Please wait or stop the current run before starting a new one.`,
        activeJobId: lock.activeJobId,
      },
      { status: 409 }
    );
  }

  // 2. Create Job in Database
  const job = await prisma.leadGenerationJob.create({
    data: {
      category,
      zone,
      query,
      targetLimit,
      assignedToId,
      status: 'PENDING',
      progress: 0,
      statusMessage: `Job queued for "${query}"...`,
      triggeredById: session.userId,
    },
  });

  // 3. Register Abort Controller and Execute in Background
  const abortController = new AbortController();
  registerActiveRun(job.id, query, abortController);

  // Background execution with Scout-1 bounded pipeline
  executeScoutMission({
    jobId: job.id,
    area: zone,
    category,
    query,
    targetLimit,
    assignedToId,
    signal: abortController.signal,
  }).catch((err) => {
    console.error(`[LEAD_ENGINE_SCOUT_FATAL] Job ${job.id} failed:`, err);
  });

  return NextResponse.json({
    success: true,
    jobId: job.id,
    job,
    status: 'PENDING',
    query,
    targetLimit,
    assignedToId,
  });
}
