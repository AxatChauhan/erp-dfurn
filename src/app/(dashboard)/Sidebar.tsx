'use client';

import {
  LayoutDashboard,
  TrendingUp,
  Layers,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  Users,
  Smartphone,
  QrCode,
  ExternalLink,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

export default function Sidebar({ userRole }: { userRole: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [mounted, setMounted] = useState(false);

  const isLeadAnalyst =
    userRole === 'LEAD_ANALYST' ||
    userRole === 'LEAD_ANALYST_TEST_1' ||
    userRole === 'LEAD_ANALYST_TEST_2' ||
    Boolean(userRole && userRole.startsWith('LEAD_ANALYST'));

  useEffect(() => {
    setMounted(true);
  }, []);

  // Clear optimistic active state whenever the route change commits
  useEffect(() => {
    setPendingPath(null);
  }, [pathname]);

  const activePath = pendingPath || pathname;
  const isSalesActive = isLeadAnalyst
    ? (activePath.includes('/leads') || activePath.includes('lead-engine'))
    : (activePath.includes('enquiries') || activePath.includes('quotations') || activePath.includes('clients') || activePath.includes('/leads') || activePath.includes('lead-engine'));
  const isHrmActive = activePath.includes('/hrm');
  const isProductsActive = activePath.includes('/products');

  // Accordion state: keep active section open by default
  const [openSection, setOpenSection] = useState<'sales' | 'hrm' | 'products' | null>(() => {
    if (isLeadAnalyst) return 'sales';
    if (pathname.includes('/hrm')) return 'hrm';
    if (pathname.includes('/products')) return 'products';
    return 'sales';
  });

  // Sync accordion with active page route
  useEffect(() => {
    if (isLeadAnalyst) {
      setOpenSection('sales');
    } else if (activePath.includes('/hrm')) {
      setOpenSection('hrm');
    } else if (activePath.includes('/products')) {
      setOpenSection('products');
    } else if (activePath.includes('enquiries') || activePath.includes('quotations') || activePath.includes('clients') || activePath.includes('/leads') || activePath.includes('lead-engine')) {
      setOpenSection('sales');
    }
  }, [activePath, isLeadAnalyst]);

  const handleNavClick = (href: string) => {
    setPendingPath(href);
    if (href.includes('/hrm')) setOpenSection('hrm');
    else if (href.includes('/products')) setOpenSection('products');
    else if (href.includes('enquiries') || href.includes('quotations') || href.includes('clients') || href.includes('/leads') || href.includes('lead-engine')) setOpenSection('sales');
  };

  return (
    /* Permanent 72px layout anchor prevents main dashboard content from reflowing/shifting */
    <div className="w-[72px] h-full flex-shrink-0 relative z-30">
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`${
          isHovered ? 'w-[256px] shadow-2xl' : 'w-[72px] shadow-xs'
        } bg-white border-r border-[#E5E7EB] flex flex-col h-full absolute top-0 left-0 bottom-0 z-30 transition-[width,box-shadow] duration-200 ease-in-out select-none overflow-hidden`}
      >
        {/* 1. COMPACT BRANDING */}
        <div className="h-14 border-b border-[#F0ECE4] flex items-center px-4 overflow-hidden shrink-0">
          <div className="w-10 h-10 bg-[#FF7700] text-white font-black text-sm rounded-xl flex items-center justify-center shrink-0">
            DF
          </div>
          {isHovered && (
            <div className="flex flex-col items-start pl-3 whitespace-nowrap overflow-hidden">
              <span className="font-extrabold text-[#000000] text-[15px] leading-tight tracking-tight">
                d&apos;furn
              </span>
              <span className="text-[11px] font-medium text-[#6B7280] leading-tight">
                Modular Systems
              </span>
            </div>
          )}
        </div>

        {/* 2. MINIMAL NAVIGATION (Scrollbar hidden cleanly; compact spacing fits standard viewports) */}
        <nav className="flex-1 py-2.5 flex flex-col gap-0.5 overflow-y-auto no-scrollbar select-none">
          {/* Dashboard (Hidden for Lead Analysts) */}
          {!isLeadAnalyst && (
            <Link
              href="/dashboard"
              prefetch={true}
              title="Dashboard"
              onMouseEnter={() => router.prefetch('/dashboard')}
              onClick={() => handleNavClick('/dashboard')}
              className="w-full flex items-center px-4 py-1 transition-colors group cursor-pointer"
            >
              <div
                className={`w-10 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  activePath === '/dashboard'
                    ? 'bg-[#000000] text-white'
                    : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                }`}
              >
                <LayoutDashboard size={18} />
              </div>
              {isHovered && (
                <span
                  className={`text-[13px] whitespace-nowrap pl-3 truncate ${
                    activePath === '/dashboard'
                      ? 'font-bold text-[#000000]'
                      : 'font-medium text-[#333333] group-hover:text-[#000000]'
                  }`}
                >
                  Dashboard
                </span>
              )}
            </Link>
          )}

          {/* SALES SECTION */}
          <div>
            <button
              type="button"
              onClick={() => setOpenSection(openSection === 'sales' ? null : 'sales')}
              title="Sales"
              className="w-full flex items-center px-4 py-1 transition-colors group cursor-pointer"
            >
              <div
                className={`w-10 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  isSalesActive
                    ? 'bg-[#FF7700] text-white'
                    : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                }`}
              >
                <TrendingUp size={18} />
              </div>
              {isHovered && (
                <div className="flex items-center justify-between flex-1 min-w-0 pl-3 pr-1">
                  <span
                    className={`text-[13px] truncate ${
                      isSalesActive
                        ? 'font-bold text-[#000000]'
                        : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                    }`}
                  >
                    Sales
                  </span>
                  {openSection === 'sales' ? (
                    <ChevronDown size={14} className="text-[#6B7280] shrink-0" />
                  ) : (
                    <ChevronRight size={14} className="text-[#9CA3AF] shrink-0" />
                  )}
                </div>
              )}
            </button>

            {isHovered && openSection === 'sales' && (
              <div className="flex flex-col mt-0.5 mb-1 pl-[56px] pr-3 gap-0.5 whitespace-nowrap">
                <Link
                  href="/lead-engine"
                  prefetch={true}
                  onMouseEnter={() => router.prefetch('/lead-engine')}
                  onClick={() => handleNavClick('/lead-engine')}
                  className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                    activePath.includes('lead-engine') || activePath.includes('/leads')
                      ? 'bg-[#000000] text-white font-semibold'
                      : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                  }`}
                >
                  <span>Leads</span>
                  {(activePath.includes('lead-engine') || activePath.includes('/leads')) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                  )}
                </Link>

                {!isLeadAnalyst && (
                  <>
                    <Link
                      href="/enquiries"
                      prefetch={true}
                      onMouseEnter={() => router.prefetch('/enquiries')}
                      onClick={() => handleNavClick('/enquiries')}
                      className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                        activePath.includes('enquiries')
                          ? 'bg-[#000000] text-white font-semibold'
                          : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                      }`}
                    >
                      <span>Enquiries</span>
                      {activePath.includes('enquiries') && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                      )}
                    </Link>
                    <Link
                      href="/quotations"
                      prefetch={true}
                      onMouseEnter={() => router.prefetch('/quotations')}
                      onClick={() => handleNavClick('/quotations')}
                      className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                        activePath.includes('quotations')
                          ? 'bg-[#000000] text-white font-semibold'
                          : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                      }`}
                    >
                      <span>Quotations</span>
                      {activePath.includes('quotations') && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                      )}
                    </Link>
                    <Link
                      href="/clients"
                      prefetch={true}
                      onMouseEnter={() => router.prefetch('/clients')}
                      onClick={() => handleNavClick('/clients')}
                      className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                        activePath.includes('clients')
                          ? 'bg-[#000000] text-white font-semibold'
                          : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                      }`}
                    >
                      <span>Clients</span>
                      {activePath.includes('clients') && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                      )}
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          {/* TEAM & HR SECTION (Hidden for Lead Analysts) */}
          {!isLeadAnalyst && (userRole === 'SUPER_ADMIN' || userRole === 'MANAGER') && (
            <div>
              <button
                type="button"
                onClick={() => setOpenSection(openSection === 'hrm' ? null : 'hrm')}
                title="Team & HR"
                className="w-full flex items-center px-4 py-1 transition-colors group cursor-pointer"
              >
                <div
                  className={`w-10 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isHrmActive
                      ? 'bg-[#000000] text-white'
                      : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                  }`}
                >
                  <Users size={18} />
                </div>
                {isHovered && (
                  <div className="flex items-center justify-between flex-1 min-w-0 pl-3 pr-1">
                    <span
                      className={`text-[13px] truncate ${
                        isHrmActive
                          ? 'font-bold text-[#000000]'
                          : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                      }`}
                    >
                      Team &amp; HR
                    </span>
                    {openSection === 'hrm' ? (
                      <ChevronDown size={14} className="text-[#6B7280] shrink-0" />
                    ) : (
                      <ChevronRight size={14} className="text-[#9CA3AF] shrink-0" />
                    )}
                  </div>
                )}
              </button>

              {isHovered && openSection === 'hrm' && (
                <div className="flex flex-col mt-0.5 mb-1 pl-[56px] pr-3 gap-0.5 whitespace-nowrap">
                  <Link
                    href="/hrm/employees"
                    prefetch={true}
                    onMouseEnter={() => router.prefetch('/hrm/employees')}
                    onClick={() => handleNavClick('/hrm/employees')}
                    className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                      activePath.includes('/hrm/employees')
                        ? 'bg-[#000000] text-white font-semibold'
                        : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                    }`}
                  >
                    <span>Employees</span>
                    {activePath.includes('/hrm/employees') && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                    )}
                  </Link>
                  <Link
                    href="/hrm/attendance"
                    prefetch={true}
                    onMouseEnter={() => router.prefetch('/hrm/attendance')}
                    onClick={() => handleNavClick('/hrm/attendance')}
                    className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                      activePath === '/hrm/attendance'
                        ? 'bg-[#000000] text-white font-semibold'
                        : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                    }`}
                  >
                    <span>Daily Attendance</span>
                    {activePath === '/hrm/attendance' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                    )}
                  </Link>
                  <Link
                    href="/hrm/attendance-register"
                    prefetch={true}
                    onMouseEnter={() => router.prefetch('/hrm/attendance-register')}
                    onClick={() => handleNavClick('/hrm/attendance-register')}
                    className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                      activePath.includes('/hrm/attendance-register')
                        ? 'bg-[#000000] text-white font-semibold'
                        : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                    }`}
                  >
                    <span>Monthly Register</span>
                    {activePath.includes('/hrm/attendance-register') && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                    )}
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* PRODUCTS SECTION (Hidden for Lead Analysts) */}
          {!isLeadAnalyst && (
            <div>
              <button
                type="button"
                onClick={() => setOpenSection(openSection === 'products' ? null : 'products')}
                title="Products"
                className="w-full flex items-center px-4 py-1 transition-colors group cursor-pointer"
              >
                <div
                  className={`w-10 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isProductsActive
                      ? 'bg-[#000000] text-white'
                      : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                  }`}
                >
                  <Layers size={18} />
                </div>
                {isHovered && (
                  <div className="flex items-center justify-between flex-1 min-w-0 pl-3 pr-1">
                    <span
                      className={`text-[13px] truncate ${
                        isProductsActive
                          ? 'font-bold text-[#000000]'
                          : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                      }`}
                    >
                      Products
                    </span>
                    {openSection === 'products' ? (
                      <ChevronDown size={14} className="text-[#6B7280] shrink-0" />
                    ) : (
                      <ChevronRight size={14} className="text-[#9CA3AF] shrink-0" />
                    )}
                  </div>
                )}
              </button>

              {isHovered && openSection === 'products' && (
                <div className="flex flex-col mt-0.5 mb-1 pl-[56px] pr-3 gap-0.5 whitespace-nowrap">
                  <Link
                    href="/products"
                    prefetch={true}
                    onMouseEnter={() => router.prefetch('/products')}
                    onClick={() => handleNavClick('/products')}
                    className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                      activePath === '/products'
                        ? 'bg-[#000000] text-white font-semibold'
                        : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                    }`}
                  >
                    <span>Catalogue</span>
                    {activePath === '/products' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                    )}
                  </Link>
                  <Link
                    href="/products/hierarchy"
                    prefetch={true}
                    onMouseEnter={() => router.prefetch('/products/hierarchy')}
                    onClick={() => handleNavClick('/products/hierarchy')}
                    className={`py-1.5 px-3 text-[12.5px] rounded-lg transition-colors flex items-center justify-between ${
                      activePath.includes('/products/hierarchy')
                        ? 'bg-[#000000] text-white font-semibold'
                        : 'text-[#525252] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
                    }`}
                  >
                    <span>Categories</span>
                    {activePath.includes('/products/hierarchy') && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF7700] shrink-0" />
                    )}
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* USERS & ACCESS (Super Admin only) */}
          {!isLeadAnalyst && userRole === 'SUPER_ADMIN' && (
            <Link
              href="/users"
              prefetch={true}
              onMouseEnter={() => router.prefetch('/users')}
              onClick={() => handleNavClick('/users')}
              title="Users & Access"
              className="w-full flex items-center px-4 py-1 transition-colors group cursor-pointer"
            >
              <div
                className={`w-10 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  activePath.includes('/users')
                    ? 'bg-[#000000] text-white'
                    : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                }`}
              >
                <ShieldCheck size={18} />
              </div>
              {isHovered && (
                <span
                  className={`text-[13px] whitespace-nowrap pl-3 truncate ${
                    activePath.includes('/users')
                      ? 'font-bold text-[#000000]'
                      : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                  }`}
                >
                  Users &amp; Access
                </span>
              )}
            </Link>
          )}
        </nav>

        {/* 3. COMPACT FIELD APP FOOTER (Hidden for Lead Analysts) */}
        {!isLeadAnalyst && (
          <div className="px-3 py-2.5 border-t border-[#F0ECE4] shrink-0">
            {isHovered ? (
              <div className="bg-[#FAF8F5] border border-[#E5E7EB] rounded-xl px-2.5 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-[#FF7700] text-white flex items-center justify-center shrink-0">
                    <Smartphone size={14} />
                  </div>
                  <span className="text-[12px] font-bold text-[#000000] truncate">
                    Field App
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="h-7 px-2 flex items-center justify-center gap-1 text-[11px] font-semibold bg-white hover:bg-[#F4F3ED] text-[#333333] border border-[#E5E7EB] rounded-md transition-colors cursor-pointer"
                    title="Show mobile QR code"
                  >
                    <QrCode size={12} className="text-[#FF7700]" />
                    <span>QR</span>
                  </button>
                  <Link
                    href="/app/enquiries"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-7 px-2 flex items-center justify-center gap-1 text-[11px] font-semibold bg-[#000000] hover:bg-[#333333] text-white rounded-md transition-colors cursor-pointer"
                    title="Open Mobile View in new tab"
                  >
                    <span>Open</span>
                    <ExternalLink size={10} />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  title="D'furn Field App (Scan QR)"
                  aria-label="D'furn Mobile App (/app/enquiries)"
                  data-href="/app/enquiries"
                  className="w-10 h-9 rounded-lg flex items-center justify-center text-[#6B7280] hover:bg-[#FAF8F5] hover:text-[#FF7700] transition-colors cursor-pointer"
                >
                  <Smartphone size={18} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* QR Code Modal (Rendered via Portal) */}
        {!isLeadAnalyst && mounted && showQrModal && createPortal(
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            onClick={() => setShowQrModal(false)}
          >
            <div 
              className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-gray-200 text-center relative animate-in fade-in zoom-in-95 duration-150"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>

              <div className="w-12 h-12 bg-orange-50 text-orange-500 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <Smartphone className="w-6 h-6 text-orange-500" />
              </div>

              <h3 className="text-base font-bold text-gray-900 mb-1">
                Open D'furn on Mobile
              </h3>
              <p className="text-xs text-gray-600 mb-4">
                Scan this QR code with your smartphone camera to access Enquiries and Quotations on the go.
              </p>

              <div className="bg-[#FAF9F5] p-4 rounded-xl border border-gray-200 inline-block mb-4 shadow-inner">
                <img
                  src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=https%3A%2F%2Foptimistic-carson-one.vercel.app%2Fapp%2Fenquiries"
                  alt="QR Code to open D'furn Mobile App"
                  width={180}
                  height={180}
                  className="w-[180px] h-[180px] mx-auto rounded"
                />
              </div>

              <div className="text-[11px] text-gray-500 mb-4 bg-gray-50 py-1.5 px-2 rounded font-mono truncate">
                https://optimistic-carson-one.vercel.app/app/enquiries
              </div>

              <div className="flex gap-2">
                <Link
                  href="/app/enquiries"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2 text-xs font-semibold bg-black hover:bg-gray-800 text-white rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Open in Tab</span>
                  <ExternalLink size={13} />
                </Link>
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="px-4 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </aside>
    </div>
  );
}
