'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle, StatusBadge } from './AdminUIPrimitives';
import { checkAssetExpiryStatus } from '@/lib/d2c/ops-rules';

export default function LogisticsClient({
  initialSchedule,
  initialPartners,
  initialCrew,
  initialVehicles,
  todayIso,
  canEdit,
}: {
  initialSchedule: any[];
  initialPartners: any[];
  initialCrew: any[];
  initialVehicles: any[];
  todayIso: string;
  canEdit: boolean;
}) {
  const [tab, setTab] = useState<'schedule' | 'crew' | 'vehicles' | 'partners'>('schedule');
  const [schedule, setSchedule] = useState(initialSchedule);
  const [crew, setCrew] = useState(initialCrew);
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [partners, setPartners] = useState(initialPartners);
  const [saving, setSaving] = useState(false);

  const [assignOrderId, setAssignOrderId] = useState<string | null>(null);
  const [selCrewId, setSelCrewId] = useState(initialCrew[0]?.id || '');
  const [selVehicleId, setSelVehicleId] = useState(initialVehicles[0]?.id || '');
  const [selPartnerId, setSelPartnerId] = useState('');

  const [newName, setNewName] = useState('');
  const [newExtra, setNewExtra] = useState('');
  const [newExpiry, setNewExpiry] = useState('');

  const reload = async () => {
    const res = await fetch('/api/d2c-admin/logistics');
    const data = await res.json();
    if (data.ok) {
      setSchedule(data.schedule);
      setCrew(data.crew);
      setVehicles(data.vehicles);
      setPartners(data.partners);
    }
  };

  const submitAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignOrderId) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'assign',
          orderId: assignOrderId,
          crewIds: selCrewId ? [selCrewId] : [],
          vehicleId: selVehicleId || null,
          partnerId: selPartnerId || null,
        }),
      });
      if (res.ok) {
        setAssignOrderId(null);
        toast.success('Crew & vehicle assigned.');
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  const addResource = async (kind: 'crew' | 'vehicle' | 'partner') => {
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const payload =
        kind === 'crew'
          ? { kind, name: newName, mobile: newExtra, licenceTo: newExpiry || null }
          : kind === 'vehicle'
            ? { kind, number: newName, vehicleKind: newExtra, insuranceTo: newExpiry || null }
            : { kind, name: newName, covers: newExtra };
      const res = await fetch('/api/d2c-admin/logistics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setNewName('');
        setNewExtra('');
        setNewExpiry('');
        toast.success(`Added ${kind}.`);
        await reload();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Delivery Schedule & Fleet Logistics"
        subtitle="Assign fitters, drivers, vehicles, and partners to paid orders. Tracks licence, insurance, and PUC expiry."
      />

      <PillToggle
        options={[
          { value: 'schedule', label: `Install Schedule (${schedule.length})` },
          { value: 'crew', label: `Crew (${crew.length})` },
          { value: 'vehicles', label: `Vehicles (${vehicles.length})` },
          { value: 'partners', label: `Partners (${partners.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'schedule' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-hidden">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">Install Day &amp; Slot</th>
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Customer &amp; Pincode</th>
                <th className="py-3 px-4">Assignment</th>
                {canEdit && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {schedule.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#000000]">{o.installDate || 'Not set'}</div>
                    <div className="text-[11.5px] text-[#6B7280]">{o.installTime || '–'}</div>
                  </td>
                  <td className="py-3 px-4">
                    <Link href={`/d2c/orders/${encodeURIComponent(o.id)}`} className="font-bold underline">
                      {o.id}
                    </Link>
                  </td>
                  <td className="py-3 px-4">
                    {o.customerName} · {o.addressSnapshotJson?.pincode || ''}
                  </td>
                  <td className="py-3 px-4">
                    {o.installAssignment ? (
                      <StatusBadge tone="green" label="Assigned" />
                    ) : (
                      <StatusBadge tone="orange" label="Unassigned" />
                    )}
                  </td>
                  {canEdit && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setAssignOrderId(o.id)}
                        className="h-8 px-3 rounded-lg bg-[#000000] text-white text-[12px] font-semibold cursor-pointer"
                      >
                        {o.installAssignment ? 'Reassign' : 'Assign Crew'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab !== 'schedule' && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <input
                placeholder={tab === 'vehicles' ? 'Vehicle No (GJ01AB1234)' : 'Name'}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              <input
                placeholder={tab === 'crew' ? 'Mobile' : tab === 'vehicles' ? 'Type (e.g. Tempo)' : 'Areas Covered'}
                value={newExtra}
                onChange={(e) => setNewExtra(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              {tab !== 'partners' && (
                <input
                  type="date"
                  value={newExpiry}
                  onChange={(e) => setNewExpiry(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              )}
              <button
                type="button"
                onClick={() => addResource(tab === 'crew' ? 'crew' : tab === 'vehicles' ? 'vehicle' : 'partner')}
                className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                + Add
              </button>
            </div>
          )}

          <div className="divide-y divide-[#F0ECE4] text-[13px]">
            {tab === 'crew' &&
              crew.map((c) => {
                const exp = checkAssetExpiryStatus(c.licenceTo, todayIso);
                return (
                  <div key={c.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <strong>{c.name}</strong> · {c.mobile || 'No mobile'}
                    </div>
                    <StatusBadge
                      tone={exp === 'expired' ? 'red' : exp === 'soon' ? 'orange' : 'green'}
                      label={c.licenceTo ? `Licence ${c.licenceTo}` : 'Active'}
                    />
                  </div>
                );
              })}
            {tab === 'vehicles' &&
              vehicles.map((v) => {
                const exp = checkAssetExpiryStatus(v.insuranceTo, todayIso);
                return (
                  <div key={v.id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <strong>{v.number}</strong> · {v.kind || 'Fleet'}
                    </div>
                    <StatusBadge
                      tone={exp === 'expired' ? 'red' : exp === 'soon' ? 'orange' : 'green'}
                      label={v.insuranceTo ? `Ins ${v.insuranceTo}` : 'Active'}
                    />
                  </div>
                );
              })}
            {tab === 'partners' &&
              partners.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <strong>{p.name}</strong> · {p.covers}
                  </div>
                  <StatusBadge tone="green" label={p.kind} />
                </div>
              ))}
          </div>
        </div>
      )}

      {assignOrderId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={submitAssign} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2 className="text-[17px] font-bold">Assign Crew for {assignOrderId}</h2>
            <select value={selCrewId} onChange={(e) => setSelCrewId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
              <option value="">No internal crew</option>
              {crew.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select value={selVehicleId} onChange={(e) => setSelVehicleId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
              <option value="">No fleet vehicle</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>{v.number}</option>
              ))}
            </select>
            <select value={selPartnerId} onChange={(e) => setSelPartnerId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]">
              <option value="">No 3P partner</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignOrderId(null)} className="h-9 px-4 rounded-lg border border-[#D8D3CB] text-[13px] cursor-pointer">Cancel</button>
              <button type="submit" className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer">Assign</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
