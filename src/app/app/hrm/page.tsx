import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireMobileAppPageAccess, hasPermission } from '@/lib/rbac/server-access';
import { maskEmployeeSensitiveFields } from '@/lib/hrm/employee-privacy';
import MobileHrmClient from './MobileHrmClient';

export const instant = false;

export default async function MobileHrmPage() {
  await connection();
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  const isSuperAdmin = session.role === 'SUPER_ADMIN';
  const canAttendance = hasPermission(permissions, 'hrm.attendance') || isSuperAdmin;
  const canManageEmployees = hasPermission(permissions, 'hrm.employees') || isSuperAdmin;

  if (!canAttendance && !canManageEmployees) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-gray-200 text-center space-y-2">
        <div className="text-sm font-bold text-black">HRM Access Required</div>
        <p className="text-xs text-gray-500">Ask Super Admin to enable HRM permission.</p>
      </div>
    );
  }

  const todayIso = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

  const [employees, departments] = await Promise.all([
    prisma.employee.findMany({
      where: canManageEmployees ? undefined : { isActive: true },
      include: {
        department: true,
        punches: { where: { date: todayIso }, orderBy: { occurredAt: 'asc' } },
      },
      orderBy: { employeeCode: 'asc' },
    }),
    prisma.department.findMany({ orderBy: { name: 'asc' } }),
  ]);

  const safeEmployees = employees.map((emp) => {
    const masked = maskEmployeeSensitiveFields(emp, session.role);
    return canAttendance ? masked : { ...masked, punches: [] };
  });

  return (
    <MobileHrmClient
      initialEmployees={JSON.parse(JSON.stringify(safeEmployees))}
      departments={departments}
      todayIso={todayIso}
      canAttendance={canAttendance}
      canManageEmployees={canManageEmployees}
      isSuperAdmin={isSuperAdmin}
    />
  );
}
