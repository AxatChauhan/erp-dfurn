'use client';

import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { BlockingSaveOverlay, D2cAdminHeader, PillToggle } from './AdminUIPrimitives';

type CmsTab = 'sections' | 'brand' | 'delivery' | 'audit';

export default function CmsSettingsClient({
  initialConfig,
  initialSections,
  initialPolicies,
  initialTiers,
  initialAudit,
  pincodeDirectory,
  canEdit,
  canAudit,
}: {
  initialConfig: any;
  initialSections: any[];
  initialPolicies: any[];
  initialTiers: any[];
  initialAudit: any[];
  pincodeDirectory: { states: Array<{ state: string; cities: Array<{ name: string; areas: Array<[string, string]> }> }> };
  canEdit: boolean;
  canAudit: boolean;
}) {
  const [tab, setTab] = useState<CmsTab>('sections');
  const [saving, setSaving] = useState(false);

  const [config, setConfig] = useState(initialConfig || {});
  const [sections, setSections] = useState(initialSections);
  const [policies, setPolicies] = useState(initialPolicies);
  const [tiers, setTiers] = useState(initialTiers);

  // Pincode Picker state
  const [selectedTierId, setSelectedTierId] = useState(initialTiers[0]?.id || '');
  const [selectedStateName, setSelectedStateName] = useState(pincodeDirectory.states[0]?.state || '');
  const [selectedCityName, setSelectedCityName] = useState(
    pincodeDirectory.states[0]?.cities[0]?.name || ''
  );

  const activeTier = useMemo(
    () => tiers.find((t) => t.id === selectedTierId) ?? tiers[0],
    [tiers, selectedTierId]
  );

  const activeState = useMemo(
    () => pincodeDirectory.states.find((s) => s.state === selectedStateName) ?? pincodeDirectory.states[0],
    [pincodeDirectory, selectedStateName]
  );

  const activeCity = useMemo(
    () => activeState?.cities.find((c) => c.name === selectedCityName) ?? activeState?.cities[0],
    [activeState, selectedCityName]
  );

  const saveConfig = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'config',
          ...config,
          freeShippingThresholdInr: Math.round((config.freeShippingThresholdPaise ?? 5000000) / 100),
        }),
      });
      if (!res.ok) {
        toast.error('Could not save settings.');
        return;
      }
      toast.success('Brand & storefront settings saved.');
    } finally {
      setSaving(false);
    }
  };

  const saveSection = async (sec: any) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'section', ...sec }),
      });
      if (!res.ok) {
        toast.error('Could not save CMS section.');
        return;
      }
      toast.success(`Updated ${sec.sectionKey}.`);
    } finally {
      setSaving(false);
    }
  };

  const savePolicy = async (pol: any) => {
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'policy', ...pol }),
      });
      if (!res.ok) {
        toast.error('Could not save policy.');
        return;
      }
      toast.success(`Updated policy ${pol.slug}.`);
    } finally {
      setSaving(false);
    }
  };

  const togglePinInTier = (pin: string) => {
    if (!activeTier) return;
    const exists = activeTier.pincodes.includes(pin);
    const nextPins = exists
      ? activeTier.pincodes.filter((p: string) => p !== pin)
      : [...activeTier.pincodes, pin];
    setTiers((prev) =>
      prev.map((t) => (t.id === activeTier.id ? { ...t, pincodes: nextPins } : t))
    );
  };

  const saveTier = async () => {
    if (!activeTier) return;
    setSaving(true);
    try {
      const res = await fetch('/api/d2c-admin/settings/delivery', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeTier.id,
          name: activeTier.name,
          note: activeTier.note,
          extraLeadDays: activeTier.extraLeadDays,
          deliveryFeeInr: Math.round((activeTier.deliveryFeePaise || 0) / 100),
          pincodes: activeTier.pincodes,
          isActive: activeTier.isActive,
        }),
      });
      if (!res.ok) {
        toast.error('Could not save delivery tier.');
        return;
      }
      toast.success(`Saved ${activeTier.name} (${activeTier.pincodes.length} pincodes).`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <BlockingSaveOverlay active={saving} />
      <D2cAdminHeader
        title="Storefront CMS, Delivery Zones & Audit"
        subtitle="Control /showcase homepage copy, legal policies, GSTIN/invoice settings, India Post pincodes, and audit trail."
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['sections', 'Homepage & Story CMS'],
            ['brand', 'Brand, GST & Policies'],
            ['delivery', 'Where We Deliver & Slots'],
            ...(canAudit ? [['audit', 'D2C Audit Log']] : []),
          ] as Array<[CmsTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-full text-[12.5px] font-semibold border cursor-pointer ${
              tab === id
                ? 'bg-[#000000] text-white border-[#000000]'
                : 'bg-white text-[#333333] border-[#D8D3CB]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'sections' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((sec, idx) => (
            <div key={sec.id} className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold uppercase tracking-wider text-[#FF7700]">
                  {sec.pageKey} · {sec.sectionKey}
                </span>
                <PillToggle
                  options={[
                    { value: 'on', label: 'Visible' },
                    { value: 'off', label: 'Hidden' },
                  ]}
                  value={sec.isActive ? 'on' : 'off'}
                  onChange={(v) =>
                    setSections((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, isActive: v === 'on' } : x))
                    )
                  }
                />
              </div>
              <input
                type="text"
                value={sec.title}
                onChange={(e) =>
                  setSections((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                  )
                }
                placeholder="Section Headline"
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13.5px] font-semibold"
              />
              <input
                type="text"
                value={sec.subtitle}
                onChange={(e) =>
                  setSections((prev) =>
                    prev.map((x, i) => (i === idx ? { ...x, subtitle: e.target.value } : x))
                  )
                }
                placeholder="Subtitle"
                className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() => saveSection(sec)}
                  className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold cursor-pointer"
                >
                  Save Section
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'brand' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-bold text-[#000000]">Brand, Seller GST &amp; Announcement Bar</h2>
              {canEdit && (
                <button
                  type="button"
                  onClick={saveConfig}
                  className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Save Brand Settings
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Seller Legal Name</label>
                <input
                  value={config.sellerLegalName || ''}
                  onChange={(e) => setConfig({ ...config, sellerLegalName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Seller GSTIN</label>
                <input
                  value={config.sellerGstin || ''}
                  onChange={(e) => setConfig({ ...config, sellerGstin: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Company CIN / Reg. No.</label>
                <input
                  value={config.sellerCin || ''}
                  onChange={(e) => setConfig({ ...config, sellerCin: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Seller State Code (e.g. 24)</label>
                <input
                  value={config.sellerStateCode || '24'}
                  onChange={(e) => setConfig({ ...config, sellerStateCode: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold mb-1">Registered Office &amp; Factory Address</label>
                <input
                  value={config.sellerAddress || ''}
                  onChange={(e) => setConfig({ ...config, sellerAddress: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Support Email</label>
                <input
                  value={config.supportEmail || ''}
                  onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Support Phone</label>
                <input
                  value={config.supportPhone || ''}
                  onChange={(e) => setConfig({ ...config, supportPhone: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Grievance Officer Name</label>
                <input
                  value={config.grievanceOfficerName || ''}
                  onChange={(e) => setConfig({ ...config, grievanceOfficerName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Grievance Officer Email</label>
                <input
                  value={config.grievanceOfficerEmail || ''}
                  onChange={(e) => setConfig({ ...config, grievanceOfficerEmail: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Grievance Officer Phone</label>
                <input
                  value={config.grievanceOfficerPhone || ''}
                  onChange={(e) => setConfig({ ...config, grievanceOfficerPhone: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Free Shipping Threshold (₹)</label>
                <input
                  type="number"
                  value={Math.round((config.freeShippingThresholdPaise ?? 5000000) / 100)}
                  onChange={(e) =>
                    setConfig({ ...config, freeShippingThresholdPaise: Number(e.target.value) * 100 })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">WhatsApp Number</label>
                <input
                  value={config.whatsappNumber || ''}
                  onChange={(e) => setConfig({ ...config, whatsappNumber: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Announcement Bar Text</label>
                <input
                  value={config.announcementText || ''}
                  onChange={(e) => setConfig({ ...config, announcementText: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Google Analytics 4 ID (G-...)</label>
                <input
                  value={config.ga4Id || ''}
                  onChange={(e) => setConfig({ ...config, ga4Id: e.target.value })}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Meta Pixel ID</label>
                <input
                  value={config.metaPixelId || ''}
                  onChange={(e) => setConfig({ ...config, metaPixelId: e.target.value })}
                  placeholder="123456789012345"
                  className="w-full h-10 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {policies.map((pol, idx) => (
              <div key={pol.id} className="bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-3">
                <div className="text-[13px] font-bold text-[#000000]">
                  Policy: {pol.title} (/showcase/policies/{pol.slug})
                </div>
                <textarea
                  rows={4}
                  value={pol.contentMarkdown}
                  onChange={(e) =>
                    setPolicies((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, contentMarkdown: e.target.value } : x))
                    )
                  }
                  className="w-full p-3 rounded-lg border border-[#D8D3CB] text-[12.5px]"
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => savePolicy(pol)}
                    className="h-8 px-3.5 rounded-lg bg-[#000000] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Save Policy
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'delivery' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 bg-white border border-[#E5DFD3] rounded-xl p-4 space-y-4 h-fit">
            <h2 className="text-[15px] font-bold text-[#000000]">Install Slot Limits</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] font-semibold mb-1">Installs / Slot</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={config.perSlotCapacity ?? 2}
                  onChange={(e) => setConfig({ ...config, perSlotCapacity: Number(e.target.value) })}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold mb-1">Lead Days</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={config.installLeadDays ?? 14}
                  onChange={(e) => setConfig({ ...config, installLeadDays: Number(e.target.value) })}
                  className="w-full h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                />
              </div>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={saveConfig}
                className="w-full h-9 rounded-lg bg-[#000000] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                Save Slot Capacity
              </button>
            )}

            <div className="pt-3 border-t border-[#E5DFD3] space-y-2">
              <h3 className="text-[13px] font-bold text-[#000000]">Delivery Tiers</h3>
              {tiers.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTierId(t.id)}
                  className={`w-full p-3 rounded-lg text-left border cursor-pointer ${
                    activeTier?.id === t.id
                      ? 'bg-[#000000] text-white border-[#000000]'
                      : 'bg-[#FAF8F5] text-[#333333] border-[#E5DFD3]'
                  }`}
                >
                  <div className="text-[13px] font-bold">{t.name}</div>
                  <div className={`text-[11.5px] ${activeTier?.id === t.id ? 'text-white/80' : 'text-[#6B7280]'}`}>
                    {t.pincodes.length} pincodes · Fee ₹{Math.round((t.deliveryFeePaise || 0) / 100)}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {activeTier && (
            <div className="lg:col-span-8 bg-white border border-[#E5DFD3] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-bold text-[#000000]">
                    Where We Deliver: {activeTier.name}
                  </h2>
                  <p className="text-[12px] text-[#6B7280]">{activeTier.note}</p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={saveTier}
                    className="h-9 px-4 rounded-lg bg-[#FF7700] text-white text-[13px] font-semibold cursor-pointer"
                  >
                    Save {activeTier.pincodes.length} Pincodes
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={activeState?.state}
                  onChange={(e) => {
                    const st = pincodeDirectory.states.find((x) => x.state === e.target.value);
                    setSelectedStateName(e.target.value);
                    if (st?.cities[0]) setSelectedCityName(st.cities[0].name);
                  }}
                  className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                >
                  {pincodeDirectory.states.map((s) => (
                    <option key={s.state} value={s.state}>
                      {s.state}
                    </option>
                  ))}
                </select>
                <select
                  value={activeCity?.name}
                  onChange={(e) => setSelectedCityName(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-[#D8D3CB] text-[13px]"
                >
                  {(activeState?.cities || []).map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name} ({c.areas.length} pincodes)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[380px] overflow-y-auto pr-1">
                {(activeCity?.areas || []).map(([pin, area]) => {
                  const checked = activeTier.pincodes.includes(pin);
                  return (
                    <label
                      key={pin}
                      className={`p-2.5 rounded-lg border text-[12px] flex items-start gap-2.5 cursor-pointer ${
                        checked ? 'bg-[#FAF8F5] border-[#000000]' : 'bg-white border-[#E5DFD3]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canEdit}
                        onChange={() => togglePinInTier(pin)}
                        className="mt-0.5 accent-[#000000]"
                      />
                      <div>
                        <div className="font-bold text-[#000000]">{pin}</div>
                        <div className="text-[#6B7280] line-clamp-2">{area}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'audit' && canAudit && (
        <div className="bg-white border border-[#E5DFD3] rounded-xl overflow-hidden">
          <table className="w-full text-left text-[12.5px]">
            <thead>
              <tr className="bg-[#FAF8F5] border-b border-[#D8D3CB] text-[11px] font-bold uppercase text-[#6B7280]">
                <th className="py-3 px-4">When</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Area</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE4]">
              {initialAudit.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 px-4 text-[#6B7280]">
                    {new Date(a.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 font-semibold">{a.actorName}</td>
                  <td className="py-2.5 px-4">{a.area}</td>
                  <td className="py-2.5 px-4">{a.action}</td>
                  <td className="py-2.5 px-4 text-[#6B7280]">{a.entityId}</td>
                </tr>
              ))}
              {initialAudit.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#6B7280]">
                    No audit entries logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
