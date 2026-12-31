import { NextResponse } from 'next/server';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession, type SessionPayload } from '@/lib/auth';
import {
  ALL_PERMISSION_KEYS,
  CONFIGURABLE_ROLES,
  DEFAULT_ROLE_PERMISSIONS,
  buildEffectivePermissionMap,
  getFirstAllowedRoute,
  hasAnyPermission,
  hasPermission,
  normalizeCustomPermissions,
  normalizePermissionRole,
  type PermissionMap,
} from './permissions';

export function invalidateRolePermissionCache() {
  // Permissions resolve live from Postgres on every request to stay consistent across RSC/API chunks and serverless workers.
}

export async function getAllRolePermissionMapsFromDb(): Promise<Record<string, PermissionMap>> {
  const result: Record<string, PermissionMap> = {};
  for (const role of CONFIGURABLE_ROLES) {
    result[role] = { ...(DEFAULT_ROLE_PERMISSIONS[role] || DEFAULT_ROLE_PERMISSIONS.SALES) };
  }

  try {
    const rows = await prisma.rolePermission.findMany();
    for (const row of rows) {
      const canonical = normalizePermissionRole(row.role);
      result[canonical] = buildEffectivePermissionMap(
        canonical,
        (row.permissions as Record<string, boolean>) || null,
        null
      );
    }
  } catch {
    // Fallback to code defaults if DB is unreachable or migration pending
  }

  return result;
}

export async function resolveUserPermissionsFromDb(
  userId: string | undefined | null,
  role: string | undefined | null
): Promise<{
  role: string;
  permissions: PermissionMap;
  customOverrides: Record<string, boolean> | null;
}> {
  const canonicalRole = normalizePermissionRole(role);

  if (canonicalRole === 'SUPER_ADMIN') {
    return {
      role: canonicalRole,
      permissions: buildEffectivePermissionMap(canonicalRole, DEFAULT_ROLE_PERMISSIONS.SUPER_ADMIN, null),
      customOverrides: null,
    };
  }

  if (!userId || userId.startsWith('usr-')) {
    const roleMaps = await getAllRolePermissionMapsFromDb();
    const roleBaseline = roleMaps[canonicalRole] || DEFAULT_ROLE_PERMISSIONS[canonicalRole];
    return {
      role: canonicalRole,
      permissions: buildEffectivePermissionMap(canonicalRole, roleBaseline, null),
      customOverrides: null,
    };
  }

  const [roleMaps, userRow] = await Promise.all([
    getAllRolePermissionMapsFromDb(),
    prisma.user
      .findUnique({
        where: { id: userId },
        select: { role: true, customPermissions: true },
      })
      .catch(() => null),
  ]);

  const dbRole = userRow ? normalizePermissionRole(userRow.role) : canonicalRole;
  const rawCustom = userRow ? userRow.customPermissions : null;
  const effectiveRoleMap = roleMaps[dbRole] || DEFAULT_ROLE_PERMISSIONS[dbRole] || DEFAULT_ROLE_PERMISSIONS.SALES;
  const parsedCustom = normalizeCustomPermissions(rawCustom);
  const permissions = buildEffectivePermissionMap(dbRole, effectiveRoleMap, parsedCustom);

  return {
    role: dbRole,
    permissions,
    customOverrides: parsedCustom?.overrides || null,
  };
}

export interface AuthorizedContext {
  session: SessionPayload;
  permissions: PermissionMap;
}

export async function requireAnyPermissionApi(
  req: Request,
  keys: string[]
): Promise<{ ctx: AuthorizedContext; errorResponse?: never } | { ctx?: never; errorResponse: NextResponse }> {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return {
      errorResponse: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const resolved = await resolveUserPermissionsFromDb(session.userId, session.role);
  if (keys.length > 0 && !hasAnyPermission(resolved.permissions, keys)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden: You do not have permission for this module or action.' },
        { status: 403 }
      ),
    };
  }

  return {
    ctx: {
      session,
      permissions: resolved.permissions,
    },
  };
}

export async function requirePermissionApi(req: Request, key: string) {
  return requireAnyPermissionApi(req, [key]);
}

export async function requireAnyPagePermission(keys: string[]): Promise<AuthorizedContext> {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect('/login');
  }

  const resolved = await resolveUserPermissionsFromDb(session.userId, session.role);
  if (keys.length > 0 && !hasAnyPermission(resolved.permissions, keys)) {
    const fallback = getFirstAllowedRoute(resolved.permissions);
    redirect(fallback);
  }

  return {
    session,
    permissions: resolved.permissions,
  };
}

export async function requirePagePermission(key: string): Promise<AuthorizedContext> {
  return requireAnyPagePermission([key]);
}

export async function requireMobileAppPageAccess(): Promise<
  AuthorizedContext & { hasMobileAccess: boolean }
> {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect('/login');
  }

  const resolved = await resolveUserPermissionsFromDb(session.userId, session.role);
  return {
    session,
    permissions: resolved.permissions,
    hasMobileAccess: hasPermission(resolved.permissions, 'mobileApp.view'),
  };
}

export function sanitizePermissionMap(raw: unknown): PermissionMap {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const clean: PermissionMap = {};
  for (const key of ALL_PERMISSION_KEYS) {
    if (typeof obj[key] === 'boolean') {
      clean[key] = obj[key] as boolean;
    }
  }
  return clean;
}

export { hasPermission, hasAnyPermission };
