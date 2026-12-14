import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { isManagerOrAdminRole } from '@/lib/lead-engine/lead-rules';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isManagerOrAdminRole(session.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const jobs = await prisma.leadGenerationJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        id: true,
        category: true,
        zone: true,
        commercialCount: true,
        assignedToId: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      batches: jobs.map((j) => ({
        ...j,
        createdAt: j.createdAt.toISOString(),
      })),
    });
  } catch (err: any) {
    console.error('Telephony batches GET error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load batches' }, { status: 500 });
  }
}
