import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!session.employeeId) {
      return NextResponse.json({
        success: true,
        isOnDuty: false,
        dutyStartedAt: null,
        dutyEndedAt: null,
        lastDutyDurationMins: null,
      });
    }

    const emp = await prisma.employee.findUnique({
      where: { id: session.employeeId },
      select: {
        isOnDuty: true,
        dutyStartedAt: true,
        dutyEndedAt: true,
        lastDutyDurationMins: true,
        lastActiveAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      isOnDuty: Boolean(emp?.isOnDuty),
      dutyStartedAt: emp?.dutyStartedAt?.toISOString() ?? null,
      dutyEndedAt: emp?.dutyEndedAt?.toISOString() ?? null,
      lastDutyDurationMins: emp?.lastDutyDurationMins ?? null,
      lastActiveAt: emp?.lastActiveAt?.toISOString() ?? null,
    });
  } catch (err: any) {
    console.error('Telephony duty GET error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to read duty status' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!session.employeeId) {
      return NextResponse.json(
        { error: 'Your login is not linked to an employee profile.' },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const targetOnDuty = Boolean(body.onDuty);
    const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : null;
    const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : null;
    const now = new Date();

    const existing = await prisma.employee.findUnique({
      where: { id: session.employeeId },
      select: { id: true, name: true, isOnDuty: true, dutyStartedAt: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Employee profile not found' }, { status: 404 });
    }

    let shiftDurationMins: number | null = null;
    if (!targetOnDuty && existing.dutyStartedAt) {
      shiftDurationMins = Math.max(
        1,
        Math.round((now.getTime() - existing.dutyStartedAt.getTime()) / 60000)
      );
    }

    const durationText =
      shiftDurationMins !== null
        ? ` (Shift duration: ${Math.floor(shiftDurationMins / 60)}h ${shiftDurationMins % 60}m)`
        : '';

    const [updated] = await Promise.all([
      prisma.employee.update({
        where: { id: existing.id },
        data: {
          isOnDuty: targetOnDuty,
          lastActiveAt: now,
          ...(lat !== null && lng !== null ? { lastKnownLat: lat, lastKnownLng: lng } : {}),
          ...(targetOnDuty
            ? { dutyStartedAt: now }
            : {
                dutyEndedAt: now,
                ...(shiftDurationMins !== null ? { lastDutyDurationMins: shiftDurationMins } : {}),
              }),
        },
        select: {
          isOnDuty: true,
          dutyStartedAt: true,
          dutyEndedAt: true,
          lastDutyDurationMins: true,
          lastActiveAt: true,
        },
      }),
      prisma.agentActivityLog.create({
        data: {
          userId: session.userId,
          employeeId: existing.id,
          employeeName: session.name || existing.name,
          eventType: targetOnDuty ? 'DUTY_STARTED' : 'DUTY_ENDED',
          description: targetOnDuty
            ? `${existing.name} clocked IN (On Duty)`
            : `${existing.name} clocked OUT (Off Duty)${durationText}`,
          metadata: {
            onDuty: targetOnDuty,
            durationMins: shiftDurationMins,
          },
          lat,
          lng,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      isOnDuty: updated.isOnDuty,
      dutyStartedAt: updated.dutyStartedAt?.toISOString() ?? null,
      dutyEndedAt: updated.dutyEndedAt?.toISOString() ?? null,
      lastDutyDurationMins: updated.lastDutyDurationMins ?? null,
      lastActiveAt: updated.lastActiveAt?.toISOString() ?? null,
    });
  } catch (err: any) {
    console.error('Telephony duty POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update duty status' }, { status: 500 });
  }
}
