import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession, hashPassword } from '@/lib/auth';
import { isManagerOrAdminRole } from '@/lib/lead-engine/lead-rules';
import { sendPushToEmployee } from '@/lib/telephony/fcm';

export async function GET(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isManagerOrAdminRole(session.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const users = await prisma.user.findMany({
      where: {
        role: { in: ['SALES', 'MANAGER'] },
        employeeId: { not: null },
        employee: { isActive: true },
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        username: true,
        role: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            name: true,
            designation: true,
            phone: true,
            assignedCategories: true,
            isOnDuty: true,
            dutyStartedAt: true,
            dutyEndedAt: true,
            lastDutyDurationMins: true,
            lastActiveAt: true,
            lastKnownLat: true,
            lastKnownLng: true,
          },
        },
      },
    });

    const managers = users
      .filter((u) => Boolean(u.employee))
      .map((u) => {
        const e = u.employee!;
        return {
          userId: u.id,
          username: u.username,
          role: u.role,
          employeeId: e.id,
          employeeCode: e.employeeCode,
          name: e.name,
          designation: e.designation,
          phone: e.phone,
          assignedCategories: e.assignedCategories || [],
          isOnDuty: Boolean(e.isOnDuty),
          dutyStartedAt: e.dutyStartedAt?.toISOString() ?? null,
          dutyEndedAt: e.dutyEndedAt?.toISOString() ?? null,
          lastDutyDurationMins: e.lastDutyDurationMins ?? null,
          lastActiveAt: e.lastActiveAt?.toISOString() ?? null,
          lastKnownLat: e.lastKnownLat ?? null,
          lastKnownLng: e.lastKnownLng ?? null,
        };
      });

    return NextResponse.json({ success: true, managers });
  } catch (err: any) {
    console.error('Telephony managers GET error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load team roster' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isManagerOrAdminRole(session.role)) {
      return NextResponse.json({ error: 'Forbidden: Manager or Admin role required' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'create').trim();

    if (action === 'assign') {
      const employeeId = String(body.employeeId || '').trim();
      const batchId = body.batchId ? String(body.batchId).trim() : null;
      const categories: string[] = Array.isArray(body.categories)
        ? body.categories.map((c: any) => String(c).trim()).filter(Boolean)
        : [];

      if (!employeeId) {
        return NextResponse.json({ error: 'employeeId is required' }, { status: 400 });
      }

      await prisma.employee.update({
        where: { id: employeeId },
        data: { assignedCategories: categories },
      });

      if (batchId) {
        await Promise.all([
          prisma.leadGenerationJob.update({
            where: { id: batchId },
            data: { assignedToId: employeeId },
          }),
          prisma.leadEngineItem.updateMany({
            where: { jobId: batchId },
            data: { assignedToId: employeeId },
          }),
        ]);
        sendPushToEmployee(employeeId, {
          title: "New Lead Batch Assigned",
          body: "A new batch of commercial leads has been assigned to your d'furn queue.",
          data: { type: 'BATCH_ASSIGNED', batchId },
        }).catch(() => {});
      }

      return NextResponse.json({ success: true });
    }

    // Create sales rep / manager account cleanly with salted PBKDF2 hash
    const fullName = String(body.fullName || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '').trim();
    const phone = String(body.phone || '').trim() || '9999999999';
    const designation = String(body.designation || 'Lead Manager').trim();
    const role = body.role === 'MANAGER' ? 'MANAGER' : 'SALES';
    const categories: string[] = Array.isArray(body.categories)
      ? body.categories.map((c: any) => String(c).trim()).filter(Boolean)
      : [];

    if (!fullName || !username || username.includes(' ') || password.length < 4) {
      return NextResponse.json(
        { error: 'Full Name, Username (no spaces), and Password (min 4 chars) are required' },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: `Username "${username}" already exists` }, { status: 409 });
    }

    let salesDept = await prisma.department.findFirst({
      where: {
        OR: [
          { name: { contains: 'Sales', mode: 'insensitive' } },
          { code: 'DEP-SALES' },
        ],
      },
    });
    if (!salesDept) {
      salesDept = await prisma.department.create({
        data: { name: 'Office & Sales', code: 'DEP-SALES', isProduction: false },
      });
    }

    const empCode = `HR-${String(Math.floor(1000 + Math.random() * 8999))}`;
    const created = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.create({
        data: {
          employeeCode: empCode,
          name: fullName,
          phone,
          departmentId: salesDept!.id,
          designation,
          employmentType: 'Permanent',
          payType: 'Monthly',
          baseRate: 0,
          assignedCategories: categories,
          telephonyEnabled: true,
          isActive: true,
        },
      });
      await tx.user.create({
        data: {
          name: fullName,
          username,
          password: hashPassword(password),
          role,
          employeeId: emp.id,
          telephonyEnabled: true,
        },
      });
      return emp;
    });

    return NextResponse.json(
      {
        success: true,
        manager: {
          employeeId: created.id,
          employeeCode: created.employeeCode,
          name: created.name,
          designation: created.designation,
          phone: created.phone,
          assignedCategories: created.assignedCategories || [],
          isOnDuty: false,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Telephony managers POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update manager' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getAuthenticatedSession(req);
    if (!session || session.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ error: 'Forbidden: Super Admin required' }, { status: 403 });
    }

    const url = new URL(req.url);
    const employeeId = url.searchParams.get('employeeId')?.trim() || '';
    if (!employeeId) {
      return NextResponse.json({ error: 'employeeId is required' }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.leadEngineItem.updateMany({
        where: { assignedToId: employeeId },
        data: { assignedToId: null },
      }),
      prisma.user.deleteMany({
        where: { employeeId },
      }),
      prisma.employee.update({
        where: { id: employeeId },
        data: { isActive: false, isOnDuty: false },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Telephony managers DELETE error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to remove manager' }, { status: 500 });
  }
}
