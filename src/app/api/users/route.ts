import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession, hashPassword } from '@/lib/auth';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
  });
  // Strip passwords
  const safeUsers = users.map(u => ({ id: u.id, name: u.name, username: u.username, role: u.role }));
  return NextResponse.json(safeUsers);
}

export async function POST(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  const body = await req.json();
  if (!body.username || !body.password) {
    return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
  }

  const role = String(body.role || 'SALES').toUpperCase();
  const name = String(body.name || body.username).trim();
  let employeeId: string | null = body.employeeId || null;

  if (!employeeId && (role === 'SALES' || body.createEmployee === true)) {
    const salesDept =
      (await prisma.department.findFirst({ where: { code: 'DEP-OFFC' } })) ||
      (await prisma.department.findFirst());
    if (!salesDept) {
      return NextResponse.json({ error: 'No Department found to link Employee' }, { status: 400 });
    }
    const empCode = `SLS-${Math.floor(1000 + Math.random() * 9000)}`;
    const emp = await prisma.employee.create({
      data: {
        employeeCode: empCode,
        name,
        departmentId: salesDept.id,
        designation: body.designation || 'Commercial Sales Executive',
        phone: String(body.phone || '').trim() || 'Not provided',
        isActive: true,
        telephonyEnabled: true,
        assignedCategories: Array.isArray(body.assignedCategories) ? body.assignedCategories : [],
      },
    });
    employeeId = emp.id;
  }

  const newUser = await prisma.user.create({
    data: {
      name,
      username: body.username.trim(),
      password: hashPassword(body.password),
      role,
      employeeId,
    },
  });
  return NextResponse.json({
    id: newUser.id,
    name: newUser.name,
    username: newUser.username,
    role: newUser.role,
    employeeId: newUser.employeeId,
  });
}
