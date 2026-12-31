'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, CheckCheck, Search } from 'lucide-react';
import LogoutButton from './LogoutButton';
import ErpGlobalSearchModal from '@/components/ErpGlobalSearchModal';

interface NotificationRow {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function TopHeader({ userName }: { userName: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  let pageTitle = 'Dashboard';
  if (pathname.includes('/lead-engine') || pathname.includes('/leads')) pageTitle = 'Sales · Autonomous Lead Engine';
  if (pathname.includes('/enquiries')) pageTitle = 'Enquiries Pipeline';
  if (pathname.includes('/quotations')) pageTitle = 'Quotations';
  if (pathname.includes('/job-orders')) pageTitle = 'Production Job Orders';
  if (pathname.includes('/clients')) pageTitle = 'Clients Directory';
  if (pathname.includes('/inventory')) pageTitle = 'Main Inventory & Raw Materials';
  if (pathname.startsWith('/d2c/analytics')) pageTitle = 'D2C Site Analytics & Retention';
  else if (pathname.startsWith('/d2c')) pageTitle = 'D2C Storefront Control';
  if (pathname.includes('/hrm/employees')) pageTitle = 'HRM: Employees Directory';
  if (pathname.includes('/hrm/attendance-register')) pageTitle = 'HRM: Muster Roll Register';
  if (pathname.includes('/hrm/attendance')) pageTitle = 'HRM: Daily Shop-Floor Attendance';
  if (pathname === '/hrm') pageTitle = 'HRM & Factory';
  if (pathname.includes('/users')) pageTitle = 'System Administration';

  const loadNotifications = async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        setItems(data.items || []);
        setUnreadCount(Number(data.unreadCount || 0));
      }
    } catch {
      // Ignore network polling noise
    }
  };

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 30_000);
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const markRead = async (id?: string) => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(id ? { id } : { markAllRead: true }),
    });
    await loadNotifications();
  };

  const userInitials = userName && userName.length >= 2 ? userName.substring(0, 2).toUpperCase() : 'SA';

  return (
    <header className="h-[72px] flex items-center justify-between px-8 bg-[#f4f3ed] flex-shrink-0 border-b border-gray-200/50 relative z-20">
      <h1 className="text-[22px] font-bold text-gray-900 tracking-tight">{pageTitle}</h1>

      <div className="flex items-center gap-3 relative">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="h-10 px-3 rounded-full bg-white border border-[#E5DFD3] hover:border-[#000000] text-[12.5px] text-[#6B7280] flex items-center gap-2 transition-colors cursor-pointer"
          title="Quick Search (Ctrl+K)"
        >
          <Search size={14} className="text-[#333333]" />
          <span className="hidden sm:inline">Search ERP...</span>
          <kbd className="hidden md:inline text-[10px] font-mono bg-[#FAF8F5] border border-[#E5DFD3] px-1.5 py-0.5 rounded text-[#333333]">
            Ctrl K
          </kbd>
        </button>

        <ErpGlobalSearchModal mode="desktop" open={searchOpen} onClose={() => setSearchOpen(false)} />

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="Notifications"
          className="relative w-10 h-10 rounded-full bg-white border border-[#E5DFD3] flex items-center justify-center text-[#333333] hover:border-[#000000] transition-colors cursor-pointer"
        >
          <Bell size={17} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF7700] text-white text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 top-12 w-96 max-w-[90vw] bg-white border border-[#D8D3CB] rounded-2xl shadow-xl overflow-hidden z-50">
            <div className="px-4 py-3 bg-[#FAF8F5] border-b border-[#E5DFD3] flex items-center justify-between">
              <span className="text-[13px] font-bold text-[#000000]">
                Alerts & Order Arrivals ({unreadCount})
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markRead()}
                  className="text-[11.5px] font-semibold text-[#FF7700] inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck size={13} />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto divide-y divide-[#F0ECE4]">
              {items.length === 0 ? (
                <p className="p-6 text-center text-[12.5px] text-[#6B7280]">No alerts yet.</p>
              ) : (
                items.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 text-[12.5px] space-y-1 ${n.isRead ? 'bg-white' : 'bg-[#FAF8F5]'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-[#000000]">{n.title}</span>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#FF7700] shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-[#4B5563] leading-snug">{n.body}</p>
                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#6B7280]">
                      <span>{new Date(n.createdAt).toLocaleString('en-IN')}</span>
                      <div className="flex items-center gap-2">
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => markRead(n.id)}
                            className="underline cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                        {n.href && (
                          <Link
                            href={n.href}
                            onClick={() => {
                              setOpen(false);
                              if (!n.isRead) markRead(n.id);
                            }}
                            className="font-semibold text-[#FF7700]"
                          >
                            Open →
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        <div className="w-10 h-10 bg-gray-900 rounded-full text-white flex items-center justify-center text-sm font-bold shadow-sm ring-2 ring-white cursor-pointer hover:bg-gray-800 transition-colors">
          {userInitials === 'AD' ? 'SA' : userInitials}
        </div>
        <LogoutButton />
      </div>
    </header>
  );
}
