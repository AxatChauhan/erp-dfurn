import React from 'react';
import { requirePagePermission } from '@/lib/rbac/server-access';

export default async function UsersLayout({ children }: { children: React.ReactNode }) {
  await requirePagePermission('users.manage');
  return <>{children}</>;
}
