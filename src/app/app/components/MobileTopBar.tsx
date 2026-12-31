'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CheckCheck, LogOut, Search, WifiOff } from 'lucide-react';
import { useMobileApp } from '../MobileAppContext';
import { resolveMobileAppTitle } from '../routeTitles';
import ErpGlobalSearchModal from '@/components/ErpGlobalSearchModal';
import { notifyNativeLogout } from '@/lib/mobile-native-bridge';

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  href: string | null;
  isRead: boolean;
  createdAt: string;
}

function mapHrefToApp(href: string | null): string | null {
  if (!href) return null;
  if (href.startsWith('/d2c/logistics')) return '/app/delivery';
  if (href.startsWith('/d2c/orders')) return '/app/orders';
  if (href.startsWith('/inventory')) return '/app/inventory';
  if (href.startsWith('/enquiries')) return '/app/enquiries';
  if (href.startsWith('/quotations')) return '/app/quotations';
  return '/app';
}

export default function MobileTopBar() {
  const pathname = usePathname();
  const { userName, userRole, permissions } = useMobileApp();
  const [isOnline, setIsOnline] = useState(true);
  const [bellOpen, setBellOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [alerts, setAlerts] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const loadAlerts = async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        setAlerts(data.items || []);
        setUnread(Number(data.unreadCount || 0));
      }
    } catch {
      // Ignore network errors
    }
  };

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    loadAlerts();
    const timer = setInterval(loadAlerts, 30_000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(timer);
    };
  }, []);

  const markRead = async (id?: string) => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { id } : { markAllRead: true }),
    }).catch(() => {});
    await loadAlerts();
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    notifyNativeLogout();
    window.location.href = '/login';
  };

  const title = resolveMobileAppTitle(pathname);
  const initials = userName && userName.length >= 2 ? userName.substring(0, 2).toUpperCase() : 'DF';

  return (
    <>
    <header className="sticky top-0 z-40 bg-[#FAF9F5] border-b border-gray-200/80 px-4 py-3 flex items-center justify-between shadow-2xs backdrop-blur-md">
      <Link href="/app" className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center font-bold text-xs tracking-wider shadow-xs">
          DF
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-black text-gray-900 tracking-tight">D&apos;FURN</span>
            <span className="text-[10px] uppercase font-bold tracking-widest text-[#FF7700] bg-orange-50 px-1.5 py-0.5 rounded">
              APP
            </span>
          </div>
          <span className="text-[11px] font-semibold text-gray-500 block leading-none">
            {title}
          </span>
        </div>
      </Link>

      <div className="flex items-center gap-1.5 relative">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Global App Search"
          className="p-1.5 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setBellOpen((o) => !o)}
          aria-label="App Notifications"
          className="relative p-1.5 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#FF7700] text-white text-[9px] font-bold flex items-center justify-center">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>

        {bellOpen && (
          <div className="absolute right-0 top-10 w-80 max-w-[90vw] bg-white border border-gray-200 rounded-2xl shadow-xl overflow-hidden z-50">
            <div className="px-3.5 py-2.5 bg-[#FAF8F5] border-b border-gray-200 flex items-center justify-between">
              <span className="text-xs font-bold text-black">Alerts ({unread})</span>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markRead()}
                  className="text-[11px] font-semibold text-[#FF7700] inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3 h-3" /> Mark all
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
              {alerts.length === 0 ? (
                <div className="p-5 text-center text-xs text-gray-400">No alerts yet.</div>
              ) : (
                alerts.slice(0, 12).map((a) => {
                  const target = mapHrefToApp(a.href);
                  return (
                    <div key={a.id} className={`p-3 text-xs space-y-1 ${a.isRead ? 'bg-white' : 'bg-[#FAF8F5]'}`}>
                      <div className="font-bold text-black">{a.title}</div>
                      <div className="text-gray-600 leading-snug">{a.body}</div>
                      <div className="flex items-center justify-between text-[10px] text-gray-400 pt-0.5">
                        <span>{new Date(a.createdAt).toLocaleString('en-IN')}</span>
                        {target && (
                          <Link
                            href={target}
                            onClick={() => {
                              setBellOpen(false);
                              if (!a.isRead) markRead(a.id);
                            }}
                            className="font-bold text-[#FF7700]"
                          >
                            Open →
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        <div
          className="w-7 h-7 rounded-full bg-gray-900 text-white flex items-center justify-center text-[11px] font-bold shadow-2xs"
          title={`${userName} (${userRole})`}
        >
          {initials}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {!isOnline && (
        <div className="absolute top-full inset-x-0 bg-amber-500 text-white text-[11px] font-semibold py-1 px-3 text-center flex items-center justify-center gap-1.5 shadow-xs">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline Mode · Reconnect to sync changes</span>
        </div>
      )}
    </header>
    <ErpGlobalSearchModal mode="app" open={searchOpen} onClose={() => setSearchOpen(false)} permissions={permissions} />
    </>
  );
}
