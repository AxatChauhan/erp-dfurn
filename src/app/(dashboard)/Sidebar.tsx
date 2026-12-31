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
  Target,
  ClipboardList,
  FileText,
  Building2,
  UserCheck,
  CalendarCheck,
  CalendarDays,
  Package,
  GitBranch,
  Store,
  BarChart3,
  ShoppingBag,
  BookOpen,
  Boxes,
  TicketPercent,
  Truck,
  LifeBuoy,
  Sliders,
  Workflow,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  buildEffectivePermissionMap,
  hasPermission,
  type PermissionMap,
} from '@/lib/rbac/permissions';

function SidebarDivider({ expanded }: { expanded: boolean }) {
  return (
    <div className="my-1.5 px-4 shrink-0" aria-hidden="true">
      <div
        className={`h-px bg-[#EAE5DC] transition-all duration-200 ${
          expanded ? 'w-full' : 'w-7 mx-auto'
        }`}
      />
    </div>
  );
}

function SubNavLink({
  href,
  label,
  icon: Icon,
  active,
  expanded,
  onPrefetch,
  onSelect,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  expanded: boolean;
  onPrefetch: () => void;
  onSelect: () => void;
}) {
  if (!expanded) {
    return (
      <Link
        href={href}
        prefetch={true}
        title={label}
        aria-label={label}
        onMouseEnter={onPrefetch}
        onClick={onSelect}
        className="w-full h-9 flex items-center justify-center shrink-0"
      >
        <div
          className={`relative w-9 h-8 rounded-lg flex items-center justify-center transition-colors ${
            active
              ? 'bg-[#000000] text-white'
              : 'text-[#6B7280] hover:bg-[#FAF8F5] hover:text-[#000000]'
          }`}
        >
          <Icon size={16} />
          {active && (
            <span className="absolute -right-0.5 -top-0.5 w-2 h-2 rounded-full bg-[#FF7700] ring-2 ring-white" />
          )}
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      prefetch={true}
      onMouseEnter={onPrefetch}
      onClick={onSelect}
      className={`h-9 pl-3 pr-3 ml-[38px] mr-3 rounded-lg transition-colors flex items-center justify-between gap-2 whitespace-nowrap shrink-0 relative ${
        active
          ? 'bg-[#000000] text-white font-semibold'
          : 'text-[#4B5563] font-medium hover:bg-[#FAF8F5] hover:text-[#000000]'
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <Icon size={15} className="shrink-0" />
        <span className="text-[13.5px] leading-none truncate">{label}</span>
      </span>
      {active && <span className="w-2 h-2 rounded-full bg-[#FF7700] shrink-0" />}
    </Link>
  );
}

export default function Sidebar({
  userRole,
  permissions,
}: {
  userRole: string;
  permissions?: PermissionMap;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const permMap = permissions || buildEffectivePermissionMap(userRole);
  const canDashboard = hasPermission(permMap, 'dashboard.view');
  const canLeads = hasPermission(permMap, 'leads.view');
  const canEnquiries = hasPermission(permMap, 'enquiries.view');
  const canQuotations = hasPermission(permMap, 'quotations.view');
  const canJobOrders = hasPermission(permMap, 'jobOrders.view');
  const canClients = hasPermission(permMap, 'clients.view');
  const canSalesAny = canLeads || canEnquiries || canQuotations || canJobOrders || canClients;
  const canHrmEmployees = hasPermission(permMap, 'hrm.employees');
  const canHrmAttendance = hasPermission(permMap, 'hrm.attendance');
  const canHrmRegister = hasPermission(permMap, 'hrm.register');
  const canHrmAny = canHrmEmployees || canHrmAttendance || canHrmRegister;
  const canProductsCat = hasPermission(permMap, 'products.catalogue');
  const canProductsHier = hasPermission(permMap, 'products.hierarchy');
  const canProductsProcesses = hasPermission(permMap, 'products.processes');
  const canInventoryView = hasPermission(permMap, 'inventory.view');
  const canProductsAny = canProductsCat || canProductsHier || canProductsProcesses || canInventoryView;
  const canD2cView = hasPermission(permMap, 'd2c.view');
  const canD2cCatalog = hasPermission(permMap, 'd2c.catalog');
  const canD2cInventory = hasPermission(permMap, 'd2c.inventory');
  const canD2cOrders = hasPermission(permMap, 'd2c.orders');
  const canD2cCoupons =
    hasPermission(permMap, 'd2c.coupons') || hasPermission(permMap, 'd2c.promotions');
  const canD2cSets =
    hasPermission(permMap, 'd2c.sets') || hasPermission(permMap, 'd2c.promotions');
  const canD2cLogistics = hasPermission(permMap, 'd2c.logistics');
  const canD2cSupport = hasPermission(permMap, 'd2c.support');
  const canD2cCms = hasPermission(permMap, 'd2c.cms');
  const canD2cAny =
    canD2cView ||
    canD2cCatalog ||
    canD2cInventory ||
    canD2cOrders ||
    canD2cCoupons ||
    canD2cSets ||
    canD2cLogistics ||
    canD2cSupport ||
    canD2cCms;
  const canUsers = hasPermission(permMap, 'users.manage');
  const canMobileApp = hasPermission(permMap, 'mobileApp.view');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!showQrModal || typeof window === 'undefined') return;
    const targetUrl = `${window.location.origin}/download-app`;
    QRCode.toDataURL(targetUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#000000', light: '#FAF9F5' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(null));
  }, [showQrModal]);

  // Clear optimistic active state whenever the route change commits
  useEffect(() => {
    setPendingPath(null);
  }, [pathname]);

  const activePath = pendingPath || pathname;
  const isSalesActive =
    activePath.includes('enquiries') ||
    activePath.includes('quotations') ||
    activePath.includes('job-orders') ||
    activePath.includes('clients') ||
    activePath.includes('/leads') ||
    activePath.includes('lead-engine');
  const isHrmActive = activePath.includes('/hrm');
  const isProductsActive = activePath.includes('/products') || activePath.startsWith('/inventory');
  const isD2cActive = activePath === '/d2c' || activePath.startsWith('/d2c/');

  // Accordion state: keep active section open by default
  const [openSection, setOpenSection] = useState<'sales' | 'hrm' | 'products' | 'd2c' | null>(() => {
    if ((pathname === '/d2c' || pathname.startsWith('/d2c/')) && canD2cAny) return 'd2c';
    if (pathname.includes('/hrm') && canHrmAny) return 'hrm';
    if ((pathname.includes('/products') || pathname.startsWith('/inventory')) && canProductsAny) return 'products';
    if (canSalesAny) return 'sales';
    if (canHrmAny) return 'hrm';
    if (canProductsAny) return 'products';
    if (canD2cAny) return 'd2c';
    return null;
  });

  // Sync accordion with active page route
  useEffect(() => {
    if ((activePath === '/d2c' || activePath.startsWith('/d2c/')) && canD2cAny) {
      setOpenSection('d2c');
    } else if (activePath.includes('/hrm') && canHrmAny) {
      setOpenSection('hrm');
    } else if ((activePath.includes('/products') || activePath.startsWith('/inventory')) && canProductsAny) {
      setOpenSection('products');
    } else if (
      canSalesAny &&
      (activePath.includes('enquiries') ||
        activePath.includes('quotations') ||
        activePath.includes('job-orders') ||
        activePath.includes('clients') ||
        activePath.includes('/leads') ||
        activePath.includes('lead-engine'))
    ) {
      setOpenSection('sales');
    }
  }, [activePath, canD2cAny, canHrmAny, canProductsAny, canSalesAny]);

  const handleNavClick = (href: string) => {
    setPendingPath(href);
    if (href === '/d2c' || href.startsWith('/d2c/')) setOpenSection('d2c');
    else if (href.includes('/hrm')) setOpenSection('hrm');
    else if (href.includes('/products') || href.startsWith('/inventory')) setOpenSection('products');
    else if (href.includes('enquiries') || href.includes('quotations') || href.includes('job-orders') || href.includes('clients') || href.includes('/leads') || href.includes('lead-engine')) setOpenSection('sales');
  };

  return (
    /* Permanent 72px layout anchor prevents main dashboard content from reflowing/shifting */
    <div className="w-[72px] h-full flex-shrink-0 relative z-30">
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`${
          isHovered ? 'w-[280px] shadow-2xl' : 'w-[72px] shadow-xs'
        } bg-white border-r border-[#E5E7EB] flex flex-col h-full absolute top-0 left-0 bottom-0 z-30 transition-[width,box-shadow] duration-200 ease-in-out select-none overflow-hidden`}
      >
        {/* 1. BRANDING HEADER (72px height aligns flush with TopHeader) */}
        <div className="h-[72px] border-b border-gray-200/70 flex items-center px-4 overflow-hidden shrink-0">
          <div className="w-10 h-10 bg-[#FF7700] text-white font-black text-[15px] rounded-xl flex items-center justify-center shrink-0">
            DF
          </div>
          {isHovered && (
            <div className="flex flex-col items-start pl-3.5 whitespace-nowrap overflow-hidden">
              <span className="font-extrabold text-[#000000] text-[16px] leading-tight tracking-tight">
                d&apos;furn
              </span>
              <span className="text-[11.5px] font-medium text-[#6B7280] leading-tight">
                Modular Systems
              </span>
            </div>
          )}
        </div>

        {/* 2. NAVIGATION (Locked Y-positions & hairline separators between modules) */}
        <nav className="flex-1 py-3 flex flex-col gap-1 overflow-y-auto no-scrollbar select-none">
          {/* Dashboard */}
          {canDashboard && (
            <>
              <Link
                href="/dashboard"
                prefetch={true}
                title="Dashboard"
                onMouseEnter={() => router.prefetch('/dashboard')}
                onClick={() => handleNavClick('/dashboard')}
                className="w-full h-11 flex items-center px-4 transition-colors group cursor-pointer shrink-0"
              >
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    activePath === '/dashboard'
                      ? 'bg-[#000000] text-white'
                      : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                  }`}
                >
                  <LayoutDashboard size={19} />
                </div>
                {isHovered && (
                  <span
                    className={`text-[14.5px] whitespace-nowrap pl-3.5 truncate ${
                      activePath === '/dashboard'
                        ? 'font-bold text-[#000000]'
                        : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                    }`}
                  >
                    Dashboard
                  </span>
                )}
              </Link>
              {(canSalesAny || canHrmAny || canProductsAny || canUsers) && (
                <SidebarDivider expanded={isHovered} />
              )}
            </>
          )}

          {/* SALES SECTION */}
          {canSalesAny && (
            <>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'sales' ? null : 'sales')}
                  title="Sales"
                  className="w-full h-11 flex items-center px-4 transition-colors group cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isSalesActive
                        ? 'bg-[#FF7700] text-white'
                        : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                    }`}
                  >
                    <TrendingUp size={19} />
                  </div>
                  {isHovered && (
                    <div className="flex items-center justify-between flex-1 min-w-0 pl-3.5 pr-1">
                      <span
                        className={`text-[14.5px] truncate ${
                          isSalesActive
                            ? 'font-bold text-[#000000]'
                            : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                        }`}
                      >
                        Sales
                      </span>
                      {openSection === 'sales' ? (
                        <ChevronDown size={15} className="text-[#6B7280] shrink-0" />
                      ) : (
                        <ChevronRight size={15} className="text-[#9CA3AF] shrink-0" />
                      )}
                    </div>
                  )}
                </button>

                {openSection === 'sales' && (
                  <div
                    className={`flex flex-col mt-1 mb-1 gap-1 relative ${
                      isHovered
                        ? "before:content-[''] before:absolute before:left-[34px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-[#E5DFD3]"
                        : ''
                    }`}
                  >
                    {canLeads && (
                      <SubNavLink
                        href="/lead-engine"
                        label="Leads"
                        icon={Target}
                        active={activePath.includes('lead-engine') || activePath.includes('/leads')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/lead-engine')}
                        onSelect={() => handleNavClick('/lead-engine')}
                      />
                    )}
                    {canEnquiries && (
                      <SubNavLink
                        href="/enquiries"
                        label="Enquiries"
                        icon={ClipboardList}
                        active={activePath.includes('enquiries')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/enquiries')}
                        onSelect={() => handleNavClick('/enquiries')}
                      />
                    )}
                    {canQuotations && (
                      <SubNavLink
                        href="/quotations"
                        label="Quotations"
                        icon={FileText}
                        active={activePath.includes('quotations')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/quotations')}
                        onSelect={() => handleNavClick('/quotations')}
                      />
                    )}
                    {canJobOrders && (
                      <SubNavLink
                        href="/job-orders"
                        label="Job Orders"
                        icon={Wrench}
                        active={activePath.includes('job-orders')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/job-orders')}
                        onSelect={() => handleNavClick('/job-orders')}
                      />
                    )}
                    {canClients && (
                      <SubNavLink
                        href="/clients"
                        label="Clients"
                        icon={Building2}
                        active={activePath.includes('clients')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/clients')}
                        onSelect={() => handleNavClick('/clients')}
                      />
                    )}
                  </div>
                )}
              </div>
              {(canHrmAny || canProductsAny || canUsers) && <SidebarDivider expanded={isHovered} />}
            </>
          )}

          {/* TEAM & HR SECTION */}
          {canHrmAny && (
            <>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'hrm' ? null : 'hrm')}
                  title="Team & HR"
                  className="w-full h-11 flex items-center px-4 transition-colors group cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isHrmActive
                        ? 'bg-[#000000] text-white'
                        : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                    }`}
                  >
                    <Users size={19} />
                  </div>
                  {isHovered && (
                    <div className="flex items-center justify-between flex-1 min-w-0 pl-3.5 pr-1">
                      <span
                        className={`text-[14.5px] truncate ${
                          isHrmActive
                            ? 'font-bold text-[#000000]'
                            : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                        }`}
                      >
                        Team &amp; HR
                      </span>
                      {openSection === 'hrm' ? (
                        <ChevronDown size={15} className="text-[#6B7280] shrink-0" />
                      ) : (
                        <ChevronRight size={15} className="text-[#9CA3AF] shrink-0" />
                      )}
                    </div>
                  )}
                </button>

                {openSection === 'hrm' && (
                  <div
                    className={`flex flex-col mt-1 mb-1 gap-1 relative ${
                      isHovered
                        ? "before:content-[''] before:absolute before:left-[34px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-[#E5DFD3]"
                        : ''
                    }`}
                  >
                    {canHrmEmployees && (
                      <SubNavLink
                        href="/hrm/employees"
                        label="Employees"
                        icon={UserCheck}
                        active={activePath.includes('/hrm/employees')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/hrm/employees')}
                        onSelect={() => handleNavClick('/hrm/employees')}
                      />
                    )}
                    {canHrmAttendance && (
                      <SubNavLink
                        href="/hrm/attendance"
                        label="Daily Attendance"
                        icon={CalendarCheck}
                        active={activePath === '/hrm/attendance'}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/hrm/attendance')}
                        onSelect={() => handleNavClick('/hrm/attendance')}
                      />
                    )}
                    {canHrmRegister && (
                      <SubNavLink
                        href="/hrm/attendance-register"
                        label="Monthly Register"
                        icon={CalendarDays}
                        active={activePath.includes('/hrm/attendance-register')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/hrm/attendance-register')}
                        onSelect={() => handleNavClick('/hrm/attendance-register')}
                      />
                    )}
                  </div>
                )}
              </div>
              {(canProductsAny || canUsers) && <SidebarDivider expanded={isHovered} />}
            </>
          )}

          {/* PRODUCTS SECTION */}
          {canProductsAny && (
            <>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'products' ? null : 'products')}
                  title="Products"
                  className="w-full h-11 flex items-center px-4 transition-colors group cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isProductsActive
                        ? 'bg-[#000000] text-white'
                        : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                    }`}
                  >
                    <Layers size={19} />
                  </div>
                  {isHovered && (
                    <div className="flex items-center justify-between flex-1 min-w-0 pl-3.5 pr-1">
                      <span
                        className={`text-[14.5px] truncate ${
                          isProductsActive
                            ? 'font-bold text-[#000000]'
                            : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                        }`}
                      >
                        Products
                      </span>
                      {openSection === 'products' ? (
                        <ChevronDown size={15} className="text-[#6B7280] shrink-0" />
                      ) : (
                        <ChevronRight size={15} className="text-[#9CA3AF] shrink-0" />
                      )}
                    </div>
                  )}
                </button>

                {openSection === 'products' && (
                  <div
                    className={`flex flex-col mt-1 mb-1 gap-1 relative ${
                      isHovered
                        ? "before:content-[''] before:absolute before:left-[34px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-[#E5DFD3]"
                        : ''
                    }`}
                  >
                    {canProductsCat && (
                      <SubNavLink
                        href="/products"
                        label="Catalogue"
                        icon={Package}
                        active={activePath === '/products'}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/products')}
                        onSelect={() => handleNavClick('/products')}
                      />
                    )}
                    {canProductsHier && (
                      <SubNavLink
                        href="/products/hierarchy"
                        label="Categories"
                        icon={GitBranch}
                        active={activePath.includes('/products/hierarchy')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/products/hierarchy')}
                        onSelect={() => handleNavClick('/products/hierarchy')}
                      />
                    )}
                    {canProductsProcesses && (
                      <SubNavLink
                        href="/products/processes"
                        label="Processes"
                        icon={Workflow}
                        active={activePath.startsWith('/products/processes')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/products/processes')}
                        onSelect={() => handleNavClick('/products/processes')}
                      />
                    )}
                    {canInventoryView && (
                      <SubNavLink
                        href="/inventory"
                        label="Raw Material Inventory"
                        icon={Boxes}
                        active={activePath.startsWith('/inventory')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/inventory')}
                        onSelect={() => handleNavClick('/inventory')}
                      />
                    )}
                  </div>
                )}
              </div>
              {(canD2cAny || canUsers) && <SidebarDivider expanded={isHovered} />}
            </>
          )}

          {/* D2C STOREFRONT ADMIN SECTION */}
          {canD2cAny && (
            <>
              <div className="shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'd2c' ? null : 'd2c')}
                  title="D2C Storefront"
                  className="w-full h-11 flex items-center px-4 transition-colors group cursor-pointer"
                >
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isD2cActive
                        ? 'bg-[#000000] text-white'
                        : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                    }`}
                  >
                    <Store size={19} />
                  </div>
                  {isHovered && (
                    <div className="flex items-center justify-between flex-1 min-w-0 pl-3.5 pr-1">
                      <span
                        className={`text-[14.5px] truncate ${
                          isD2cActive
                            ? 'font-bold text-[#000000]'
                            : 'font-semibold text-[#333333] group-hover:text-[#000000]'
                        }`}
                      >
                        D2C Storefront
                      </span>
                      {openSection === 'd2c' ? (
                        <ChevronDown size={15} className="text-[#6B7280] shrink-0" />
                      ) : (
                        <ChevronRight size={15} className="text-[#9CA3AF] shrink-0" />
                      )}
                    </div>
                  )}
                </button>

                {openSection === 'd2c' && (
                  <div
                    className={`flex flex-col mt-1 mb-1 gap-1 relative ${
                      isHovered
                        ? "before:content-[''] before:absolute before:left-[34px] before:top-1.5 before:bottom-1.5 before:w-px before:bg-[#E5DFD3]"
                        : ''
                    }`}
                  >
                    {canD2cView && (
                      <SubNavLink
                        href="/d2c"
                        label="D2C Overview"
                        icon={Store}
                        active={activePath === '/d2c'}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c')}
                        onSelect={() => handleNavClick('/d2c')}
                      />
                    )}
                    {canD2cView && (
                      <SubNavLink
                        href="/d2c/analytics"
                        label="Site Analytics"
                        icon={BarChart3}
                        active={activePath.startsWith('/d2c/analytics')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/analytics')}
                        onSelect={() => handleNavClick('/d2c/analytics')}
                      />
                    )}
                    {(canD2cView || canD2cCatalog) && (
                      <SubNavLink
                        href="/d2c/products"
                        label="D2C Products"
                        icon={Package}
                        active={activePath.startsWith('/d2c/products') || activePath.startsWith('/d2c/categories')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/products')}
                        onSelect={() => handleNavClick('/d2c/products')}
                      />
                    )}
                    {(canD2cView || canD2cCatalog) && (
                      <SubNavLink
                        href="/d2c/catalogues"
                        label="Fabric Books"
                        icon={BookOpen}
                        active={activePath.startsWith('/d2c/catalogues')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/catalogues')}
                        onSelect={() => handleNavClick('/d2c/catalogues')}
                      />
                    )}
                    {(canD2cView || canD2cInventory) && (
                      <SubNavLink
                        href="/d2c/inventory"
                        label="FG Inventory"
                        icon={Boxes}
                        active={activePath.startsWith('/d2c/inventory')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/inventory')}
                        onSelect={() => handleNavClick('/d2c/inventory')}
                      />
                    )}
                    {(canD2cView || canD2cOrders) && (
                      <SubNavLink
                        href="/d2c/orders"
                        label="D2C Orders"
                        icon={ShoppingBag}
                        active={activePath.startsWith('/d2c/orders')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/orders')}
                        onSelect={() => handleNavClick('/d2c/orders')}
                      />
                    )}
                    {(canD2cView || canD2cCoupons) && (
                      <SubNavLink
                        href="/d2c/coupons"
                        label="Coupons"
                        icon={TicketPercent}
                        active={activePath.startsWith('/d2c/coupons') || activePath.startsWith('/d2c/promotions')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/coupons')}
                        onSelect={() => handleNavClick('/d2c/coupons')}
                      />
                    )}
                    {(canD2cView || canD2cSets) && (
                      <SubNavLink
                        href="/d2c/sets"
                        label="Room Sets"
                        icon={Layers}
                        active={activePath.startsWith('/d2c/sets')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/sets')}
                        onSelect={() => handleNavClick('/d2c/sets')}
                      />
                    )}
                    {(canD2cView || canD2cLogistics) && (
                      <SubNavLink
                        href="/d2c/logistics"
                        label="Delivery & Crew"
                        icon={Truck}
                        active={activePath.startsWith('/d2c/logistics')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/logistics')}
                        onSelect={() => handleNavClick('/d2c/logistics')}
                      />
                    )}
                    {(canD2cView || canD2cSupport) && (
                      <SubNavLink
                        href="/d2c/support"
                        label="Support & DPDP"
                        icon={LifeBuoy}
                        active={activePath.startsWith('/d2c/support')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/support')}
                        onSelect={() => handleNavClick('/d2c/support')}
                      />
                    )}
                    {(canD2cView || canD2cCms) && (
                      <SubNavLink
                        href="/d2c/cms"
                        label="CMS & Settings"
                        icon={Sliders}
                        active={activePath.startsWith('/d2c/cms')}
                        expanded={isHovered}
                        onPrefetch={() => router.prefetch('/d2c/cms')}
                        onSelect={() => handleNavClick('/d2c/cms')}
                      />
                    )}
                  </div>
                )}
              </div>
              {canUsers && <SidebarDivider expanded={isHovered} />}
            </>
          )}

          {/* USERS & ACCESS */}
          {canUsers && (
            <Link
              href="/users"
              prefetch={true}
              onMouseEnter={() => router.prefetch('/users')}
              onClick={() => handleNavClick('/users')}
              title="Users & Access"
              className="w-full h-11 flex items-center px-4 transition-colors group cursor-pointer shrink-0"
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  activePath.includes('/users')
                    ? 'bg-[#000000] text-white'
                    : 'text-[#6B7280] group-hover:bg-[#FAF8F5] group-hover:text-[#000000]'
                }`}
              >
                <ShieldCheck size={19} />
              </div>
              {isHovered && (
                <span
                  className={`text-[14.5px] whitespace-nowrap pl-3.5 truncate ${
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

        {/* 3. COMPACT MOBILE ERP APP FOOTER */}
        {canMobileApp && (
          <div className="h-[60px] px-3 border-t border-[#F0ECE4] shrink-0 flex items-center">
            {isHovered ? (
              <div className="w-full bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl px-2.5 py-2 flex items-center justify-between gap-2">
                <Link
                  href="/download-app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 min-w-0 group"
                  title="Download D'furn Mobile ERP App (.apk)"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#FF7700] text-white flex items-center justify-center shrink-0">
                    <Smartphone size={14} />
                  </div>
                  <span className="text-[13px] font-bold text-[#000000] group-hover:text-[#FF7700] transition-colors whitespace-nowrap">
                    Mobile App
                  </span>
                </Link>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="h-7 px-2.5 flex items-center justify-center gap-1 text-[11.5px] font-semibold bg-white hover:bg-[#F4F3ED] text-[#333333] border border-[#E5E7EB] rounded-md transition-colors cursor-pointer"
                    title="Show Mobile ERP App (.apk) QR code"
                  >
                    <QrCode size={12} className="text-[#FF7700]" />
                    <span>QR</span>
                  </button>
                  <Link
                    href="/download-app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-7 px-2.5 flex items-center justify-center gap-1 text-[11.5px] font-semibold bg-[#000000] hover:bg-[#333333] text-white rounded-md transition-colors cursor-pointer"
                    title="Download Android Mobile ERP App (.apk)"
                  >
                    <span>.apk</span>
                    <ExternalLink size={11} />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="w-full flex justify-center">
                <Link
                  href="/download-app"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="D'furn Mobile ERP App (.apk)"
                  aria-label="D'furn Mobile ERP App (/download-app)"
                  className="w-10 h-10 rounded-lg flex items-center justify-center text-[#6B7280] hover:bg-[#FAF8F5] hover:text-[#FF7700] transition-colors"
                >
                  <Smartphone size={19} />
                </Link>
              </div>
            )}
          </div>
        )}

        {/* QR Code Modal (Rendered via Portal) */}
        {canMobileApp && mounted && showQrModal && (() => {
          const downloadAppUrl =
            typeof window !== 'undefined'
              ? `${window.location.origin}/download-app`
              : '/download-app';
          return createPortal(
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
                  Download D'furn Mobile ERP
                </h3>
                <p className="text-xs text-gray-600 mb-4">
                  Scan this QR code with your Android phone to install com.dfurn.app v4.1.0 (.apk) - native RBAC ERP across 13 modules + Leads CRM, PDF export, delivery camera checklists, and push alerts.
                </p>

                <div className="bg-[#FAF9F5] p-4 rounded-xl border border-gray-200 inline-block mb-4 shadow-inner">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="QR Code to download D'furn Mobile ERP App"
                      width={180}
                      height={180}
                      className="w-[180px] h-[180px] mx-auto rounded"
                    />
                  ) : (
                    <div className="w-[180px] h-[180px] flex items-center justify-center text-xs text-gray-500">
                      Generating QR...
                    </div>
                  )}
                </div>

                <div className="text-[11px] text-gray-500 mb-4 bg-gray-50 py-1.5 px-2 rounded font-mono truncate">
                  {downloadAppUrl}
                </div>

                <div className="flex gap-2">
                  <Link
                    href="/download-app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2 text-xs font-semibold bg-black hover:bg-gray-800 text-white rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Open Download Page</span>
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
          );
        })()}
      </aside>
    </div>
  );
}
