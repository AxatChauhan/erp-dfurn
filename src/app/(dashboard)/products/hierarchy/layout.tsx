import React from 'react';
import { requirePagePermission } from '@/lib/rbac/server-access';

export default async function ProductsHierarchyLayout({ children }: { children: React.ReactNode }) {
  await requirePagePermission('products.hierarchy');
  return <>{children}</>;
}
