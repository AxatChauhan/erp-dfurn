import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { requireAnyPermissionApi } from '@/lib/rbac/server-access';
import { invalidateLeadKpiCache } from '@/lib/lead-engine/lead-service';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const job = await prisma.leadGenerationJob.findUnique({
    where: { id },
    include: {
      assignedTo: {
        select: { id: true, name: true, employeeCode: true },
      },
      _count: {
        select: { leads: true },
      },
    },
  });

  if (!job) {
    return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  }

  return NextResponse.json({ job });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { ctx, errorResponse } = await requireAnyPermissionApi(req, [
    'leads.discover',
    'leads.managePriority',
  ]);
  if (errorResponse) return errorResponse;

  if (ctx.session.role === 'SALES' || ctx.session.role === 'USER') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  const existing = await prisma.leadGenerationJob.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Batch job not found' }, { status: 404 });
  }

  const updateJobData: Record<string, any> = {};
  if (body.batchName !== undefined) {
    const trimmed = String(body.batchName || '').trim();
    updateJobData.batchName = trimmed || null;
  }
  if (body.assignedToId !== undefined) {
    updateJobData.assignedToId = body.assignedToId ? String(body.assignedToId) : null;
  }

  if (Object.keys(updateJobData).length === 0) {
    return NextResponse.json({ error: 'No valid fields provided' }, { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const job = await tx.leadGenerationJob.update({
      where: { id },
      data: updateJobData,
      include: {
        assignedTo: {
          select: { id: true, name: true, employeeCode: true },
        },
        _count: {
          select: { leads: true },
        },
      },
    });

    if (body.assignedToId !== undefined && body.applyToLeads !== false) {
      await tx.leadEngineItem.updateMany({
        where: { jobId: id },
        data: { assignedToId: updateJobData.assignedToId },
      });
    }

    return job;
  });

  invalidateLeadKpiCache();
  return NextResponse.json({ success: true, job: updated });
}
