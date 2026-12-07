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
import { Prisma } from '@prisma/client';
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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, username: true, role: true, employeeId: true, customPermissions: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const nextUsername =
      body.username !== undefined ? normalizeUsername(body.username) : existing.username;
    const nextPassword = body.password !== undefined ? String(body.password) : '';

    const validationError = validateUserCredentialsInput({
      username: nextUsername,
      password: nextPassword,
      requirePassword: false,
    });
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    if (nextUsername !== existing.username) {
      const conflict = await prisma.user.findFirst({
        where: {
          id: { not: id },
          username: { equals: nextUsername, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (conflict) {
        return NextResponse.json(
          { error: `Username "${nextUsername}" is already in use.` },
          { status: 409 }
        );
      }
    }

    const nextRole =
      body.role !== undefined ? normalizeRoleInput(body.role) : existing.role;
    const nextName =
      body.name !== undefined ? String(body.name).trim() || nextUsername : existing.name;

    if (existing.id === session.userId && nextRole !== 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'You cannot downgrade your own active Super Admin role.' },
        { status: 400 }
      );
    }

    let nextEmployeeId: string | null | undefined = undefined;
    if (body.employeeId !== undefined) {
      const rawEmpId =
        typeof body.employeeId === 'string' && body.employeeId.trim()
          ? body.employeeId.trim()
          : null;
      if (rawEmpId && rawEmpId !== existing.employeeId) {
        const emp = await prisma.employee.findUnique({
          where: { id: rawEmpId },
          select: { id: true, user: { select: { id: true } } },
        });
        if (!emp) {
          return NextResponse.json({ error: 'Selected employee not found.' }, { status: 404 });
        }
        if (emp.user && emp.user.id !== id) {
          return NextResponse.json(
            { error: 'Selected employee already has another user account.' },
            { status: 409 }
          );
        }
      }
      nextEmployeeId = rawEmpId;
    }

    const updated = await prisma.$transaction(async (tx) => {
      let resolvedEmployeeId = nextEmployeeId;
      if (body.createEmployee === true && !existing.employeeId && !nextEmployeeId) {
        resolvedEmployeeId = await createLinkedEmployeeTx(tx, {
          name: nextName,
          role: nextRole,
          designation: body.designation,
          phone: body.phone,
        });
      }

      let customPermissionsPatch: Record<string, any> = {};
      if (body.customPermissions !== undefined) {
        if (nextRole === 'SUPER_ADMIN' || body.customPermissions === null) {
          customPermissionsPatch = { customPermissions: Prisma.DbNull };
        } else {
          const normalizedCustom = normalizeCustomPermissions(body.customPermissions);
          customPermissionsPatch = {
            customPermissions: normalizedCustom ? (normalizedCustom as any) : Prisma.DbNull,
          };
        }
      }

      return tx.user.update({
        where: { id },
        data: {
          name: nextName,
          username: nextUsername,
          role: nextRole,
          ...(nextPassword ? { password: hashPassword(nextPassword) } : {}),
          ...(resolvedEmployeeId !== undefined ? { employeeId: resolvedEmployeeId } : {}),
          ...customPermissionsPatch,
        },
        select: USER_SELECT_WITH_EMPLOYEE,
      });
    });

    invalidateRolePermissionCache();
    return NextResponse.json(sanitizeUserRecord(updated));
  } catch (error: any) {
    console.error('Update user error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to update user' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    if (id === session.userId) {
      return NextResponse.json(
        { error: 'You cannot delete your own active Super Admin account.' },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      // Preserve enquiry audit history by reassigning enteredById to acting Super Admin
      await tx.enquiry.updateMany({
        where: { enteredById: id },
        data: { enteredById: session.userId, enteredByName: session.name },
      });
      await tx.user.delete({ where: { id } });
    });

    return NextResponse.json({ success: true, deletedId: id, username: target.username });
  } catch (error: any) {
    console.error('Delete user error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to delete user' },
      { status: 500 }
    );
  }
}
