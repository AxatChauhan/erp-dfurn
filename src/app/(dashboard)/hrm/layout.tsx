import React from 'react';
import { requireAnyPagePermission } from '@/lib/rbac/server-access';

export default async function HrmLayout({ children }: { children: React.ReactNode }) {
  await requireAnyPagePermission(['hrm.employees', 'hrm.attendance', 'hrm.register']);
  return <>{children}</>;
}
