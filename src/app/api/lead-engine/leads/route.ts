import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import {
  fetchLeadsData,
  invalidateLeadKpiCache,
  isManagerOrAdminRole,
} from '@/lib/lead-engine/lead-service';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const result = await fetchLeadsData(
    {
      category: searchParams.get('category'),
      segment: searchParams.get('segment'),
      zone: searchParams.get('zone'),
      area: searchParams.get('area'),
      tier: searchParams.get('tier'),
      corpItOnly: searchParams.get('corpItOnly') === 'true',
      bossPriorityOnly: searchParams.get('bossPriorityOnly') === 'true',
      aiPendingOnly: searchParams.get('aiPendingOnly') === 'true',
      status: searchParams.get('status'),
      sortBy: searchParams.get('sortBy') || 'priority',
      search: searchParams.get('search'),
      assignedTo: searchParams.get('assignedTo'),
      assignedToId: searchParams.get('assignedToId'),
      page: parseInt(searchParams.get('page') || '1', 10),
      limit: parseInt(searchParams.get('limit') || '50', 10),
    },
    session
  );

  return NextResponse.json(result);
}

export async function PATCH(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isManagerOrAdminRole(session.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Super Admin or Manager access required to assign or prioritize leads.' },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const { id, ids, isStarredByBoss, bossPriority, bossNotes, segment, assignedToId } = body;

  const updateData: any = {
    ...(typeof isStarredByBoss === 'boolean' ? { isStarredByBoss } : {}),
    ...(bossPriority ? { bossPriority } : {}),
    ...(bossNotes !== undefined ? { bossNotes: bossNotes ? String(bossNotes).trim() : null } : {}),
    ...(segment ? { segment } : {}),
    ...(assignedToId !== undefined ? { assignedToId: assignedToId || null } : {}),
  };

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No valid update fields provided' }, { status: 400 });
  }

  if (Array.isArray(ids) && ids.length > 0) {
    const bulkResult = await prisma.leadEngineItem.updateMany({
      where: { id: { in: ids } },
      data: updateData,
    });
    invalidateLeadKpiCache();
    return NextResponse.json({ success: true, count: bulkResult.count });
  }

  if (!id) {
    return NextResponse.json({ error: 'Lead ID or IDs array is required' }, { status: 400 });
  }

  const updated = await prisma.leadEngineItem.update({
    where: { id },
    data: updateData,
    include: {
      assignedTo: {
        select: { id: true, name: true, employeeCode: true, designation: true },
      },
    },
  });

  invalidateLeadKpiCache();
  return NextResponse.json({ success: true, lead: updated });
}

export async function DELETE(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isManagerOrAdminRole(session.role)) {
    return NextResponse.json(
      { error: 'Forbidden: Super Admin or Manager access required to delete leads.' },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const targetIds: string[] = Array.isArray(body.ids) && body.ids.length > 0
    ? body.ids.map((x: unknown) => String(x)).filter(Boolean)
    : body.id
    ? [String(body.id)]
    : [];

  if (targetIds.length === 0) {
    return NextResponse.json({ error: 'Lead ID or IDs array is required' }, { status: 400 });
  }

  const targets = await prisma.leadEngineItem.findMany({
    where: { id: { in: targetIds } },
    select: {
      id: true,
      leadCode: true,
      convertedEnquiryId: true,
      convertedEnquiry: { select: { enquiryNumber: true } },
    },
  });

  if (targets.length === 0) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 });
  }

  const converted = targets.find((t) => Boolean(t.convertedEnquiryId));
  if (converted) {
    return NextResponse.json(
      {
        error: `Cannot delete lead ${converted.leadCode} because it is already converted to Enquiry #${converted.convertedEnquiry?.enquiryNumber || converted.convertedEnquiryId}.`,
      },
      { status: 409 }
    );
  }

  const deleted = await prisma.$transaction(async (tx) => {
    return tx.leadEngineItem.deleteMany({
      where: { id: { in: targets.map((t) => t.id) } },
    });
  });

  invalidateLeadKpiCache();
  return NextResponse.json({ success: true, deletedCount: deleted.count });
}
