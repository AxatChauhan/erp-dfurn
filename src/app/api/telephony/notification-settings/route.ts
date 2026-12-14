import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import {
  DEFAULT_DIGEST_TIME_IST,
  getAdminNotificationPreferences,
  isValidDigestTime,
} from '@/lib/telephony/admin-notifications';

function isAdminRole(role?: string | null): boolean {
  const upper = String(role || '').trim().toUpperCase();
  return upper === 'SUPER_ADMIN' || upper === 'MANAGER';
}

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminRole(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const settings = await getAdminNotificationPreferences(session.userId);
    return NextResponse.json({ settings });
  } catch (err: any) {
    console.error('Notification settings GET error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to load notification settings' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminRole(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const existing = await getAdminNotificationPreferences(session.userId);

    const nextTimeRaw =
      typeof body.dailyDigestTime === 'string' ? body.dailyDigestTime.trim() : existing.dailyDigestTime;
    if (!isValidDigestTime(nextTimeRaw)) {
      return NextResponse.json(
        { error: 'dailyDigestTime must be in HH:mm 24-hour format (e.g. 18:15)' },
        { status: 400 }
      );
    }

    const updateData = {
      noteReviewEnabled:
        typeof body.noteReviewEnabled === 'boolean'
          ? body.noteReviewEnabled
          : existing.noteReviewEnabled,
      leadConvertedEnabled:
        typeof body.leadConvertedEnabled === 'boolean'
          ? body.leadConvertedEnabled
          : existing.leadConvertedEnabled,
      siteVisitCompletedEnabled:
        typeof body.siteVisitCompletedEnabled === 'boolean'
          ? body.siteVisitCompletedEnabled
          : existing.siteVisitCompletedEnabled,
      aiLeadsVerifiedEnabled:
        typeof body.aiLeadsVerifiedEnabled === 'boolean'
          ? body.aiLeadsVerifiedEnabled
          : existing.aiLeadsVerifiedEnabled,
      dailyDigestEnabled:
        typeof body.dailyDigestEnabled === 'boolean'
          ? body.dailyDigestEnabled
          : existing.dailyDigestEnabled,
      dailyDigestTime: nextTimeRaw || DEFAULT_DIGEST_TIME_IST,
    };

    const saved = await prisma.adminNotificationSetting.upsert({
      where: { userId: session.userId },
      create: {
        userId: session.userId,
        ...updateData,
      },
      update: updateData,
    });

    return NextResponse.json({
      success: true,
      settings: {
        noteReviewEnabled: saved.noteReviewEnabled,
        leadConvertedEnabled: saved.leadConvertedEnabled,
        siteVisitCompletedEnabled: saved.siteVisitCompletedEnabled,
        aiLeadsVerifiedEnabled: saved.aiLeadsVerifiedEnabled,
        dailyDigestEnabled: saved.dailyDigestEnabled,
        dailyDigestTime: saved.dailyDigestTime,
        lastDigestSentDate: saved.lastDigestSentDate || null,
      },
    });
  } catch (err: any) {
    console.error('Notification settings PATCH error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to update notification settings' },
      { status: 500 }
    );
  }
}
