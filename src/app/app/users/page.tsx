import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, getAllRolePermissionMapsFromDb } from '@/lib/rbac/server-access';
import { sanitizeUserRecord } from '@/lib/users/user-admin';
import MobileUsersClient from './MobileUsersClient';

export const instant = false;

export default async function MobileUsersPage() {
  await connection();
  const { session, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  if (session.role !== 'SUPER_ADMIN') {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">Super Admin Access Required</div>
        <p className="text-xs text-gray-500">Only Super Admin can manage user logins and permissions.</p>
      </div>
    );
  }

  const [users, rolePermissions] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        employeeId: true,
        customPermissions: true,
        createdAt: true,
      },
    }),
    getAllRolePermissionMapsFromDb(),
  ]);

  return (
    <MobileUsersClient
      initialUsers={JSON.parse(JSON.stringify(users.map(sanitizeUserRecord)))}
      initialRolePerms={rolePermissions}
      currentUserId={session.userId}
    />
  );
}
