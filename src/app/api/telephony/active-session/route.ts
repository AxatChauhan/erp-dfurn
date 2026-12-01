import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const repOrUserCondition = [
      ...(session.employeeId ? [{ repId: session.employeeId }] : []),
      { userId: session.userId },
    ];

    // 1. Check for an active call currently in-progress
    const activeCall = await prisma.telephonyCallSession.findFirst({
      where: {
        OR: repOrUserCondition,
        status: { in: ['DISPATCHED', 'RINGING', 'CONNECTED'] },
        createdAt: { gte: new Date(Date.now() - 30 * 60 * 1000) },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        lead: {
          select: {
            id: true,
            leadCode: true,
            companyName: true,
            contactPerson: true,
            category: true,
            city: true,
            doNotCall: true,
          },
        },
      },
    });

    if (activeCall) {
      return NextResponse.json({
        success: true,
        phase: 'IN_CALL',
        session: activeCall,
      });
    }

    // 2. Check for a recently completed call requiring disposition HUD (within last 15 mins)
    const recentlyEndedCall = await prisma.telephonyCallSession.findFirst({
      where: {
        OR: repOrUserCondition,
        status: 'ENDED',
        dispositionSaved: false,
        createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        lead: {
          select: {
            id: true,
            leadCode: true,
            companyName: true,
            contactPerson: true,
            category: true,
            city: true,
            doNotCall: true,
          },
        },
      },
    });

    if (recentlyEndedCall) {
      return NextResponse.json({
        success: true,
        phase: 'POST_CALL_HUD',
        session: recentlyEndedCall,
      });
    }

    return NextResponse.json({
      success: true,
      phase: 'IDLE',
      session: null,
    });
  } catch (err: any) {
    console.error('Telephony active-session GET error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { sessionId, action } = body;

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    const existingSession = await prisma.telephonyCallSession.findUnique({
      where: { id: sessionId },
    });

    if (!existingSession) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    if (action === 'end' || action === 'cancel') {
      const now = new Date();
      const updateData: any = {
        status: 'ENDED',
      };
      if (!existingSession.endedAt) {
        updateData.endedAt = now;
      }
      // Strictly preserve mobile-reported duration if already synced from mobile phone
      if (existingSession.durationSeconds && existingSession.durationSeconds > 0) {
        updateData.durationSeconds = existingSession.durationSeconds;
        updateData.durationFormatted = existingSession.durationFormatted;
      }

      const updated = await prisma.telephonyCallSession.update({
        where: { id: sessionId },
        data: updateData,
      });

      return NextResponse.json({
        success: true,
        message: 'Call session ended manually',
        session: updated,
      });
    }

    if (action === 'dismiss') {
      const updated = await prisma.telephonyCallSession.update({
        where: { id: sessionId },
        data: {
          dispositionSaved: true,
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Call HUD dismissed',
        session: updated,
      });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err: any) {
    console.error('Telephony active-session POST error:', err);
    return NextResponse.json({ error: err.message || 'Internal server error' }, { status: 500 });
  }
}
