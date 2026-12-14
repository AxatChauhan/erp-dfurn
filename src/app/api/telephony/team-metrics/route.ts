import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';

function getIstDayStart(): Date {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(Date.now() + istOffsetMs);
  const startMs = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate(), 0, 0, 0) - istOffsetMs;
  return new Date(startMs);
}

export async function GET(req: Request) {
  try {
    const { errorResponse } = await requireAnyPermissionApi(req, [
      'leads.teamActivity',
      'leads.todayActivity',
    ]);
    if (errorResponse) return errorResponse;

    const todayStart = getIstDayStart();
    const [totalsAgg, connectedCalls, transcriptsCount] = await Promise.all([
      prisma.telephonyCallSession.aggregate({
        where: { createdAt: { gte: todayStart } },
        _count: { _all: true },
        _sum: { durationSeconds: true },
      }),
      prisma.telephonyCallSession.count({
        where: { createdAt: { gte: todayStart }, durationSeconds: { gt: 0 } },
      }),
      prisma.telephonyCallSession.count({
        where: {
          createdAt: { gte: todayStart },
          transcription: { not: null },
          NOT: { transcription: { contains: 'pending retry', mode: 'insensitive' } },
        },
      }),
    ]);

    const totalCalls = totalsAgg._count._all || 0;
    const totalTalkSeconds = totalsAgg._sum.durationSeconds || 0;

    return NextResponse.json({
      success: true,
      totalCalls,
      connectedCalls,
      totalTalkSeconds,
      transcriptsCount,
    });
  } catch (err: any) {
    console.error('Telephony team-metrics GET error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load team metrics' }, { status: 500 });
  }
}
