import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermissionApi } from '@/lib/rbac/server-access';

export async function POST(req: Request) {
  const { ctx, errorResponse } = await requirePermissionApi(req, 'leads.edit');
  if (errorResponse) return errorResponse;
  const session = ctx.session;

  const { leadId, doNotCall } = await req.json().catch(() => ({}));
  if (!leadId) {
    return NextResponse.json({ error: 'leadId is required' }, { status: 400 });
  }

  try {
    if (session.role === 'SALES' || session.role === 'USER') {
      const existingLead = await prisma.leadEngineItem.findUnique({
        where: { id: leadId },
        select: { assignedToId: true },
      });
      if (!existingLead) {
        return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
      }
      if (existingLead.assignedToId !== session.employeeId) {
        return NextResponse.json({ error: 'Forbidden: Lead is not assigned to you' }, { status: 403 });
      }
    }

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
