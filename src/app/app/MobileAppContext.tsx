'use client';

import React, { createContext, useContext, useMemo } from 'react';
import {
  buildEffectivePermissionMap,
  hasAnyPermission,
  hasPermission,
  type PermissionMap,
} from '@/lib/rbac/permissions';

interface MobileAppContextType {
  userId: string;
  userRole: string;
  userName: string;
  permissions: PermissionMap;
  can: (key: string) => boolean;
  canAny: (keys: string[]) => boolean;
}

const MobileAppContext = createContext<MobileAppContextType | undefined>(undefined);

export function MobileAppProvider({
  children,
  userId,
  userRole,
  userName,
  permissions,
}: {
  children: React.ReactNode;
  userId?: string;
  userRole: string;
  userName: string;
  permissions?: PermissionMap;
}) {
  const permMap = permissions || buildEffectivePermissionMap(userRole);
  const value = useMemo(
    () => ({
      userId: userId || '',
      userRole,
      userName,
      permissions: permMap,
      can: (key: string) => hasPermission(permMap, key),
      canAny: (keys: string[]) => hasAnyPermission(permMap, keys),
    }),
    [userId, userRole, userName, permMap]
  );

  return (
    <MobileAppContext.Provider value={value}>
      {children}
    </MobileAppContext.Provider>
  );
}

export function useMobileApp() {
  const context = useContext(MobileAppContext);
  if (!context) {
    throw new Error('useMobileApp must be used within a MobileAppProvider');
  }
  return context;
}
