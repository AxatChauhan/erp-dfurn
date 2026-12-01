import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { abortActiveRun } from '@/lib/lead-engine/mutex';

export async function POST(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN' && session.role !== 'MANAGER')) {
    return NextResponse.json({ error: 'Forbidden: Admin access required to abort runs.' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const id = body.jobId || body.id;

  if (!id) {
    return NextResponse.json({ error: 'Missing jobId' }, { status: 400 });
  }

  const aborted = abortActiveRun(id);

  // Update DB directly in case it was stuck
  await prisma.leadGenerationJob.update({
    where: { id },
    data: {
      status: 'ABORTED',
      progress: 100,
      statusMessage: 'Discovery stopped manually by administrator.',
      completedAt: new Date(),
    },
  }).catch(() => {});

  return NextResponse.json({ success: true, aborted });
}
