import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!session.employeeId) {
      return NextResponse.json({ ok: true, skipped: true, reason: 'NO_EMPLOYEE' });
    }

    const emp = await prisma.employee.findUnique({
      where: { id: session.employeeId },
      select: { id: true, name: true, isOnDuty: true },
    });

    if (!emp || !emp.isOnDuty) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: 'OFF_DUTY',
      });
    }

    const body = await req.json().catch(() => ({}));
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: 'Valid lat and lng required' }, { status: 400 });
    }

    const accuracyMeters = Number.isFinite(Number(body.accuracyMeters))
      ? Number(body.accuracyMeters)
      : null;
    const speedMps = Number.isFinite(Number(body.speedMps)) ? Number(body.speedMps) : null;
    const batteryPct = Number.isFinite(Number(body.batteryPct))
      ? Math.round(Number(body.batteryPct))
      : null;
    const isMoving = Boolean(body.isMoving);
    const now = new Date();

    await Promise.all([
      prisma.agentLocationPing.create({
        data: {
          employeeId: emp.id,
          employeeName: session.name || emp.name,
          lat,
          lng,
          accuracyMeters,
          speedMps,
          batteryPct,
          isMoving,
          recordedAt: now,
        },
      }),
      prisma.employee.update({
        where: { id: emp.id },
        data: {
          lastKnownLat: lat,
          lastKnownLng: lng,
          lastActiveAt: now,
        },
      }),
    ]);

    return NextResponse.json({ ok: true, skipped: false });
  } catch (err: any) {
    console.error('Telephony location POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to log location' }, { status: 500 });
  }
}
