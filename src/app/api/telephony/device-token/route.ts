import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    const platform = typeof body.platform === 'string' && body.platform.trim() ? body.platform.trim().toUpperCase() : 'ANDROID';
    const appVersion = typeof body.appVersion === 'string' && body.appVersion.trim() ? body.appVersion.trim() : null;

    if (!token || token.length < 20) {
      return NextResponse.json({ error: 'Valid FCM device token is required' }, { status: 400 });
    }

    const saved = await prisma.deviceToken.upsert({
      where: { token },
      update: {
        userId: session.userId,
        employeeId: session.employeeId || null,
        platform,
        appVersion,
      },
      create: {
        userId: session.userId,
        employeeId: session.employeeId || null,
        token,
        platform,
        appVersion,
      },
      select: { id: true, userId: true, employeeId: true, platform: true },
    });

    return NextResponse.json({ success: true, device: saved });
  } catch (err: any) {
    console.error('Device token POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to register device token' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(req.url);
    const token = url.searchParams.get('token')?.trim() || '';
    if (token) {
      await prisma.deviceToken.deleteMany({
        where: { token, userId: session.userId },
      });
    } else {
      await prisma.deviceToken.deleteMany({
        where: { userId: session.userId },
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Device token DELETE error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to remove device token' }, { status: 500 });
  }
}
