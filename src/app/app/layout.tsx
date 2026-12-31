import React, { Suspense } from 'react';
import { ShieldOff } from 'lucide-react';
import { requireMobileAppPageAccess } from '@/lib/rbac/server-access';
import { MobileAppProvider } from './MobileAppContext';
import MobileTopBar from './components/MobileTopBar';
import MobileBottomNav from './components/MobileBottomNav';
import MobileSignOutButton from './components/MobileSignOutButton';

export const instant = false;

export default async function MobileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, permissions, hasMobileAccess } = await requireMobileAppPageAccess();
  const userName = session.name || 'User';
  const role = session.role || 'USER';

  if (!hasMobileAccess) {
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
          <div className="pt-1">
            <MobileSignOutButton />
          </div>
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
