'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle, StatusBadge } from './AdminUIPrimitives';
import { checkAssetExpiryStatus } from '@/lib/d2c/ops-rules';
import {
  INSTALL_STATUS_LABELS,
  normalizeInstallChecklist,
  type InstallChecklistItem,
  type InstallStatus,
} from '@/lib/d2c/delivery-rules';
import { buildDispatchWhatsAppUrl, downloadCsvRows, openInstallJobSheetPrint } from '@/lib/d2c/print-sheets';

type LogisticsTab = 'schedule' | 'crew' | 'vehicles' | 'partners';
type ScheduleFilter = 'active' | 'today' | 'unassigned' | 'transit' | 'issues' | 'installed' | 'all';

const INSTALL_TONE: Record<string, 'green' | 'orange' | 'red' | 'neutral'> = {
  scheduled: 'neutral',
  in_transit: 'orange',
  arrived: 'orange',
  installing: 'orange',
  installed: 'green',
  issue_reported: 'red',
};

export default function LogisticsClient({
  initialSchedule,
  initialPartners,
  initialCrew,
  initialVehicles,
  initialKpis,
  todayIso,
  canEdit,
  isSuperAdmin,
}: {
  initialSchedule: any[];
  initialPartners: any[];
  initialCrew: any[];
  initialVehicles: any[];
  initialKpis?: {
    todayCount: number;
    unassignedCount: number;
    inTransitOrSiteCount: number;
    issueCount: number;
    installedCount: number;
  };
  todayIso: string;
  canEdit: boolean;
  isSuperAdmin?: boolean;
}) {
  const [tab, setTab] = useState<LogisticsTab>('schedule');
  const [schedFilter, setSchedFilter] = useState<ScheduleFilter>('active');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const [schedule, setSchedule] = useState(initialSchedule);
  const [crew, setCrew] = useState(initialCrew);
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [partners, setPartners] = useState(initialPartners);
  const [kpis, setKpis] = useState(
    initialKpis || {
      todayCount: 0,
      unassignedCount: 0,
      inTransitOrSiteCount: 0,
      issueCount: 0,
      installedCount: 0,
    }
  );
  const [saving, setSaving] = useState(false);

  // Assign Modal State
  const [assignOrder, setAssignOrder] = useState<any | null>(null);
  const [selCrewIds, setSelCrewIds] = useState<string[]>([]);
  const [selVehicleId, setSelVehicleId] = useState('');
  const [selPartnerId, setSelPartnerId] = useState('');

  // Execute / Checklist / Handover Modal State
  const [execOrder, setExecOrder] = useState<any | null>(null);
  const [execChecklist, setExecChecklist] = useState<InstallChecklistItem[]>([]);
  const [execOtp, setExecOtp] = useState('');
  const [execSignName, setExecSignName] = useState('');
  const [execRating, setExecRating] = useState<number>(5);
  const [execFeedback, setExecFeedback] = useState('');
  const [execCrewNotes, setExecCrewNotes] = useState('');
  const [execAdminOverride, setExecAdminOverride] = useState(false);

  // Reschedule Modal State
  const [reschedOrder, setReschedOrder] = useState<any | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('10:00 AM to 1:00 PM');
  const [reschedReason, setReschedReason] = useState('');

  // Snag Modal State
  const [snagOrder, setSnagOrder] = useState<any | null>(null);
  const [snagTopic, setSnagTopic] = useState('Site Installation Snag');
  const [snagNotes, setSnagNotes] = useState('');

  // Add / Edit Fleet Resource State
  const [newName, setNewName] = useState('');
  const [newExtra, setNewExtra] = useState('');
  const [newAreas, setNewAreas] = useState('');
  const [newRole, setNewRole] = useState('both');
  const [newExpiry, setNewExpiry] = useState('');
  const [editResource, setEditResource] = useState<{ kind: 'crew' | 'vehicle' | 'partner'; item: any } | null>(null);

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/logistics', { cache: 'no-store' });
    const data = await res.json();
    if (data.ok) {
      setSchedule(data.schedule);
      setCrew(data.crew);
      setVehicles(data.vehicles);
      setPartners(data.partners);
      if (data.kpis) setKpis(data.kpis);
      if (execOrder) {
        const refreshed = (data.schedule || []).find((o: any) => o.id === execOrder.id);
        if (refreshed) {
          setExecOrder(refreshed);
          setExecChecklist(normalizeInstallChecklist(refreshed.installAssignment?.checklistJson));
        }
      }
    }
  };

  const filteredSchedule = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return schedule.filter((o) => {
      const aStatus = o.installAssignment?.status || 'scheduled';
      const isInstalled = o.status === 'installed' || aStatus === 'installed';
      if (schedFilter === 'active' && isInstalled) return false;
      if (schedFilter === 'today' && (o.installDate !== todayIso || isInstalled)) return false;
      if (schedFilter === 'unassigned' && (o.installAssignment || isInstalled)) return false;
      if (schedFilter === 'transit' && !['in_transit', 'arrived', 'installing'].includes(aStatus)) return false;
      if (schedFilter === 'issues' && aStatus !== 'issue_reported') return false;
      if (schedFilter === 'installed' && !isInstalled) return false;

      if (q) {
        const addr = o.addressSnapshotJson || {};
        const hay = `${o.id} ${o.customerName} ${o.mobile} ${addr.city || ''} ${addr.pincode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [schedule, schedFilter, deferredSearch, todayIso]);

  const openAssignModal = (o: any) => {
    setAssignOrder(o);
    setSelCrewIds(o.installAssignment?.crewIds || (crew[0] ? [crew[0].id] : []));
    setSelVehicleId(o.installAssignment?.vehicleId || vehicles[0]?.id || '');
    setSelPartnerId(o.installAssignment?.partnerId || '');
  };

  const submitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrder) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'assign',
          orderId: assignOrder.id,
          crewIds: selCrewIds,
          vehicleId: selVehicleId || null,
          partnerId: selPartnerId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not assign resources.');
        return;
      }
      setAssignOrder(null);
      toast.success('Crew, vehicle & handover OTP assigned.');
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const openExecModal = (o: any) => {
    setExecOrder(o);
    setExecChecklist(normalizeInstallChecklist(o.installAssignment?.checklistJson));
    setExecOtp('');
    setExecSignName(o.installAssignment?.customerSignName || o.customerName || '');
    setExecRating(o.installAssignment?.customerRating || 5);
    setExecFeedback(o.installAssignment?.customerFeedback || '');
    setExecCrewNotes(o.installAssignment?.crewNotes || '');
    setExecAdminOverride(false);
  };

  const updateInstallStage = async (nextStatus?: InstallStatus) => {
    if (!execOrder) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'update_install',
          orderId: execOrder.id,
          ...(nextStatus ? { status: nextStatus } : {}),
          otpInput: execOtp || undefined,
          checklist: execChecklist,
          customerSignName: execSignName,
          customerRating: execRating,
          customerFeedback: execFeedback,
          crewNotes: execCrewNotes,
          adminOverride: execAdminOverride,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update installation.');
        return;
      }
      toast.success(
        nextStatus === 'installed'
          ? `Installation completed for ${execOrder.id}.`
          : nextStatus
            ? `Status moved to ${INSTALL_STATUS_LABELS[nextStatus]}.`
            : 'Checklist and crew notes saved.'
      );
      await reload();
      if (nextStatus === 'installed') setExecOrder(null);
    } finally {
      setSaving(false);
    }
  };

  const uploadProofPhoto = async (phase: 'before' | 'after', file: File) => {
    if (!execOrder) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('orderId', execOrder.id);
      fd.append('phase', phase);
      fd.append('file', file);
      const res = await fetch('/api/d2c-admin/logistics/proof-photo', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Photo upload failed.');
        return;
      }
      toast.success(`Uploaded ${phase} installation photo.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedOrder) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'reschedule',
          orderId: reschedOrder.id,
          installDate: reschedDate,
          installTime: reschedTime,
          reason: reschedReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not reschedule slot.');
        return;
      }
      toast.success(`Rescheduled ${reschedOrder.id} to ${reschedDate}.`);
      setReschedOrder(null);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const submitSnag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snagOrder) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'report_snag',
          orderId: snagOrder.id,
          topic: snagTopic,
          snagNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not log snag.');
        return;
      }
      toast.success(`Snag logged as Support Ticket ${data.ticketCode}.`);
      setSnagOrder(null);
      setSnagNotes('');
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const addResource = async (kind: 'crew' | 'vehicle' | 'partner') => {
    if (!newName.trim()) {
      toast.error('Enter a name or vehicle number first.');
      return;
    }
    setSaving(true);
    try {
      const payload =
        kind === 'crew'
          ? { kind, name: newName, role: newRole, mobile: newExtra, areas: newAreas, licenceTo: newExpiry || null }
          : kind === 'vehicle'
            ? { kind, number: newName, vehicleKind: newExtra, fits: newAreas, insuranceTo: newExpiry || null }
            : { kind, name: newName, partnerKind: newRole === 'transport' ? 'transport' : 'install', covers: newExtra, contact: newAreas };
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || `Could not add ${kind}.`);
        return;
      }
      setNewName('');
      setNewExtra('');
      setNewAreas('');
      setNewExpiry('');
      toast.success(`Added ${kind}.`);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const toggleResourceActive = async (kind: 'crew' | 'vehicle' | 'partner', item: any) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, id: item.id, active: !item.active }),
      });
      if (res.ok) {
        toast.success(`${item.name || item.number} marked ${!item.active ? 'Active' : 'Inactive'}.`);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const saveEditResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editResource) return;
    setSaving(true);
    try {
      const { kind, item } = editResource;
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          ...item,
          ...(kind === 'vehicle' ? { vehicleKind: item.kind } : {}),
          ...(kind === 'partner' ? { partnerKind: item.kind } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not save changes.');
        return;
      }
      toast.success('Updated successfully.');
      setEditResource(null);
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const deleteResource = async (kind: 'crew' | 'vehicle' | 'partner', id: string, label: string) => {
    if (!window.confirm(`Permanently remove ${label}?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/d2c-admin/logistics?kind=${kind}&id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success(`Removed ${label}.`);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Delivery, Installation & Fleet Logistics"
        subtitle="Dispatch fitters and drivers, verify 4-digit customer handover OTPs, capture room proof photos, and manage fleet compliance."
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                downloadCsvRows(
                  `dfurn-dispatch-manifest-${todayIso}.csv`,
                  ['Order ID', 'Customer', 'Mobile', 'City', 'Pincode', 'Install Date', 'Slot', 'Status', 'Install Stage', 'Crew', 'Vehicle', 'Checklist Done'],
                  filteredSchedule.map((o) => {
                    const addr = o.addressSnapshotJson || {};
                    const a = o.installAssignment;
                    const done = (o.checklist || []).filter((c: InstallChecklistItem) => c.done).length;
                    return [
                      o.id,
                      o.customerName,
                      o.mobile,
                      addr.city || '',
                      addr.pincode || '',
                      o.installDate || '',
                      o.installTime || '',
                      o.status,
                      a?.status || 'scheduled',
                      (o.assignedCrew || []).map((c: any) => c.name).join(' | '),
                      a?.vehicle?.number || '',
                      `${done}/${(o.checklist || []).length}`,
                    ];
                  })
                )
              }
              className="h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[#000000] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
            <Link
              href="/app/delivery"
              prefetch={true}
              className="h-9 px-3.5 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5"
            >
              <Truck size={14} />
              <span>Open Mobile Crew View</span>
            </Link>
          </div>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">Today&apos;s Installs</div>
          <div className="text-[22px] font-bold text-[#000000] mt-0.5">{kpis.todayCount}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">Unassigned</div>
          <div className="text-[22px] font-bold text-[#FF7700] mt-0.5">{kpis.unassignedCount}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">In Transit / On Site</div>
          <div className="text-[22px] font-bold text-[#000000] mt-0.5">{kpis.inTransitOrSiteCount}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">Site Snags</div>
          <div className="text-[22px] font-bold text-[#E74C3C] mt-0.5">{kpis.issueCount}</div>
        </div>
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold uppercase text-[#6B7280]">Installed Done</div>
          <div className="text-[22px] font-bold text-[#27AE60] mt-0.5">{kpis.installedCount}</div>
        </div>
      </div>

      <PillToggle
        options={[
          { value: 'schedule', label: `Install Schedule (${schedule.length})` },
          { value: 'crew', label: `Crew (${crew.length})` },
          { value: 'vehicles', label: `Vehicles (${vehicles.length})` },
          { value: 'partners', label: `3P Partners (${partners.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'schedule' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <PillToggle
              options={[
                { value: 'active', label: 'Active Queue' },
                { value: 'today', label: `Today (${kpis.todayCount})` },
                { value: 'unassigned', label: `Unassigned (${kpis.unassignedCount})` },
                { value: 'transit', label: `Transit / Site (${kpis.inTransitOrSiteCount})` },
                { value: 'issues', label: `Issues (${kpis.issueCount})` },
                { value: 'installed', label: `Installed (${kpis.installedCount})` },
                { value: 'all', label: 'All' },
              ]}
              value={schedFilter}
              onChange={setSchedFilter}
            />
            <div className="relative w-full sm:w-72">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order, name, phone, pincode..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-[13px]">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                  <th className="py-3 px-4">Install Day &amp; Slot</th>
                  <th className="py-3 px-4">Order &amp; Items</th>
                  <th className="py-3 px-4">Customer &amp; Site</th>
                  <th className="py-3 px-4">Assigned Fleet &amp; OTP</th>
                  <th className="py-3 px-4">Install Status</th>
                  {canEdit && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE4]">
                {filteredSchedule.map((o) => {
                  const addr = o.addressSnapshotJson || {};
                  const a = o.installAssignment;
                  const aStatus = (a?.status || 'scheduled') as InstallStatus;
                  const doneChecks = (o.checklist || []).filter((c: InstallChecklistItem) => c.done).length;
                  return (
                    <tr key={o.id} className="hover:bg-[#FAF8F5]/70">
                      <td className="py-3 px-4 align-top">
                        <div className="font-bold text-[#000000]">{o.installDate || 'Not set'}</div>
                        <div className="text-[11.5px] text-[#6B7280]">{o.installTime || '–'}</div>
                        {a?.rescheduledCount > 0 && (
                          <div className="text-[10.5px] text-[#FF7700] font-semibold mt-0.5">
                            Rescheduled {a.rescheduledCount}x
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <Link href={`/d2c/orders/${encodeURIComponent(o.id)}`} className="font-bold text-[#000000] underline">
                          {o.id}
                        </Link>
                        <div className="text-[11.5px] text-[#6B7280] mt-0.5">
                          {(o.lines || []).slice(0, 2).map((l: any) => `${l.qty}x ${l.title}`).join(' · ')}
                        </div>
                        <div className="text-[11px] text-[#6B7280]">Order: {o.status.replace(/_/g, ' ')}</div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <div className="font-semibold text-[#000000]">{o.customerName}</div>
                        <div className="text-[11.5px] text-[#6B7280]">
                          {addr.city || ''}{addr.pincode ? ` · ${addr.pincode}` : ''}
                          {addr.floor ? ` · Floor ${addr.floor}` : ''}
                          {addr.hasLift !== undefined ? (addr.hasLift ? ' · Lift Yes' : ' · No Lift') : ''}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <a href={`tel:${o.mobile}`} className="text-[11px] font-semibold text-[#000000] inline-flex items-center gap-0.5 hover:underline">
                            <Phone size={11} /> {o.mobile}
                          </a>
                          {buildDispatchWhatsAppUrl(o) && (
                            <a
                              href={buildDispatchWhatsAppUrl(o) || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-semibold text-[#27AE60] inline-flex items-center gap-0.5 hover:underline"
                            >
                              WhatsApp
                            </a>
                          )}
                          {addr.pincode && (
                            <a
                              href={`https://maps.google.com/?q=${encodeURIComponent([addr.line1, addr.city, addr.state, addr.pincode].filter(Boolean).join(', '))}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-semibold text-[#FF7700] inline-flex items-center gap-0.5 hover:underline"
                            >
                              <MapPin size={11} /> Map
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top">
                        {a ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-[#000000]">
                              {(o.assignedCrew || []).map((c: any) => c.name).join(', ') || a.partner?.name || 'Assigned'}
                            </div>
                            <div className="text-[11.5px] text-[#6B7280]">
                              {a.vehicle ? `Vehicle ${a.vehicle.number}` : 'No vehicle'}
                              {a.deliveryOtpCode ? ` · OTP ${a.deliveryOtpCode}` : ''}
                            </div>
                            <div className="text-[11px] text-[#6B7280]">
                              Checks: {doneChecks}/{(o.checklist || []).length}
                              {a.otpVerifiedAt ? ' · OTP Verified' : ''}
                            </div>
                          </div>
                        ) : (
                          <StatusBadge tone="orange" label="Unassigned" />
                        )}
                      </td>
                      <td className="py-3 px-4 align-top">
                        <StatusBadge
                          tone={INSTALL_TONE[aStatus] || 'neutral'}
                          label={INSTALL_STATUS_LABELS[aStatus] || aStatus}
                        />
                        {a?.completedAt && (
                          <div className="text-[11px] text-[#27AE60] mt-1 font-medium">
                            Signed: {a.customerSignName || 'Done'}
                          </div>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-3 px-4 text-right align-top">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openAssignModal(o)}
                              className="h-8 px-2.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[11.5px] font-semibold cursor-pointer"
                            >
                              {a ? 'Reassign' : 'Assign'}
                            </button>
                            <button
                              type="button"
                              onClick={() => openExecModal(o)}
                              className="h-8 px-2.5 rounded-lg bg-[#000000] text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ClipboardCheck size={13} />
                              <span>Execute</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReschedOrder(o);
                                setReschedDate(o.installDate || todayIso);
                                setReschedTime(o.installTime || '10:00 AM to 1:00 PM');
                                setReschedReason('');
                              }}
                              title="Reschedule Slot"
                              className="h-8 px-2 rounded-lg border border-[#D8D3CB] text-[#333333] hover:border-[#000000] cursor-pointer"
                            >
                              <CalendarClock size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSnagOrder(o);
                                setSnagNotes('');
                              }}
                              title="Report Site Snag"
                              className="h-8 px-2 rounded-lg border border-[#F5B7B1] text-[#E74C3C] hover:bg-[#FDEDEC] cursor-pointer"
                            >
                              <AlertTriangle size={14} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filteredSchedule.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#6B7280]">
                      No deliveries match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab !== 'schedule' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
          {canEdit && (
            <div className="flex flex-wrap gap-2 items-center">
              <input
                placeholder={tab === 'vehicles' ? 'Vehicle No (GJ01AB1234)' : 'Name *'}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              {tab === 'crew' && (
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                >
                  <option value="both">Driver &amp; Fitter</option>
                  <option value="fitter">Fitter</option>
                  <option value="driver">Driver</option>
                </select>
              )}
              {tab === 'partners' && (
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                >
                  <option value="install">Install Partner</option>
                  <option value="transport">Transport Partner</option>
                </select>
              )}
              <input
                placeholder={tab === 'crew' ? 'Mobile' : tab === 'vehicles' ? 'Type (e.g. Bolero / Tempo)' : 'Areas Covered'}
                value={newExtra}
                onChange={(e) => setNewExtra(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              <input
                placeholder={tab === 'crew' ? 'Service Areas' : tab === 'vehicles' ? 'Fits (e.g. 2 Sofas)' : 'Contact Phone / Email'}
                value={newAreas}
                onChange={(e) => setNewAreas(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              {tab !== 'partners' && (
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  title={tab === 'crew' ? 'Licence Expiry' : 'Insurance Expiry'}
                  className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              )}
              <button
                type="button"
                onClick={() => addResource(tab === 'crew' ? 'crew' : tab === 'vehicles' ? 'vehicle' : 'partner')}
                className="h-9 px-4 rounded-lg bg-[#FF7700] hover:bg-[#e56a00] text-white text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add {tab === 'crew' ? 'Crew' : tab === 'vehicles' ? 'Vehicle' : 'Partner'}</span>
              </button>
            </div>
          )}

          <div className="divide-y divide-[#F0ECE4] text-[13px]">
            {tab === 'crew' &&
              crew.map((c) => {
                const exp = checkAssetExpiryStatus(c.licenceTo, todayIso);
                return (
                  <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-[#000000]">{c.name}</strong> ·{' '}
                      <span className="uppercase text-[11px] font-semibold text-[#6B7280]">{c.role}</span> ·{' '}
                      {c.mobile || 'No mobile'} {c.areas ? `· ${c.areas}` : ''}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={!c.active ? 'neutral' : exp === 'expired' ? 'red' : exp === 'soon' ? 'orange' : 'green'}
                        label={!c.active ? 'Inactive' : c.licenceTo ? `Licence ${c.licenceTo}` : 'Active'}
                      />
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditResource({ kind: 'crew', item: { ...c } })}
                            className="h-7 px-2 rounded border border-[#D8D3CB] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleResourceActive('crew', c)}
                            className="h-7 px-2 rounded border border-[#D8D3CB] text-[11px] font-semibold cursor-pointer"
                          >
                            {c.active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteResource('crew', c.id, c.name)}
                            className="h-7 px-2 rounded border border-[#F5B7B1] text-[#E74C3C] cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            {tab === 'vehicles' &&
              vehicles.map((v) => {
                const exp = checkAssetExpiryStatus(v.insuranceTo, todayIso);
                return (
                  <div key={v.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-[#000000]">{v.number}</strong> · {v.kind || 'Fleet'}{' '}
                      {v.fits ? `· ${v.fits}` : ''}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        tone={!v.active ? 'neutral' : exp === 'expired' ? 'red' : exp === 'soon' ? 'orange' : 'green'}
                        label={!v.active ? 'Inactive' : v.insuranceTo ? `Ins ${v.insuranceTo}` : 'Active'}
                      />
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditResource({ kind: 'vehicle', item: { ...v } })}
                            className="h-7 px-2 rounded border border-[#D8D3CB] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil size={11} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleResourceActive('vehicle', v)}
                            className="h-7 px-2 rounded border border-[#D8D3CB] text-[11px] font-semibold cursor-pointer"
                          >
                            {v.active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteResource('vehicle', v.id, v.number)}
                            className="h-7 px-2 rounded border border-[#F5B7B1] text-[#E74C3C] cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            {tab === 'partners' &&
              partners.map((p) => (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-[#000000]">{p.name}</strong> · {p.covers || 'Pan-India'}{' '}
                    {p.contact ? `· ${p.contact}` : ''}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={p.active ? 'green' : 'neutral'} label={p.active ? p.kind : 'Inactive'} />
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => setEditResource({ kind: 'partner', item: { ...p } })}
                          className="h-7 px-2 rounded border border-[#D8D3CB] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil size={11} /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleResourceActive('partner', p)}
                          className="h-7 px-2 rounded border border-[#D8D3CB] text-[11px] font-semibold cursor-pointer"
                        >
                          {p.active ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteResource('partner', p.id, p.name)}
                          className="h-7 px-2 rounded border border-[#F5B7B1] text-[#E74C3C] cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Assign Crew / Vehicle Modal */}
      {assignOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={submitAssign} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-[17px] font-bold text-[#000000]">Assign Crew &amp; Fleet for {assignOrder.id}</h2>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Crew Members (select one or more)</label>
              <div className="max-h-40 overflow-y-auto border border-[#D8D3CB] rounded-lg p-2 space-y-1">
                {crew.filter((c) => c.active).map((c) => {
                  const checked = selCrewIds.includes(c.id);
                  return (
                    <label key={c.id} className="flex items-center gap-2 text-[13px] py-1 px-1.5 rounded hover:bg-[#FAF8F5] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelCrewIds((prev) =>
                            checked ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                          )
                        }
                      />
                      <span>{c.name} ({c.role})</span>
                    </label>
                  );
                })}
                {crew.filter((c) => c.active).length === 0 && (
                  <div className="text-[12px] text-[#6B7280] py-2">No active crew added yet.</div>
                )}
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Fleet Vehicle</label>
              <select value={selVehicleId} onChange={(e) => setSelVehicleId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
                <option value="">No fleet vehicle</option>
                {vehicles.filter((v) => v.active).map((v) => (
                  <option key={v.id} value={v.id}>{v.number} ({v.kind || 'Fleet'})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">3P Partner (optional)</label>
              <select value={selPartnerId} onChange={(e) => setSelPartnerId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
                <option value="">Direct D&apos;furn Fleet</option>
                {partners.filter((p) => p.active).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.covers})</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAssignOrder(null)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer">Save Assignment</button>
            </div>
          </form>
        </div>
      )}

      {/* Installation Execution & Handover Modal */}
      {execOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#E5DFD3] pb-3">
              <div>
                <h2 className="text-[18px] font-bold text-[#000000]">
                  Delivery &amp; Installation · {execOrder.id}
                </h2>
                <p className="text-[12px] text-[#6B7280]">
                  {execOrder.customerName} · {execOrder.installDate || 'No date'} {execOrder.installTime || ''}
                  {execOrder.installAssignment?.deliveryOtpCode
                    ? ` · Customer OTP: ${execOrder.installAssignment.deliveryOtpCode}`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openInstallJobSheetPrint(execOrder)}
                  className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print Job Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExecOrder(null)}
                  className="h-8 px-3 rounded-lg border border-[#D8D3CB] text-[12px] font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Stage Buttons */}
            <div className="flex flex-wrap gap-2">
              {(['in_transit', 'arrived', 'installing'] as InstallStatus[]).map((st) => {
                const current = execOrder.installAssignment?.status || 'scheduled';
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateInstallStage(st)}
                    className={`h-9 px-3.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
                      current === st
                        ? 'bg-[#000000] text-white'
                        : 'border border-[#D8D3CB] bg-[#FAF8F5] hover:border-[#000000]'
                    }`}
                  >
                    Mark {INSTALL_STATUS_LABELS[st]}
                  </button>
                );
              })}
            </div>

            {/* Checklist */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[13.5px] font-bold text-[#000000]">6-Point Room Installation Checklist</h3>
                <button
                  type="button"
                  onClick={() => setExecChecklist((prev) => prev.map((c) => ({ ...c, done: true })))}
                  className="text-[12px] font-semibold text-[#FF7700] cursor-pointer"
                >
                  Check All
                </button>
              </div>
              <div className="divide-y divide-[#F0ECE4] border border-[#E5DFD3] rounded-xl px-3">
                {execChecklist.map((item) => (
                  <label key={item.key} className="py-2.5 flex items-start gap-2.5 text-[12.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        setExecChecklist((prev) =>
                          prev.map((c) => (c.key === item.key ? { ...c, done: !c.done } : c))
                        )
                      }
                      className="mt-0.5"
                    />
                    <span className={item.done ? 'line-through text-[#6B7280]' : 'text-[#000000]'}>
                      {item.label} {item.required && <span className="text-[#E74C3C]">*</span>}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Proof Photos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(['before', 'after'] as const).map((phase) => {
                const urls: string[] =
                  phase === 'before'
                    ? execOrder.installAssignment?.beforePhotoUrls || []
                    : execOrder.installAssignment?.afterPhotoUrls || [];
                return (
                  <div key={phase} className="border border-[#E5DFD3] rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold uppercase text-[#333333]">
                        {phase === 'before' ? 'Before / Unpacking' : 'After Installation'} ({urls.length})
                      </span>
                      <label className="h-7 px-2.5 rounded bg-[#000000] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                        <Camera size={12} />
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadProofPhoto(phase, f);
                          }}
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {urls.map((u, idx) => (
                        <a key={idx} href={u} target="_blank" rel="noopener noreferrer" className="w-16 h-16 rounded-lg overflow-hidden border border-[#D8D3CB]">
                          <img src={u} alt={`${phase} proof ${idx + 1}`} className="w-full h-full object-cover" />
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* OTP & Sign-Off */}
            <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-xl p-4 space-y-3">
              <h3 className="text-[13.5px] font-bold text-[#000000]">Customer Handover &amp; OTP Verification</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11.5px] font-semibold mb-1">4-Digit Customer OTP</label>
                  <input
                    value={execOtp}
                    onChange={(e) => setExecOtp(e.target.value)}
                    placeholder={execOrder.installAssignment?.otpVerifiedAt ? 'Already verified' : 'Enter 4-digit OTP'}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold mb-1">Sign-Off Name *</label>
                  <input
                    value={execSignName}
                    onChange={(e) => setExecSignName(e.target.value)}
                    placeholder="Receiver full name"
                    className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold mb-1">Customer Rating (1 to 5)</label>
                  <select
                    value={execRating}
                    onChange={(e) => setExecRating(Number(e.target.value))}
                    className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>{n} Star{n > 1 ? 's' : ''}</option>
                    ))}
                  </select>
                </div>
              </div>
              <input
                value={execCrewNotes}
                onChange={(e) => setExecCrewNotes(e.target.value)}
                placeholder="Crew notes (lift access, wall anchor used, etc.)"
                className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] bg-white text-[13px]"
              />
              {isSuperAdmin && (
                <label className="flex items-center gap-2 text-[12px] font-semibold text-[#333333] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={execAdminOverride}
                    onChange={(e) => setExecAdminOverride(e.target.checked)}
                  />
                  <span>Super Admin Override (bypass OTP/checklist if signed off offline)</span>
                </label>
              )}
              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => updateInstallStage()}
                  className="h-9 px-4 rounded-lg border border-[#000000] text-[12.5px] font-semibold cursor-pointer"
                >
                  Save Progress
                </button>
                <button
                  type="button"
                  onClick={() => updateInstallStage('installed')}
                  className="h-9 px-4 rounded-lg bg-[#27AE60] hover:bg-[#219150] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 size={15} />
                  <span>Complete Installation</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {reschedOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={submitReschedule} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-[17px] font-bold">Reschedule Install · {reschedOrder.id}</h2>
            <div>
              <label className="block text-[12px] font-semibold mb-1">New Install Date *</label>
              <input type="date" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Time Window *</label>
              <input value={reschedTime} onChange={(e) => setReschedTime(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Reason *</label>
              <input value={reschedReason} onChange={(e) => setReschedReason(e.target.value)} placeholder="Customer requested evening slot" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReschedOrder(null)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer">Reschedule</button>
            </div>
          </form>
        </div>
      )}

      {/* Snag Modal */}
      {snagOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={submitSnag} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-[17px] font-bold text-[#E74C3C]">Report Site Issue / Snag · {snagOrder.id}</h2>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Topic</label>
              <select value={snagTopic} onChange={(e) => setSnagTopic(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
                <option value="Site Installation Snag">Site Installation Snag</option>
                <option value="Transit Damage">Transit Damage</option>
                <option value="Missing Hardware / Part">Missing Hardware / Part</option>
                <option value="Customer Unavailable">Customer Unavailable</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Details *</label>
              <textarea rows={3} value={snagNotes} onChange={(e) => setSnagNotes(e.target.value)} placeholder="Describe issue on site..." className="w-full p-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSnagOrder(null)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#E74C3C] text-white text-[13px] font-semibold cursor-pointer">Create Snag Ticket</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Fleet Resource Modal */}
      {editResource && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveEditResource} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h2 className="text-[17px] font-bold">Edit {editResource.kind}</h2>
            {editResource.kind === 'crew' && (
              <>
                <input value={editResource.item.name || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, name: e.target.value } })} placeholder="Name" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
                <input value={editResource.item.mobile || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, mobile: e.target.value } })} placeholder="Mobile" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
                <input value={editResource.item.areas || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, areas: e.target.value } })} placeholder="Areas" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
                <input type="date" value={editResource.item.licenceTo || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, licenceTo: e.target.value } })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
              </>
            )}
            {editResource.kind === 'vehicle' && (
              <>
                <input value={editResource.item.number || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, number: e.target.value } })} placeholder="Vehicle Number" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
                <input value={editResource.item.kind || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, kind: e.target.value } })} placeholder="Kind" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
                <input value={editResource.item.fits || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, fits: e.target.value } })} placeholder="Capacity" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
                <input type="date" value={editResource.item.insuranceTo || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, insuranceTo: e.target.value } })} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
              </>
            )}
            {editResource.kind === 'partner' && (
              <>
                <input value={editResource.item.name || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, name: e.target.value } })} placeholder="Partner Name" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" required />
                <input value={editResource.item.covers || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, covers: e.target.value } })} placeholder="Areas Covered" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
                <input value={editResource.item.contact || ''} onChange={(e) => setEditResource({ ...editResource, item: { ...editResource.item, contact: e.target.value } })} placeholder="Contact" className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]" />
              </>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditResource(null)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[13px] font-semibold cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
