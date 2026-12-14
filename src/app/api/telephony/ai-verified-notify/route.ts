import { NextResponse } from 'next/server';
import { getAuthenticatedSession } from '@/lib/auth';
import { sendPushToAdmins } from '@/lib/telephony/admin-notifications';

function hasValidCronSecret(req: Request): boolean {
  const configuredSecret = (process.env.CRON_SECRET || '').trim();
  if (!configuredSecret) return false;
  const auth = req.headers.get('authorization') || '';
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const headerSecret = (req.headers.get('x-cron-secret') || '').trim();
  return bearer === configuredSecret || headerSecret === configuredSecret;
}

export async function POST(req: Request) {
  try {
    const session = hasValidCronSecret(req) ? null : await getAuthenticatedSession(req);
    if (!hasValidCronSecret(req)) {
      if (!session) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const upper = String(session.role || '').trim().toUpperCase();
      if (!['SUPER_ADMIN', 'MANAGER', 'LEAD_ANALYST'].includes(upper)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    const body = await req.json().catch(() => ({}));
    const count = Math.max(0, Number(body?.count || 0));
    if (count <= 0) {
      return NextResponse.json({ success: true, sent: 0, failed: 0 });
    }

    const sampleLead =
      typeof body?.sampleCompanyName === 'string' && body.sampleCompanyName.trim()
        ? body.sampleCompanyName.trim()
        : null;
    const summaryText =
      count === 1 && sampleLead
        ? `${sampleLead} verified and scored as AI-Ready.`
        : `${count} pending commercial leads verified and scored as AI-Ready.`;

    const res = await sendPushToAdmins(
      'aiLeadsVerified',
      {
        title: 'Pending AI Leads Verified',
        body: summaryText,
        data: {
          type: 'AI_LEADS_VERIFIED',
          count: String(count),
          ...(typeof body?.leadId === 'string' ? { leadId: body.leadId } : {}),
        },
      },
      session?.userId
    );

    return NextResponse.json({ success: true, ...res });
  } catch (err: any) {
    console.error('AI verified notify error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to notify AI verified leads' },
      { status: 500 }
    );
  }
}
