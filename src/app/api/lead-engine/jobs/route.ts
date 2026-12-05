import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { isJobLocked, registerActiveRun } from '@/lib/lead-engine/mutex';
import { executeScoutMission } from '@/lib/lead-engine/scout-runner';
import { LEAD_CATEGORIES } from '@/lib/lead-engine/config';
import { isLeadAnalystRole, isManagerOrAdminRole } from '@/lib/lead-engine/lead-rules';
import { assertSafeWebhookUrl } from '@/lib/telephony/webhook-security';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isManagerOrAdminRole(session.role) && !isLeadAnalystRole(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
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
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!isManagerOrAdminRole(session.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Only Super Admin or Manager can launch lead discovery jobs.' },
      { status: 403 }
    );
  }

  const workerUrl = process.env.LEAD_DISCOVERY_WORKER_URL?.trim();
  if (Boolean(process.env.VERCEL) && !workerUrl) {
    return NextResponse.json(
      {
        error:
          'Automated Playwright discovery is unavailable on Vercel serverless without LEAD_DISCOVERY_WORKER_URL configured.',
      },
      { status: 503 }
    );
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

  // Validate worker URL before creating DB record if configured
  let validatedWorkerUrl: URL | null = null;
  if (workerUrl) {
    try {
      validatedWorkerUrl = assertSafeWebhookUrl(workerUrl);
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || 'Invalid discovery worker URL configuration.' },
        { status: 500 }
      );
    }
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

  if (validatedWorkerUrl) {
    try {
      const workerResp = await fetch(validatedWorkerUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: job.id,
          area: zone,
          category,
          query,
          targetLimit,
          assignedToId,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!workerResp.ok) {
        throw new Error(`Discovery worker responded with status ${workerResp.status}`);
      }
    } catch (err: any) {
      await prisma.leadGenerationJob.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          errorMessage: err?.message || 'Failed to dispatch discovery worker',
          statusMessage: 'Failed to reach discovery worker.',
        },
      });
      return NextResponse.json(
        { error: err?.message || 'Failed to reach discovery worker.' },
        { status: 502 }
      );
    }
  } else {
    // 3. Register Abort Controller and Execute locally in Background
    const abortController = new AbortController();
    registerActiveRun(job.id, query, abortController);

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
  }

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
