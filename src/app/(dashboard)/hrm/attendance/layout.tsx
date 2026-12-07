import React from 'react';
import { requirePagePermission } from '@/lib/rbac/server-access';

export default async function HrmAttendanceLayout({ children }: { children: React.ReactNode }) {
  await requirePagePermission('hrm.attendance');
  return <>{children}</>;
}
