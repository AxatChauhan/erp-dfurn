import React, { Suspense } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { LogOut, ShieldOff } from 'lucide-react';
import { getAuthenticatedSession } from '@/lib/auth';
import { hasPermission, resolveUserPermissionsFromDb } from '@/lib/rbac/server-access';
import { MobileAppProvider } from './MobileAppContext';
import MobileTopBar from './components/MobileTopBar';
import MobileBottomNav from './components/MobileBottomNav';

export const instant = false;

async function signOutAction() {
  'use server';
  const cookieStore = await cookies();
  const clearOptions = {
    path: '/',
    maxAge: 0,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
  };
  for (const name of ['auth_token', 'user_role', 'user_name', 'user_id', 'employee_id']) {
    cookieStore.set(name, '', clearOptions);
  }
  redirect('/login');
}

export default async function MobileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect('/login');
  }

  const { permissions } = await resolveUserPermissionsFromDb(session.userId, session.role);
  const userName = session.name || 'User';
  const role = session.role || 'USER';

  if (!hasPermission(permissions, 'mobileApp.view')) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center bg-[#F4F3ED] text-slate-800 antialiased px-5 py-10">
        <div className="w-full max-w-sm bg-white border border-gray-200 rounded-2xl p-6 shadow-sm text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#EB5757] flex items-center justify-center mx-auto">
            <ShieldOff className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#FF7700]">
              D&apos;furn ERP Mobile · {role}
            </div>
            <h1 className="text-lg font-extrabold text-black tracking-tight">
              Mobile App Access Disabled
            </h1>
            <p className="text-xs text-gray-600 leading-relaxed">
              Hi {userName}, mobile app access is currently disabled for your account. Contact your Super Admin to enable the Field App Launcher permission.
            </p>
          </div>
          <form action={signOutAction} className="pt-1">
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#FF7700] hover:bg-[#e66b00] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <MobileAppProvider
      userId={session.userId}
      userRole={role}
      userName={userName}
      permissions={permissions}
    >
      <div className="h-full flex flex-col bg-[#F4F3ED] text-slate-800 antialiased">
        <MobileTopBar />
        <main className="flex-1 overflow-y-auto overscroll-contain pb-24 max-w-2xl mx-auto w-full px-3 pt-3">
          <Suspense
            fallback={
              <div className="p-8 text-center text-xs font-medium text-gray-400 animate-pulse">
                Loading D&apos;furn App...
              </div>
            }
          >
            {children}
          </Suspense>
        </main>
        <MobileBottomNav />
      </div>
    </MobileAppProvider>
  );
}
