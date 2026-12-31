import { prisma } from '@/lib/prisma';
import { sendPushToTokens } from './fcm';

export type AdminNotificationEventType =
  | 'noteReview'
  | 'leadConverted'
  | 'siteVisitCompleted'
  | 'aiLeadsVerified';

export interface AdminNotificationPreferencesDto {
  noteReviewEnabled: boolean;
  leadConvertedEnabled: boolean;
  siteVisitCompletedEnabled: boolean;
  aiLeadsVerifiedEnabled: boolean;
  dailyDigestEnabled: boolean;
  dailyDigestTime: string;
  lastDigestSentDate: string | null;
}

export const DEFAULT_DIGEST_TIME_IST = '18:15';

export const DEFAULT_ADMIN_NOTIFICATION_PREFS: AdminNotificationPreferencesDto = {
  noteReviewEnabled: true,
  leadConvertedEnabled: true,
  siteVisitCompletedEnabled: true,
  aiLeadsVerifiedEnabled: true,
  dailyDigestEnabled: true,
  dailyDigestTime: DEFAULT_DIGEST_TIME_IST,
  lastDigestSentDate: null,
};

export function isValidDigestTime(hhmm: string): boolean {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(hhmm || '').trim());
}

export function parseDigestMinutes(hhmm: string): number {
  const clean = isValidDigestTime(hhmm) ? hhmm.trim() : DEFAULT_DIGEST_TIME_IST;
  const [hStr, mStr] = clean.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

export function formatTime12h(hhmm: string): string {
  const clean = isValidDigestTime(hhmm) ? hhmm.trim() : DEFAULT_DIGEST_TIME_IST;
  const [hRaw, mRaw] = clean.split(':').map(Number);
  const suffix = hRaw >= 12 ? 'PM' : 'AM';
  const hour12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${hour12}:${String(mRaw).padStart(2, '0')} ${suffix} IST`;
}

export function getIstClockParts(now: Date = new Date()): {
  dateStr: string;
  minutesSinceMidnight: number;
  startOfDayUtc: Date;
} {
  const istOffsetMs = 330 * 60 * 1000;
  const shifted = new Date(now.getTime() + istOffsetMs);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hours = shifted.getUTCHours();
  const mins = shifted.getUTCMinutes();
  const dateStr = `${year}-${month}-${day}`;
  const startOfDayIstShifted = Date.UTC(year, shifted.getUTCMonth(), shifted.getUTCDate(), 0, 0, 0, 0);
  return {
    dateStr,
    minutesSinceMidnight: hours * 60 + mins,
    startOfDayUtc: new Date(startOfDayIstShifted - istOffsetMs),
  };
}

export function formatDigestBody(stats: {
  callsCount: number;
  connectedCount: number;
  visitsCompletedCount: number;
  conversionsCount: number;
  pendingAiCount: number;
}): string {
  return `${stats.callsCount} calls (${stats.connectedCount} connected) · ${stats.visitsCompletedCount} site visits · ${stats.conversionsCount} converted · ${stats.pendingAiCount} pending AI`;
}

const EVENT_TO_FIELD: Record<AdminNotificationEventType, keyof AdminNotificationPreferencesDto> = {
  noteReview: 'noteReviewEnabled',
  leadConverted: 'leadConvertedEnabled',
  siteVisitCompleted: 'siteVisitCompletedEnabled',
  aiLeadsVerified: 'aiLeadsVerifiedEnabled',
};

export async function getAdminNotificationPreferences(
  userId: string
): Promise<AdminNotificationPreferencesDto> {
  const row = await prisma.adminNotificationSetting
    .findUnique({ where: { userId } })
    .catch(() => null);
  if (!row) return { ...DEFAULT_ADMIN_NOTIFICATION_PREFS };
  return {
    noteReviewEnabled: row.noteReviewEnabled,
    leadConvertedEnabled: row.leadConvertedEnabled,
    siteVisitCompletedEnabled: row.siteVisitCompletedEnabled,
    aiLeadsVerifiedEnabled: row.aiLeadsVerifiedEnabled,
    dailyDigestEnabled: row.dailyDigestEnabled,
    dailyDigestTime: isValidDigestTime(row.dailyDigestTime)
      ? row.dailyDigestTime
      : DEFAULT_DIGEST_TIME_IST,
    lastDigestSentDate: row.lastDigestSentDate || null,
  };
}

export async function sendPushToAdmins(
  eventType: AdminNotificationEventType,
  payload: { title: string; body: string; data?: Record<string, string> },
  excludeUserId?: string
): Promise<{ sent: number; failed: number }> {
  const admins = await prisma.user
    .findMany({
      where: {
        role: { in: ['SUPER_ADMIN', 'MANAGER'] },
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: {
        id: true,
        notificationSetting: true,
        deviceTokens: { select: { token: true } },
      },
    })
    .catch(() => []);

  const field = EVENT_TO_FIELD[eventType];
  const tokens: string[] = [];

  for (const admin of admins) {
    const setting = admin.notificationSetting;
    const isEnabled = setting ? Boolean(setting[field]) : true;
    if (!isEnabled) continue;
    for (const dt of admin.deviceTokens) {
      if (dt.token) tokens.push(dt.token);
    }
  }

  return sendPushToTokens(tokens, payload);
}

export async function computeDailyDigestStats(now: Date = new Date()) {
  const ist = getIstClockParts(now);

  const [callsCount, connectedCount, visitsCompletedCount, conversionsCount, pendingAiCount] =
    await Promise.all([
      prisma.telephonyCallSession.count({
        where: { createdAt: { gte: ist.startOfDayUtc } },
      }),
      prisma.telephonyCallSession.count({
        where: {
          createdAt: { gte: ist.startOfDayUtc },
          durationSeconds: { gt: 0 },
        },
      }),
      prisma.leadSiteVisit.count({
        where: {
          status: 'COMPLETED',
          checkedOutAt: { gte: ist.startOfDayUtc },
        },
      }),
      prisma.leadEngineItem.count({
        where: {
          convertedEnquiryId: { not: null },
          updatedAt: { gte: ist.startOfDayUtc },
        },
      }),
      prisma.leadEngineItem.count({
        where: { aiStatus: 'PENDING' },
      }),
    ]);

  const summary = formatDigestBody({
    callsCount,
    connectedCount,
    visitsCompletedCount,
    conversionsCount,
    pendingAiCount,
  });

  return {
    dateStr: ist.dateStr,
    ist,
    callsCount,
    connectedCount,
    visitsCompletedCount,
    conversionsCount,
    pendingAiCount,
    summary,
  };
}

export async function runDailyTeamDigest(options: {
  forceUserId?: string;
  force?: boolean;
} = {}): Promise<{ triggeredAdmins: number; sent: number; failed: number; summary: string }> {
  const [stats, admins] = await Promise.all([
    computeDailyDigestStats(),
    prisma.user.findMany({
      where: {
        role: { in: ['SUPER_ADMIN', 'MANAGER'] },
        ...(options.forceUserId ? { id: options.forceUserId } : {}),
      },
      select: {
        id: true,
        notificationSetting: true,
        deviceTokens: { select: { token: true } },
      },
    }),
  ]);
  const { ist, summary } = stats;

  const eligibleTokens: string[] = [];
  let triggeredAdmins = 0;

  for (const admin of admins) {
    if (admin.deviceTokens.length === 0) continue;
    const setting = admin.notificationSetting;
    const digestEnabled = setting ? setting.dailyDigestEnabled : true;
    const digestTime = setting?.dailyDigestTime || DEFAULT_DIGEST_TIME_IST;

    if (!options.force) {
      if (!digestEnabled) continue;
      if (setting?.lastDigestSentDate === ist.dateStr) continue;
      if (ist.minutesSinceMidnight < parseDigestMinutes(digestTime)) continue;
    }

    triggeredAdmins++;
    for (const dt of admin.deviceTokens) {
      if (dt.token) eligibleTokens.push(dt.token);
    }

    if (!options.force) {
      await prisma.adminNotificationSetting
        .upsert({
          where: { userId: admin.id },
          create: {
            userId: admin.id,
            dailyDigestEnabled: digestEnabled,
            dailyDigestTime: isValidDigestTime(digestTime) ? digestTime : DEFAULT_DIGEST_TIME_IST,
            lastDigestSentDate: ist.dateStr,
          },
          update: {
            lastDigestSentDate: ist.dateStr,
          },
        })
        .catch(() => {});
    }
  }

  const pushRes = await sendPushToTokens(eligibleTokens, {
    title: options.force
      ? `Test Daily Digest (${ist.dateStr})`
      : `Daily Team Digest (${ist.dateStr})`,
    body: summary,
    data: { type: 'DAILY_DIGEST', date: ist.dateStr, route: '/app/leads' },
  });

  return {
    triggeredAdmins,
    sent: pushRes.sent,
    failed: pushRes.failed,
    summary,
  };
}
