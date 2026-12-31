import { Suspense } from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePagePermission } from '@/lib/rbac/server-access';
import { 
  TrendingUp, 
  FileText, 
  Users, 
  Briefcase, 
  ArrowRight, 
  CheckCircle2, 
  Clock, 
  Building2,
  CalendarCheck,
  ShoppingBag,
  Smartphone,
  Truck,
  Boxes,
  Wrench,
} from 'lucide-react';

function DashboardKpiSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div 
          key={i} 
          className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs animate-pulse"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-gray-100" />
            <div className="w-12 h-3.5 bg-gray-100 rounded" />
          </div>
          <div className="mt-4 space-y-2">
            <div className="w-16 h-7 bg-gray-200 rounded" />
            <div className="w-28 h-3.5 bg-gray-100 rounded" />
            <div className="w-32 h-3 bg-gray-100 rounded mt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

async function DashboardKpiCards() {
  await connection();
  await requirePagePermission('dashboard.view');

  const todayIso = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

  // Parallel fetch counts for live dashboard overview
  const [
    clientCount,
    enquiryCount,
    openEnquiryCount,
    quotationCount,
    approvedQuotationCount,
    employeeCount,
    activeD2cOrders,
    activeJobOrders,
    todayInstalls,
    rawMaterialsCount,
  ] = await Promise.all([
    prisma.client.count().catch(() => 0),
    prisma.enquiry.count().catch(() => 0),
    prisma.enquiry.count({ where: { outcome: 'Open' } }).catch(() => 0),
    prisma.quotation.count().catch(() => 0),
    prisma.quotation.count({ where: { status: { in: ['Approved', 'APPROVED', 'Converted'] } } }).catch(() => 0),
    prisma.employee.count().catch(() => 0),
    prisma.d2cOrder.count({ where: { status: { notIn: ['cancelled'] } } }).catch(() => 0),
    prisma.jobOrder.count({ where: { status: { in: ['Planned', 'In Progress'] } } }).catch(() => 0),
    prisma.d2cOrder.count({ where: { installDate: todayIso, status: { notIn: ['installed', 'cancelled'] } } }).catch(() => 0),
    prisma.rawMaterial.count({ where: { isActive: true } }).catch(() => 0),
  ]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Enquiries Card */}
      <Link 
        href="/enquiries"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-orange-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
            <TrendingUp size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-orange-600 flex items-center gap-1 transition-colors">
            View <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{enquiryCount}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Total Enquiries</div>
          <div className="text-[11px] text-orange-600 font-bold mt-2 flex items-center gap-1">
            <Clock size={12} /> {openEnquiryCount} Active Open Leads
          </div>
        </div>
      </Link>

      {/* Quotations Card */}
      <Link 
        href="/quotations"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-orange-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <FileText size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-amber-600 flex items-center gap-1 transition-colors">
            View <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{quotationCount}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Quotations Generated</div>
          <div className="text-[11px] text-emerald-600 font-bold mt-2 flex items-center gap-1">
            <CheckCircle2 size={12} /> {approvedQuotationCount} Approved Estimates
          </div>
        </div>
      </Link>

      {/* Clients Card */}
      <Link 
        href="/clients"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-orange-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Building2 size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-blue-600 flex items-center gap-1 transition-colors">
            View <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{clientCount}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Client Accounts</div>
          <div className="text-[11px] text-blue-600 font-bold mt-2">
            B2B, B2B2C & Retail Directory
          </div>
        </div>
      </Link>

      {/* Factory / HRM Card */}
      <Link 
        href="/hrm/attendance"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Briefcase size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-indigo-600 flex items-center gap-1 transition-colors">
            View <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{employeeCount}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Workforce Employees</div>
          <div className="text-[11px] text-indigo-600 font-bold mt-2 flex items-center gap-1">
            <CalendarCheck size={12} /> Live Factory Attendance
          </div>
        </div>
      </Link>

      <Link
        href="/d2c/orders"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-orange-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-black text-white flex items-center justify-center font-bold">
            <ShoppingBag size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-black flex items-center gap-1 transition-colors">
            View <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{activeD2cOrders}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Active D2C Orders</div>
          <div className="text-[11px] text-[#FF7700] font-bold mt-2">
            Storefront &amp; Assisted Desk
          </div>
        </div>
      </Link>

      <Link
        href="/job-orders"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-orange-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#FF7700] flex items-center justify-center font-bold">
            <Wrench size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-[#FF7700] flex items-center gap-1 transition-colors">
            View <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{activeJobOrders}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Active Job Orders</div>
          <div className="text-[11px] text-gray-600 font-bold mt-2">
            BOM, Procurement &amp; Floor
          </div>
        </div>
      </Link>

      <Link
        href="/d2c/logistics"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#27AE60] flex items-center justify-center font-bold">
            <Truck size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-[#27AE60] flex items-center gap-1 transition-colors">
            Dispatch <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{todayInstalls}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Scheduled Installs Today</div>
          <div className="text-[11px] text-[#27AE60] font-bold mt-2">
            Crew OTP &amp; Checklist Ready
          </div>
        </div>
      </Link>

      <Link
        href="/inventory"
        className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs hover:border-purple-300 hover:shadow-md transition-all group cursor-pointer block"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
            <Boxes size={20} />
          </div>
          <span className="text-xs font-bold text-gray-400 group-hover:text-purple-700 flex items-center gap-1 transition-colors">
            Stock <ArrowRight size={13} />
          </span>
        </div>
        <div className="mt-4">
          <div className="text-2xl font-black text-gray-900 tracking-tight">{rawMaterialsCount}</div>
          <div className="text-xs font-semibold text-gray-600 mt-0.5">Active Raw Materials</div>
          <div className="text-[11px] text-purple-700 font-bold mt-2">
            Boards, Hardware &amp; Fabrics
          </div>
        </div>
      </Link>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-12">
      {/* WELCOME BANNER (Instant Shell) */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-orange-600 uppercase tracking-wider bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200">
            Operations Overview
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mt-2">
            Welcome to d&apos;furn ERP
          </h2>
          <p className="text-sm font-medium text-gray-500 mt-1">
            Manufacturing operations, sales pipelines, and factory floor activity in real time.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href="/app"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white text-xs font-semibold hover:bg-gray-800 transition-colors"
          >
            <Smartphone size={13} />
            <span>Open Mobile App (/app)</span>
          </Link>
          <Link
            href="/showcase"
            target="_blank"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF7700] text-white text-xs font-semibold hover:bg-[#e56a00] transition-colors"
          >
            <span>Live Storefront</span>
            <ArrowRight size={13} />
          </Link>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            System Live
          </div>
        </div>
      </div>

      {/* METRIC KPI CARDS (Streamed via Suspense) */}
      <Suspense fallback={<DashboardKpiSkeleton />}>
        <DashboardKpiCards />
      </Suspense>

      {/* QUICK MODULE ACCESS TILES (Instant Shell) */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200/80 shadow-xs">
        <h3 className="text-base font-bold text-gray-900 tracking-tight mb-4">
          Quick Workspaces
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/enquiries"
            className="p-4 rounded-xl border border-gray-200 hover:border-orange-500 hover:bg-orange-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
              <TrendingUp size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-orange-600 transition-colors">
                Enquiries Pipeline
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Intake leads, log follow-ups, qualify requirements, and track conversion stages.
              </div>
            </div>
          </Link>

          <Link
            href="/quotations"
            className="p-4 rounded-xl border border-gray-200 hover:border-orange-500 hover:bg-orange-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <FileText size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-orange-600 transition-colors">
                Quotations & Estimates
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Generate multi-tier pricing, revision versioning, approval workflows, and PDF downloads.
              </div>
            </div>
          </Link>

          <Link
            href="/clients"
            className="p-4 rounded-xl border border-gray-200 hover:border-orange-500 hover:bg-orange-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
              <Users size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-orange-600 transition-colors">
                Clients Directory
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Manage architectural partners, B2B contractors, direct clients, GSTIN, and credit limits.
              </div>
            </div>
          </Link>

          <Link
            href="/hrm/attendance"
            className="p-4 rounded-xl border border-gray-200 hover:border-indigo-500 hover:bg-indigo-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <CalendarCheck size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-indigo-600 transition-colors">
                Shop-Floor Attendance
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                3-bucket real-time board: Not Checked In, On-Going, and Checked Out with 1-click punch.
              </div>
            </div>
          </Link>

          <Link
            href="/hrm/attendance-register"
            className="p-4 rounded-xl border border-gray-200 hover:border-indigo-500 hover:bg-indigo-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
              <Briefcase size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-indigo-600 transition-colors">
                Muster Roll Register
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Monthly factory attendance matrix grid with overtime calculation and wage summaries.
              </div>
            </div>
          </Link>

          <Link
            href="/hrm/employees"
            className="p-4 rounded-xl border border-gray-200 hover:border-indigo-500 hover:bg-indigo-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <Users size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-indigo-600 transition-colors">
                Employees Master
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Staff directories, department assignments, daily wages, bank details, and Aadhaar records.
              </div>
            </div>
          </Link>

          <Link
            href="/job-orders"
            className="p-4 rounded-xl border border-gray-200 hover:border-orange-500 hover:bg-orange-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
              <Briefcase size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-orange-600 transition-colors">
                Production Job Orders
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Manage factory builds, BOM checks, procurement, and dispatch readiness across B2B and D2C.
              </div>
            </div>
          </Link>

          <Link
            href="/d2c/logistics"
            className="p-4 rounded-xl border border-gray-200 hover:border-orange-500 hover:bg-orange-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-emerald-700 transition-colors">
                Delivery &amp; Installation
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Assign crew and vehicles, track transit, verify handover OTPs, and capture installation proof.
              </div>
            </div>
          </Link>

          <Link
            href="/inventory"
            className="p-4 rounded-xl border border-gray-200 hover:border-orange-500 hover:bg-orange-50/30 transition-all flex items-start gap-3.5 group cursor-pointer"
          >
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <Building2 size={18} />
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 group-hover:text-orange-600 transition-colors">
                Raw Material Inventory
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Insert-only material stock ledger, reorder thresholds, and automated BOM shortage alerts.
              </div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
