import React from 'react';
import { requirePagePermission } from '@/lib/rbac/server-access';

export default async function HrmRegisterLayout({ children }: { children: React.ReactNode }) {
  await requirePagePermission('hrm.register');
  return <>{children}</>;
}
