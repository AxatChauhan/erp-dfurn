import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession, hashPassword } from '@/lib/auth';
import {
  createLinkedEmployeeTx,
  normalizeRoleInput,
  normalizeUsername,
  sanitizeUserRecord,
  validateUserCredentialsInput,
} from '@/lib/users/user-admin';
import { normalizeCustomPermissions } from '@/lib/rbac/permissions';
import { invalidateRolePermissionCache } from '@/lib/rbac/server-access';

const USER_SELECT_WITH_EMPLOYEE = {
  id: true,
  name: true,
  username: true,
  role: true,
  employeeId: true,
  customPermissions: true,
  createdAt: true,
  employee: {
    select: {
      id: true,
      name: true,
      employeeCode: true,
      designation: true,
      phone: true,
      isActive: true,
    },
  },
} as const;

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const includeMeta = searchParams.get('includeMeta') === '1';

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: USER_SELECT_WITH_EMPLOYEE,
  });

  const safeUsers = users.map(sanitizeUserRecord);
  if (!includeMeta) {
    return NextResponse.json(safeUsers);
  }

  const unlinkedEmployees = await prisma.employee.findMany({
    where: { isActive: true, user: null },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      employeeCode: true,
      designation: true,
      phone: true,
    },
  });

  return NextResponse.json({ users: safeUsers, unlinkedEmployees });
}

export async function POST(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const validationError = validateUserCredentialsInput({
      username: body.username,
      password: body.password,
      requirePassword: true,
    });
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const username = normalizeUsername(body.username);
    const role = normalizeRoleInput(body.role);
    const name = String(body.name || username).trim();
    const rawPassword = String(body.password);

    const existingUser = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: `Username "${username}" is already in use.` },
        { status: 409 }
      );
    }

    const requestedEmployeeId =
      typeof body.employeeId === 'string' && body.employeeId.trim()
        ? body.employeeId.trim()
        : null;

    if (requestedEmployeeId) {
      const targetEmp = await prisma.employee.findUnique({
        where: { id: requestedEmployeeId },
        select: { id: true, user: { select: { id: true } } },
      });
      if (!targetEmp) {
        return NextResponse.json({ error: 'Selected employee profile was not found.' }, { status: 404 });
      }
      if (targetEmp.user) {
        return NextResponse.json(
          { error: 'Selected employee already has a user login.' },
          { status: 409 }
        );
      }
    }

    const shouldCreateEmployee =
      !requestedEmployeeId &&
      (body.createEmployee === true ||
        (body.createEmployee !== false && (role === 'SALES' || role.startsWith('LEAD_ANALYST'))));

    const created = await prisma.$transaction(async (tx) => {
      let employeeId: string | null = requestedEmployeeId;
      if (shouldCreateEmployee) {
        employeeId = await createLinkedEmployeeTx(tx, {
          name,
          role,
          designation: body.designation,
          phone: body.phone,
          assignedCategories: body.assignedCategories,
        });
      }

      const customPerms =
        role === 'SUPER_ADMIN' ? null : normalizeCustomPermissions(body.customPermissions);

      return tx.user.create({
        data: {
          name,
          username,
          password: hashPassword(rawPassword),
          role,
          employeeId,
          telephonyEnabled: role === 'SALES' || role.startsWith('LEAD_ANALYST'),
          ...(customPerms ? { customPermissions: customPerms as any } : {}),
        },
        select: USER_SELECT_WITH_EMPLOYEE,
      });
    });

    invalidateRolePermissionCache();
    return NextResponse.json(sanitizeUserRecord(created), { status: 201 });
  } catch (error: any) {
    console.error('Create user error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to create user' },
      { status: 500 }
    );
  }
}
