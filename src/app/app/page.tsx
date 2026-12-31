import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hasAnyPermission, requireMobileAppPageAccess } from '@/lib/rbac/server-access';
import MobileHomeClient from './MobileHomeClient';

export const instant = false;

export default async function MobileAppHomePage() {
  await connection();
  const { session, permissions: perms, hasMobileAccess } = await requireMobileAppPageAccess();
  if (!hasMobileAccess) {
    return null;
  }

  const todayIso = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const canSeeBroadcastAlerts = hasAnyPermission(perms, ['inventory.view', 'd2c.view', 'd2c.orders']);

  const [
    openEnquiries,
    pendingApprovalQuotes,
    activeJobs,
    activeDeliveries,
    todayDeliveries,
    activeD2cOrders,
    rawMaterialsCount,
    todayAttendanceCount,
    unreadAlerts,
  ] = await Promise.all([
    perms['enquiries.view'] ? prisma.enquiry.count({ where: { outcome: 'Open' } }).catch(() => 0) : Promise.resolve(0),
    perms['quotations.view']
      ? prisma.quotation.count({ where: { status: { in: ['Admin Approval Required', 'Verification Required'] } } }).catch(() => 0)
      : Promise.resolve(0),
    perms['jobOrders.view'] || perms['d2c.orders']
      ? prisma.jobOrder.count({ where: { status: { in: ['Planned', 'In Progress'] } } }).catch(() => 0)
      : Promise.resolve(0),
    hasAnyPermission(perms, ['d2c.view', 'd2c.logistics', 'd2c.orders'])
      ? prisma.d2cOrder.count({ where: { status: { in: ['confirmed', 'in_production', 'ready_to_ship', 'out_for_installation'] } } }).catch(() => 0)
      : Promise.resolve(0),
    hasAnyPermission(perms, ['d2c.view', 'd2c.logistics', 'd2c.orders'])
      ? prisma.d2cOrder.count({ where: { installDate: todayIso, status: { notIn: ['installed', 'cancelled'] } } }).catch(() => 0)
      : Promise.resolve(0),
    perms['d2c.orders'] || perms['d2c.view']
      ? prisma.d2cOrder.count({ where: { status: { notIn: ['cancelled'] } } }).catch(() => 0)
      : Promise.resolve(0),
    hasAnyPermission(perms, ['inventory.view', 'd2c.inventory'])
      ? prisma.rawMaterial.count({ where: { isActive: true } }).catch(() => 0)
      : Promise.resolve(0),
    hasAnyPermission(perms, ['hrm.attendance', 'hrm.employees'])
      ? prisma.attendancePunch.count({ where: { date: todayIso, type: 'In' } }).catch(() => 0)
      : Promise.resolve(0),
    prisma.erpInAppNotification.findMany({
      where: canSeeBroadcastAlerts
        ? { isRead: false, OR: [{ userId: session.userId }, { userId: null }] }
        : { isRead: false, userId: session.userId },
      take: 6,
      orderBy: { createdAt: 'desc' },
    }).catch(() => []),
  ]);

  return (
    <MobileHomeClient
      userName={session.name || 'User'}
      userRole={session.role}
      stats={{
        openEnquiries,
        pendingApprovalQuotes,
        activeJobs,
        activeDeliveries,
        todayDeliveries,
        activeD2cOrders,
        rawMaterialsCount,
        todayAttendanceCount,
      }}
      unreadAlerts={JSON.parse(JSON.stringify(unreadAlerts))}
    />
  );
}
