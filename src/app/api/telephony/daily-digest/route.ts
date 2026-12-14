import { NextResponse } from 'next/server';
import { getAuthenticatedSession } from '@/lib/auth';
import { computeDailyDigestStats, runDailyTeamDigest } from '@/lib/telephony/admin-notifications';

function hasValidCronSecret(req: Request): boolean {
  const configuredSecret = (process.env.CRON_SECRET || '').trim();
  if (!configuredSecret) return false;
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const headerSecret = (req.headers.get('x-cron-secret') || '').trim();
  return bearer === configuredSecret || headerSecret === configuredSecret;
}

async function authorizeDigestRequest(req: Request): Promise<{
  authorized: boolean;
  adminUserId?: string;
}> {
  if (hasValidCronSecret(req)) {
    return { authorized: true };
  }
  const session = await getAuthenticatedSession(req);
  if (!session) return { authorized: false };
  const roleUpper = String(session.role || '').trim().toUpperCase();
  if (roleUpper === 'SUPER_ADMIN' || roleUpper === 'MANAGER') {
    return { authorized: true, adminUserId: session.userId };
  }
  return { authorized: false };
}

export async function GET(req: Request) {
  try {
    const auth = await authorizeDigestRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const result = await runDailyTeamDigest({ force: false });
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    console.error('Daily digest GET error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to run daily digest' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await authorizeDigestRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    if (body?.preview === true) {
      const stats = await computeDailyDigestStats();
      return NextResponse.json({
        success: true,
        preview: true,
        dateStr: stats.dateStr,
        callsCount: stats.callsCount,
        connectedCount: stats.connectedCount,
        visitsCompletedCount: stats.visitsCompletedCount,
        conversionsCount: stats.conversionsCount,
        pendingAiCount: stats.pendingAiCount,
        summary: stats.summary,
      });
    }
    const force = Boolean(body?.force);
    const result = await runDailyTeamDigest({
      forceUserId: force ? auth.adminUserId : undefined,
      force,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    console.error('Daily digest POST error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to run daily digest' },
      { status: 500 }
    );
  }
}
