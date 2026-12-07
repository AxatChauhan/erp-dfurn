import React from 'react';
import { requirePagePermission } from '@/lib/rbac/server-access';

export default async function HrmEmployeesLayout({ children }: { children: React.ReactNode }) {
  await requirePagePermission('hrm.employees');
  return <>{children}</>;
}
