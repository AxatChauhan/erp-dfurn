import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import {
  CONFIGURABLE_ROLES,
  PERMISSION_MODULES,
  ROLE_LABELS,
  normalizePermissionRole,
  normalizeRolePermissionInput,
} from '@/lib/rbac/permissions';
import {
  getAllRolePermissionMapsFromDb,
  invalidateRolePermissionCache,
} from '@/lib/rbac/server-access';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  const rolePermissions = await getAllRolePermissionMapsFromDb();
  return NextResponse.json({
    modules: PERMISSION_MODULES,
    roles: CONFIGURABLE_ROLES,
    roleLabels: ROLE_LABELS,
    rolePermissions,
  });
}

export async function PUT(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ error: 'Forbidden: Super Admin access required' }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const canonicalRole = normalizePermissionRole(body.role);
    if (canonicalRole === 'SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Super Admin role retains full system access and cannot be restricted.' },
        { status: 400 }
      );
    }

    const normalized = normalizeRolePermissionInput(body.permissions, canonicalRole);
    await prisma.rolePermission.upsert({
      where: { role: canonicalRole },
      create: { role: canonicalRole, permissions: normalized },
      update: { permissions: normalized },
    });

    invalidateRolePermissionCache();
    return NextResponse.json({
      success: true,
      role: canonicalRole,
      permissions: normalized,
    });
  } catch (err: any) {
    console.error('Update role permissions error:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to save role permissions' },
      { status: 500 }
    );
  }
}
