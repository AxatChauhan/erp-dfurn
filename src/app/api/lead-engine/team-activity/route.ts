import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';

const ALLOWED_ROLES = new Set(['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'LEAD_ANALYST']);

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || !ALLOWED_ROLES.has(session.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const employeeId = searchParams.get('employeeId') || undefined;

  const [managers, activities, locationPings, batches] = await Promise.all([
    prisma.employee.findMany({
      where: {
        isActive: true,
        user: { role: 'SALES' },
      },
      orderBy: [{ lastActiveAt: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        employeeCode: true,
        designation: true,
        department: true,
        assignedCategories: true,
        lastActiveAt: true,
        lastKnownLat: true,
        lastKnownLng: true,
        telephonyDeviceName: true,
        _count: {
          select: { assignedLeads: true },
        },
      },
    }),
    prisma.agentActivityLog.findMany({
      where: employeeId ? { employeeId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    prisma.agentLocationPing.findMany({
      where: employeeId ? { employeeId } : undefined,
      orderBy: { recordedAt: 'desc' },
      take: 100,
    }),
    prisma.leadGenerationJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        assignedTo: {
          select: { id: true, name: true, employeeCode: true },
        },
      },
    }),
  ]);

  return NextResponse.json({
    managers,
    activities,
    locationPings,
    batches,
  });
}

export async function POST(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || !ALLOWED_ROLES.has(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const employeeId = typeof body.employeeId === 'string' ? body.employeeId.trim() : '';
  const batchId = typeof body.batchId === 'string' && body.batchId.trim() ? body.batchId.trim() : null;
  const categories = Array.isArray(body.categories)
    ? body.categories.map((c: unknown) => String(c).trim()).filter(Boolean)
    : [];

  if (!employeeId) {
    return NextResponse.json({ error: 'employeeId is required' }, { status: 400 });
  }

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, name: true },
  });
  if (!employee) {
    return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
  }

  await prisma.employee.update({
    where: { id: employeeId },
    data: { assignedCategories: categories },
  });

  let batchUpdated = false;
  let leadsReassigned = 0;

  if (batchId) {
    const job = await prisma.leadGenerationJob.findUnique({
      where: { id: batchId },
      select: { id: true, query: true, category: true },
    });
    if (job) {
      await prisma.leadGenerationJob.update({
        where: { id: batchId },
        data: { assignedToId: employeeId },
      });
      const updated = await prisma.leadEngineItem.updateMany({
        where: { jobId: batchId },
        data: { assignedToId: employeeId },
      });
      leadsReassigned = updated.count;
      batchUpdated = true;
    }
  }

  await prisma.agentActivityLog.create({
    data: {
      userId: session.userId,
      employeeId: employee.id,
      employeeName: employee.name,
      eventType: 'BATCH_ASSIGNED',
      description: `Admin updated categories (${categories.join(', ') || 'None'})${batchUpdated ? ` and assigned batch (${leadsReassigned} leads)` : ''} for ${employee.name}.`,
      metadata: {
        assignedBy: session.username,
        batchId,
        categories,
        leadsReassigned,
      },
    },
  });

  return NextResponse.json({
    ok: true,
    employeeId,
    categories,
    batchUpdated,
    leadsReassigned,
  });
}
