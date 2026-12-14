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

    const url = new URL(req.url);
    const requestedEmpId = url.searchParams.get('employeeId')?.trim() || null;
    const isAdmin = isManagerOrAdminRole(session.role);

    const where: any = {};
    if (!isAdmin) {
      where.OR = [
        { userId: session.userId },
        ...(session.employeeId ? [{ employeeId: session.employeeId }] : []),
      ];
    } else if (requestedEmpId) {
      where.employeeId = requestedEmpId;
    }

    const events = await prisma.agentActivityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 40,
      select: {
        id: true,
        userId: true,
        employeeId: true,
        employeeName: true,
        eventType: true,
        leadId: true,
        leadName: true,
        description: true,
        lat: true,
        lng: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      events: events.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
      })),
    });
  } catch (err: any) {
    console.error('Telephony activity GET error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load activity' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const eventType = String(body.eventType || '').trim();
    const description = String(body.description || '').trim();
    if (!eventType || !description) {
      return NextResponse.json(
        { error: 'eventType and description are required' },
        { status: 400 }
      );
    }

    const lat = typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : null;
    const lng = typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : null;

    const created = await prisma.agentActivityLog.create({
      data: {
        userId: session.userId,
        employeeId: session.employeeId || null,
        employeeName: session.name || session.username || 'Field Agent',
        eventType,
        leadId: typeof body.leadId === 'string' && body.leadId.trim() ? body.leadId.trim() : null,
        leadName:
          typeof body.leadName === 'string' && body.leadName.trim() ? body.leadName.trim() : null,
        description,
        lat,
        lng,
      },
    });

    if (session.employeeId) {
      await prisma.employee
        .update({
          where: { id: session.employeeId },
          data: {
            lastActiveAt: new Date(),
            ...(lat !== null && lng !== null ? { lastKnownLat: lat, lastKnownLng: lng } : {}),
          },
        })
        .catch(() => {});
    }

    return NextResponse.json({
      success: true,
      id: created.id,
    });
  } catch (err: any) {
    console.error('Telephony activity POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to log activity' }, { status: 500 });
  }
}
