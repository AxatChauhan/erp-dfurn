import { NextResponse } from 'next/server';
import { getAuthenticatedSession } from '@/lib/auth';
import { syncHybridCandidatesToPrisma } from '@/lib/lead-engine/sync-candidates';

export async function POST(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'LEAD_ANALYST')) {
    return NextResponse.json({ error: 'Forbidden: Super Admin or Lead Analyst role required.' }, { status: 403 });
  }

  try {
    const result = await syncHybridCandidatesToPrisma();
    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Sync failed' }, { status: 500 });
  }
}
