import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedSession } from '@/lib/auth';
import { resolveUserPermissionsFromDb } from '@/lib/rbac/server-access';

export async function GET(req: Request) {
  const session = await getAuthenticatedSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const [resolved, userRecord] = await Promise.all([
    resolveUserPermissionsFromDb(session.userId, session.role),
    prisma.user
      .findUnique({
        where: { id: session.userId },
        select: {
          employeeId: true,
          employee: {
            select: {
              assignedCategories: true,
              isOnDuty: true,
              dutyStartedAt: true,
              dutyEndedAt: true,
            },
          },
        },
      })
      .catch(() => null),
  ]);

  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.userId,
      username: session.username,
      name: session.name,
      role: session.role,
      employeeId: userRecord?.employeeId ?? session.employeeId ?? null,
      assignedCategories: userRecord?.employee?.assignedCategories ?? [],
      isOnDuty: Boolean(userRecord?.employee?.isOnDuty),
      dutyStartedAt: userRecord?.employee?.dutyStartedAt?.toISOString() ?? null,
      dutyEndedAt: userRecord?.employee?.dutyEndedAt?.toISOString() ?? null,
      permissions: resolved.permissions,
    },
  });
}
