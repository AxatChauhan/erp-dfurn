'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  Search,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  INSTALL_STATUS_LABELS,
  normalizeInstallChecklist,
  type InstallChecklistItem,
  type InstallStatus,
} from '@/lib/d2c/delivery-rules';
import { buildDispatchWhatsAppUrl, openInstallJobSheetPrint } from '@/lib/d2c/print-sheets';

type MainTab = 'queue' | 'crew' | 'vehicles' | 'partners';
type QueueBucket = 'active' | 'today' | 'unassigned' | 'transit' | 'issues' | 'installed' | 'all';

const STATUS_BADGE: Record<string, string> = {
  scheduled: 'bg-gray-100 text-gray-700 border-gray-200',
  in_transit: 'bg-orange-50 text-[#FF7700] border-orange-200',
  arrived: 'bg-orange-50 text-[#FF7700] border-orange-200',
  installing: 'bg-orange-50 text-[#FF7700] border-orange-200',
  installed: 'bg-emerald-50 text-[#27AE60] border-emerald-200',
  issue_reported: 'bg-red-50 text-[#E74C3C] border-red-200',
};

export default function MobileDeliveryClient({
  initialSchedule,
  initialCrew,
  initialVehicles,
  initialPartners,
  initialKpis,
  todayIso,
  canEdit,
  isSuperAdmin,
}: {
  initialSchedule: any[];
  initialCrew: any[];
  initialVehicles: any[];
  initialPartners: any[];
  initialKpis: {
    todayCount: number;
    unassignedCount: number;
    inTransitOrSiteCount: number;
    issueCount: number;
    installedCount: number;
  };
  todayIso: string;
  canEdit: boolean;
  isSuperAdmin: boolean;
}) {
  const [tab, setTab] = useState<MainTab>('queue');
  const [bucket, setBucket] = useState<QueueBucket>('active');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const [schedule, setSchedule] = useState(initialSchedule);
  const [crew, setCrew] = useState(initialCrew);
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [partners, setPartners] = useState(initialPartners);
  const [kpis, setKpis] = useState(initialKpis);
  const [busy, setBusy] = useState(false);

  // Active Sheets
  const [assignOrder, setAssignOrder] = useState<any | null>(null);
  const [selCrewIds, setSelCrewIds] = useState<string[]>([]);
  const [selVehicleId, setSelVehicleId] = useState('');
  const [selPartnerId, setSelPartnerId] = useState('');

  const [execOrder, setExecOrder] = useState<any | null>(null);
  const [execChecklist, setExecChecklist] = useState<InstallChecklistItem[]>([]);
  const [execOtp, setExecOtp] = useState('');
  const [execSignName, setExecSignName] = useState('');
  const [execRating, setExecRating] = useState<number>(5);
  const [execFeedback, setExecFeedback] = useState('');
  const [execCrewNotes, setExecCrewNotes] = useState('');
  const [execOverride, setExecOverride] = useState(false);
  const [execPanel, setExecPanel] = useState<'checklist' | 'reschedule' | 'snag'>('checklist');
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('10:00 AM to 1:00 PM');
  const [reschedReason, setReschedReason] = useState('');
  const [snagTopic, setSnagTopic] = useState('Site Installation Snag');
  const [snagNotes, setSnagNotes] = useState('');

  // Quick Add Fleet Resource
  const [addName, setAddName] = useState('');
  const [addExtra, setAddExtra] = useState('');
  const [addAreas, setAddAreas] = useState('');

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
        const latest = (data.schedule || []).find((o: any) => o.id === execOrder.id);
        if (latest) {
          setExecOrder(latest);
          setExecChecklist(normalizeInstallChecklist(latest.installAssignment?.checklistJson));
        }
      }
    }
  };

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return schedule.filter((o) => {
      const aStatus = o.installAssignment?.status || 'scheduled';
      const isInstalled = o.status === 'installed' || aStatus === 'installed';
      if (bucket === 'active' && isInstalled) return false;
      if (bucket === 'today' && (o.installDate !== todayIso || isInstalled)) return false;
      if (bucket === 'unassigned' && (o.installAssignment || isInstalled)) return false;
      if (bucket === 'transit' && !['in_transit', 'arrived', 'installing'].includes(aStatus)) return false;
      if (bucket === 'issues' && aStatus !== 'issue_reported') return false;
      if (bucket === 'installed' && !isInstalled) return false;

      if (q) {
        const addr = o.addressSnapshotJson || {};
        const hay = `${o.id} ${o.customerName} ${o.mobile} ${addr.city || ''} ${addr.pincode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [schedule, bucket, deferredSearch, todayIso]);

  const openAssign = (o: any) => {
    setAssignOrder(o);
    setSelCrewIds(o.installAssignment?.crewIds || (crew[0] ? [crew[0].id] : []));
    setSelVehicleId(o.installAssignment?.vehicleId || vehicles[0]?.id || '');
    setSelPartnerId(o.installAssignment?.partnerId || '');
  };

  const saveAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrder) return;
    setBusy(true);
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
      if (!res.ok) {
        toast.error('Could not assign crew.');
        return;
      }
      toast.success('Crew & vehicle assigned.');
      setAssignOrder(null);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const openExec = (o: any) => {
    setExecOrder(o);
    setExecChecklist(normalizeInstallChecklist(o.installAssignment?.checklistJson));
    setExecOtp('');
    setExecSignName(o.installAssignment?.customerSignName || o.customerName || '');
    setExecRating(o.installAssignment?.customerRating || 5);
    setExecFeedback(o.installAssignment?.customerFeedback || '');
    setExecCrewNotes(o.installAssignment?.crewNotes || '');
    setExecOverride(false);
    setExecPanel('checklist');
    setReschedDate(o.installDate || todayIso);
    setReschedTime(o.installTime || '10:00 AM to 1:00 PM');
    setReschedReason('');
    setSnagNotes('');
  };

  const saveExecution = async (nextStatus?: InstallStatus) => {
    if (!execOrder) return;
    setBusy(true);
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
          adminOverride: execOverride,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not update installation.');
        return;
      }
      toast.success(nextStatus ? `Updated to ${INSTALL_STATUS_LABELS[nextStatus]}.` : 'Progress saved.');
      await reload();
      if (nextStatus === 'installed') setExecOrder(null);
    } finally {
      setBusy(false);
    }
  };

  const uploadPhoto = async (phase: 'before' | 'after', file: File) => {
    if (!execOrder) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('orderId', execOrder.id);
      fd.append('phase', phase);
      fd.append('file', file);
      const res = await fetch('/api/d2c-admin/logistics/proof-photo', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Photo upload failed.');
        return;
      }
      toast.success(`Uploaded ${phase} photo.`);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const submitReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!execOrder) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'reschedule',
          orderId: execOrder.id,
          installDate: reschedDate,
          installTime: reschedTime,
          reason: reschedReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not reschedule.');
        return;
      }
      toast.success('Install slot rescheduled.');
      setExecOrder(null);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const submitSnag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!execOrder) return;
    setBusy(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'report_snag',
          orderId: execOrder.id,
          topic: snagTopic,
          snagNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Could not log snag.');
        return;
      }
      toast.success(`Snag ticket ${data.ticketCode} created.`);
      setExecOrder(null);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const addFleet = async (kind: 'crew' | 'vehicle' | 'partner') => {
    if (!addName.trim()) return;
    setBusy(true);
    try {
      const payload =
        kind === 'crew'
          ? { kind, name: addName, mobile: addExtra, areas: addAreas, role: 'both' }
          : kind === 'vehicle'
            ? { kind, number: addName, vehicleKind: addExtra, fits: addAreas }
            : { kind, name: addName, covers: addExtra, contact: addAreas };
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to add.');
        return;
      }
      setAddName('');
      setAddExtra('');
      setAddAreas('');
      toast.success(`Added ${kind}.`);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const deleteFleet = async (kind: 'crew' | 'vehicle' | 'partner', id: string) => {
    if (!window.confirm('Remove this entry?')) return;
    setBusy(true);
    try {
      await fetch(`/api/d2c-admin/logistics?kind=${kind}&id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {busy && (
        <div className="fixed inset-0 z-60 bg-black/50 flex items-center justify-center text-white">
          <div className="bg-black px-5 py-3 rounded-2xl flex items-center gap-2 text-xs font-semibold">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF7700]" />
            <span>Syncing delivery update...</span>
          </div>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-4 gap-2">
        <div className="bg-white rounded-xl p-2.5 border border-gray-200 text-center">
          <div className="text-[10px] font-bold uppercase text-gray-500">Today</div>
          <div className="text-base font-black text-black">{kpis.todayCount}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 border border-gray-200 text-center">
          <div className="text-[10px] font-bold uppercase text-gray-500">Unassigned</div>
          <div className="text-base font-black text-[#FF7700]">{kpis.unassignedCount}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 border border-gray-200 text-center">
          <div className="text-[10px] font-bold uppercase text-gray-500">On Site</div>
          <div className="text-base font-black text-black">{kpis.inTransitOrSiteCount}</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 border border-gray-200 text-center">
          <div className="text-[10px] font-bold uppercase text-gray-500">Installed</div>
          <div className="text-base font-black text-[#27AE60]">{kpis.installedCount}</div>
        </div>
      </div>

      {/* Main Section Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            ['queue', `Installs (${schedule.length})`],
            ['crew', `Crew (${crew.length})`],
            ['vehicles', `Vehicles (${vehicles.length})`],
            ['partners', `Partners (${partners.length})`],
          ] as Array<[MainTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-black text-white' : 'bg-white text-gray-700 border border-gray-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'queue' && (
        <>
          <div className="bg-[#FAF8F5] rounded-2xl px-3 py-2 border border-gray-200 flex items-center justify-between text-[11px] font-semibold text-gray-700">
            <span>Today ({todayIso}):</span>
            <span>
              {schedule.filter((o) => o.installDate === todayIso && (o.installTime || '').includes('10:00')).length} Morning ·{' '}
              {schedule.filter((o) => o.installDate === todayIso && (o.installTime || '').includes('2:00')).length} Afternoon ·{' '}
              {kpis.issueCount} Snags
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order, customer, phone, pincode..."
              className="w-full pl-9 pr-8 py-2.5 bg-white rounded-2xl border border-gray-200 text-xs"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {(
              [
                ['active', 'Active'],
                ['today', 'Today'],
                ['unassigned', 'Unassigned'],
                ['transit', 'In Transit / Site'],
                ['issues', 'Issues'],
                ['installed', 'Installed'],
              ] as Array<[QueueBucket, string]>
            ).map(([b, label]) => (
              <button
                key={b}
                type="button"
                onClick={() => setBucket(b)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  bucket === b ? 'bg-black text-white' : 'bg-white text-gray-600 border border-gray-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filtered.map((o) => {
              const addr = o.addressSnapshotJson || {};
              const a = o.installAssignment;
              const aStatus = (a?.status || 'scheduled') as InstallStatus;
              const cleanPhone = String(o.mobile || '').replace(/\D/g, '');
              const mapQuery = [addr.line1, addr.city, addr.state, addr.pincode].filter(Boolean).join(', ');
              const doneChecks = (o.checklist || []).filter((c: InstallChecklistItem) => c.done).length;

              return (
                <div key={o.id} className="bg-white rounded-2xl p-4 border border-gray-200 shadow-2xs space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-gray-500">
                        {o.id} · {o.installDate || 'No date'} {o.installTime ? `· ${o.installTime}` : ''}
                      </div>
                      <h3 className="text-sm font-bold text-black">{o.customerName}</h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                        STATUS_BADGE[aStatus] || STATUS_BADGE.scheduled
                      }`}
                    >
                      {INSTALL_STATUS_LABELS[aStatus] || aStatus}
                    </span>
                  </div>

                  <div className="text-xs text-gray-600 space-y-0.5">
                    <div>
                      {addr.line1}, {addr.city} {addr.pincode}
                      {addr.floor ? ` · Floor ${addr.floor}` : ''}
                      {addr.hasLift !== undefined ? (addr.hasLift ? ' · Lift Yes' : ' · No Lift') : ''}
                    </div>
                    <div className="text-[11px] text-gray-500">
                      {(o.lines || []).map((l: any) => `${l.qty}x ${l.title} (${l.sizeLabel})`).join(' · ')}
                    </div>
                    <div className="text-[11px] text-gray-700 font-medium pt-0.5">
                      {a ? (
                        <>
                          Crew: {(o.assignedCrew || []).map((c: any) => c.name).join(', ') || a.partner?.name || 'Assigned'}
                          {a.vehicle ? ` · ${a.vehicle.number}` : ''} · Checks {doneChecks}/{(o.checklist || []).length}
                        </>
                      ) : (
                        <span className="text-[#FF7700] font-semibold">Unassigned · Assign crew &amp; vehicle</span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-gray-100">
                    {cleanPhone && (
                      <>
                        <a
                          href={`tel:${cleanPhone}`}
                          className="h-8 px-2.5 rounded-lg bg-gray-100 text-gray-800 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" /> Call
                        </a>
                        <a
                          href={buildDispatchWhatsAppUrl(o) || `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-2.5 rounded-lg bg-emerald-50 text-[#27AE60] text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </a>
                      </>
                    )}
                    {mapQuery && (
                      <a
                        href={`https://maps.google.com/?q=${encodeURIComponent(mapQuery)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-2.5 rounded-lg bg-orange-50 text-[#FF7700] text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <MapPin className="w-3.5 h-3.5" /> Map
                      </a>
                    )}
                    {canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAssign(o)}
                          className="h-8 px-2.5 rounded-lg border border-gray-300 text-black text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" /> {a ? 'Reassign' : 'Assign'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openExec(o)}
                          className="h-8 px-3 rounded-lg bg-black text-white text-[11px] font-bold inline-flex items-center gap-1 ml-auto cursor-pointer"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" /> Execute
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="bg-white rounded-2xl p-8 text-center border border-gray-200 text-xs text-gray-500">
                No installations in this filter.
              </div>
            )}
          </div>
        </>
      )}

      {tab !== 'queue' && (
        <div className="bg-white rounded-2xl p-4 border border-gray-200 space-y-3">
          {canEdit && (
            <div className="space-y-2 pb-3 border-b border-gray-100">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                  placeholder={tab === 'vehicles' ? 'Vehicle No (GJ01...)' : 'Name *'}
                  className="h-9 px-3 rounded-xl border border-gray-200 text-xs"
                />
                <input
                  value={addExtra}
                  onChange={(e) => setAddExtra(e.target.value)}
                  placeholder={tab === 'crew' ? 'Mobile' : tab === 'vehicles' ? 'Type (Tempo)' : 'Areas Covered'}
                  className="h-9 px-3 rounded-xl border border-gray-200 text-xs"
                />
              </div>
              <div className="flex gap-2">
                <input
                  value={addAreas}
                  onChange={(e) => setAddAreas(e.target.value)}
                  placeholder={tab === 'crew' ? 'Areas' : tab === 'vehicles' ? 'Fits' : 'Contact'}
                  className="flex-1 h-9 px-3 rounded-xl border border-gray-200 text-xs"
                />
                <button
                  type="button"
                  onClick={() => addFleet(tab === 'crew' ? 'crew' : tab === 'vehicles' ? 'vehicle' : 'partner')}
                  className="h-9 px-3.5 rounded-xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-gray-100 text-xs">
            {(tab === 'crew' ? crew : tab === 'vehicles' ? vehicles : partners).map((item: any) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-black">{item.name || item.number}</div>
                  <div className="text-[11px] text-gray-500">
                    {item.mobile || item.kind || item.covers || 'Active'}
                    {item.areas ? ` · ${item.areas}` : ''}
                  </div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => deleteFleet(tab === 'crew' ? 'crew' : tab === 'vehicles' ? 'vehicle' : 'partner', item.id)}
                    className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                    aria-label="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assign Bottom Sheet */}
      {assignOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setAssignOrder(null)}>
          <form
            onSubmit={saveAssign}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-t-3xl p-5 space-y-3 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h3 className="text-sm font-bold text-black">Assign Crew · {assignOrder.id}</h3>
              <button type="button" onClick={() => setAssignOrder(null)} className="p-1"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto border border-gray-200 rounded-xl p-2">
              {crew.filter((c) => c.active).map((c) => {
                const checked = selCrewIds.includes(c.id);
                return (
                  <label key={c.id} className="flex items-center gap-2 text-xs py-1">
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
            </div>
            <select value={selVehicleId} onChange={(e) => setSelVehicleId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
              <option value="">No fleet vehicle</option>
              {vehicles.filter((v) => v.active).map((v) => (
                <option key={v.id} value={v.id}>{v.number} ({v.kind || 'Fleet'})</option>
              ))}
            </select>
            <select value={selPartnerId} onChange={(e) => setSelPartnerId(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
              <option value="">Direct D&apos;furn Fleet</option>
              {partners.filter((p) => p.active).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold cursor-pointer">
              Save Assignment
            </button>
          </form>
        </div>
      )}

      {/* Execution, OTP, Checklist, Photos, Reschedule & Snag Bottom Sheet */}
      {execOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center" onClick={() => setExecOrder(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-t-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between pb-2 border-b border-gray-100">
              <div>
                <div className="text-[11px] font-mono text-gray-500">{execOrder.id}</div>
                <h3 className="text-base font-bold text-black">{execOrder.customerName}</h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openInstallJobSheetPrint(execOrder)}
                  className="h-8 px-2.5 rounded-lg border border-gray-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Sheet
                </button>
                <button type="button" onClick={() => setExecOrder(null)} className="p-1"><X className="w-5 h-5" /></button>
              </div>
            </div>

            <div className="flex gap-1.5">
              {(
                [
                  ['checklist', 'Install & OTP'],
                  ['reschedule', 'Reschedule'],
                  ['snag', 'Report Snag'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setExecPanel(id)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    execPanel === id ? 'bg-black text-white' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {execPanel === 'checklist' && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-1.5">
                  {(['in_transit', 'arrived', 'installing'] as InstallStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => saveExecution(st)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                        execOrder.installAssignment?.status === st
                          ? 'bg-black text-white border-black'
                          : 'bg-[#FAF8F5] text-black border-gray-200'
                      }`}
                    >
                      {INSTALL_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>

                <div className="border border-gray-200 rounded-2xl p-3 space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span>Installation Checklist</span>
                    <button
                      type="button"
                      onClick={() => setExecChecklist((p) => p.map((c) => ({ ...c, done: true })))}
                      className="text-[#FF7700] cursor-pointer"
                    >
                      Check all
                    </button>
                  </div>
                  {execChecklist.map((item) => (
                    <label key={item.key} className="flex items-start gap-2 text-xs py-1">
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
                      <span className={item.done ? 'line-through text-gray-400' : 'text-gray-800'}>{item.label}</span>
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(['before', 'after'] as const).map((phase) => {
                    const urls: string[] =
                      phase === 'before'
                        ? execOrder.installAssignment?.beforePhotoUrls || []
                        : execOrder.installAssignment?.afterPhotoUrls || [];
                    return (
                      <label key={phase} className="border border-gray-200 rounded-xl p-2.5 flex items-center justify-between text-xs font-semibold cursor-pointer bg-[#FAF8F5]">
                        <span>{phase === 'before' ? 'Before' : 'After'} ({urls.length})</span>
                        <Camera className="w-4 h-4 text-[#FF7700]" />
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) uploadPhoto(phase, f);
                          }}
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="bg-[#FAF8F5] border border-gray-200 rounded-2xl p-3 space-y-2">
                  <div className="text-xs font-bold text-black">Handover OTP &amp; Customer Sign-Off</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={execOtp}
                      onChange={(e) => setExecOtp(e.target.value)}
                      placeholder="4-digit Customer OTP"
                      inputMode="numeric"
                      className="h-9 px-3 rounded-xl border border-gray-200 bg-white text-xs"
                    />
                    <input
                      value={execSignName}
                      onChange={(e) => setExecSignName(e.target.value)}
                      placeholder="Receiver Name *"
                      className="h-9 px-3 rounded-xl border border-gray-200 bg-white text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select value={execRating} onChange={(e) => setExecRating(Number(e.target.value))} className="h-9 px-3 rounded-xl border border-gray-200 bg-white text-xs">
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Star Rating</option>)}
                    </select>
                    <input
                      value={execCrewNotes}
                      onChange={(e) => setExecCrewNotes(e.target.value)}
                      placeholder="Crew note"
                      className="h-9 px-3 rounded-xl border border-gray-200 bg-white text-xs"
                    />
                  </div>
                  {isSuperAdmin && (
                    <label className="flex items-center gap-2 text-[11px] font-semibold text-gray-700">
                      <input type="checkbox" checked={execOverride} onChange={(e) => setExecOverride(e.target.checked)} />
                      <span>Admin Override (bypass OTP/checklist if needed)</span>
                    </label>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => saveExecution()}
                      className="flex-1 py-2.5 rounded-xl border border-black text-xs font-bold cursor-pointer"
                    >
                      Save Progress
                    </button>
                    <button
                      type="button"
                      onClick={() => saveExecution('installed')}
                      className="flex-1 py-2.5 rounded-xl bg-[#27AE60] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Complete
                    </button>
                  </div>
                </div>
              </div>
            )}

            {execPanel === 'reschedule' && (
              <form onSubmit={submitReschedule} className="space-y-3">
                <input type="date" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
                <input value={reschedTime} onChange={(e) => setReschedTime(e.target.value)} placeholder="Time slot" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
                <input value={reschedReason} onChange={(e) => setReschedReason(e.target.value)} placeholder="Reason *" className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs" required />
                <button type="submit" className="w-full py-3 rounded-xl bg-[#FF7700] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                  <CalendarClock className="w-4 h-4" /> Confirm Reschedule
                </button>
              </form>
            )}

            {execPanel === 'snag' && (
              <form onSubmit={submitSnag} className="space-y-3">
                <select value={snagTopic} onChange={(e) => setSnagTopic(e.target.value)} className="w-full h-10 px-3 rounded-xl border border-gray-200 text-xs">
                  <option value="Site Installation Snag">Site Installation Snag</option>
                  <option value="Transit Damage">Transit Damage</option>
                  <option value="Missing Hardware / Part">Missing Hardware / Part</option>
                  <option value="Customer Unavailable">Customer Unavailable</option>
                </select>
                <textarea rows={3} value={snagNotes} onChange={(e) => setSnagNotes(e.target.value)} placeholder="Describe site issue..." className="w-full p-3 rounded-xl border border-gray-200 text-xs" required />
                <button type="submit" className="w-full py-3 rounded-xl bg-[#E74C3C] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                  <AlertTriangle className="w-4 h-4" /> Create Snag Ticket
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
