import React, { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import NavigationProgressBar from './NavigationProgressBar';
import { cookies } from 'next/headers';
import { verifySessionToken } from '@/lib/session';
import { resolveUserPermissionsFromDb } from '@/lib/rbac/server-access';

export const instant = false;


export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  const session = token ? await verifySessionToken(token) : null;
  if (!session) {
    redirect('/login');
  }
  const userName = session.name || cookieStore.get('user_name')?.value || 'Unknown';
  const resolvedAccess = await resolveUserPermissionsFromDb(session.userId, session.role);

  return (
    <div className="h-full flex w-full bg-[#f4f3ed]">
      <Suspense fallback={null}>
        <NavigationProgressBar />
      </Suspense>
      <Sidebar userRole={resolvedAccess.role} permissions={resolvedAccess.permissions} />

      {/* MAIN CONTENT AREA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopHeader userName={userName} />

        {/* PAGE CONTENT */}
        <main className="flex-1 overflow-y-auto overflow-x-auto overscroll-contain p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
