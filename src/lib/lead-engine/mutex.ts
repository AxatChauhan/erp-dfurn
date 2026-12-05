/**
 * D'furn Lead Engine - Mutex Lock & Abort Controller Registry
 * Strictly zero em dashes.
 */

import { prisma } from '@/lib/prisma';

// Memory registry of active run abort controllers
const activeRuns = new Map<string, { abortController: AbortController; query: string }>();

export function registerActiveRun(jobId: string, query: string, abortController: AbortController) {
  activeRuns.set(jobId, { abortController, query });
}

export function unregisterActiveRun(jobId: string) {
  activeRuns.delete(jobId);
}

export function getActiveRun(jobId: string) {
  return activeRuns.get(jobId);
}

export function abortActiveRun(jobId: string): boolean {
  const run = activeRuns.get(jobId);
  if (run) {
    run.abortController.abort();
    activeRuns.delete(jobId);
    return true;
  }
  return false;
}

export function hasActiveRun(): boolean {
  return activeRuns.size > 0;
}

/**
 * Checks database for any job currently marked PROCESSING.
 * If one exists, returns true to block concurrent execution.
 */
const STALE_JOB_THRESHOLD_MS = 15 * 60 * 1000;

export function isJobStale(updatedAt: Date, nowMs: number = Date.now()): boolean {
  return nowMs - updatedAt.getTime() > STALE_JOB_THRESHOLD_MS;
}

export async function isJobLocked(): Promise<{ locked: boolean; activeJobId?: string; activeQuery?: string }> {
  const activeJob = await prisma.leadGenerationJob.findFirst({
    where: { status: { in: ['PENDING', 'PROCESSING'] } },
    orderBy: { createdAt: 'desc' },
  });

  if (activeJob) {
    if (isJobStale(activeJob.updatedAt)) {
      await cleanupZombieJobs();
      return { locked: false };
    }
    return { locked: true, activeJobId: activeJob.id, activeQuery: activeJob.query };
  }
  return { locked: false };
}

/**
 * Startup Hygiene Routine:
 * Resets any jobs left in PENDING or PROCESSING status (e.g. if the server restarted during execution)
 */
export async function cleanupZombieJobs(): Promise<number> {
  const result = await prisma.leadGenerationJob.updateMany({
    where: { status: { in: ['PENDING', 'PROCESSING'] } },
    data: {
      status: 'INTERRUPTED',
      statusMessage: 'Process interrupted due to server reboot or stale timeout.',
      completedAt: new Date(),
    },
  });
  return result.count;
}
