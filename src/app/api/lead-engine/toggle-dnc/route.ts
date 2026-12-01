import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

export async function POST(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { leadId, doNotCall } = await req.json().catch(() => ({}));
  if (!leadId) {
    return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
  }

  try {
    const updated = await prisma.leadEngineItem.update({
      where: { id: leadId },
      data: { doNotCall: Boolean(doNotCall) },
      select: { id: true, doNotCall: true, companyName: true },
    });

    return NextResponse.json({
      success: true,
      leadId: updated.id,
      doNotCall: updated.doNotCall,
      companyName: updated.companyName,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to toggle DNC' }, { status: 500 });
  }
}
