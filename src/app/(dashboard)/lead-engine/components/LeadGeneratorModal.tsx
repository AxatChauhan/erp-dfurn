'use client';

import React, { useState } from 'react';
import { X, Play, Sparkles } from 'lucide-react';
import { LEAD_CATEGORIES, ZONES } from '@/lib/lead-engine/config';
import { SalespersonOption } from './leadHelpers';

interface LeadGeneratorModalProps {
  salespersons: SalespersonOption[];
  isStarting: boolean;
  onClose: () => void;
  onStartJob: (payload: {
    batchName: string;
    category: string;
    zone: string;
    query: string;
    targetLimit: number;
    assignedToId: string;
  }) => Promise<void>;
}

export default function LeadGeneratorModal({
  salespersons,
  isStarting,
  onClose,
  onStartJob,
}: LeadGeneratorModalProps) {
  const [batchName, setBatchName] = useState('');
  const [category, setCategory] = useState('CORPORATE_OFFICE');
  const [zone, setZone] = useState('Bodakdev');
  const [customQuery, setCustomQuery] = useState('');
  const [targetLimit, setTargetLimit] = useState(15);
  const [assignedToId, setAssignedToId] = useState('');

  const catConfig = LEAD_CATEGORIES[category] || LEAD_CATEGORIES.CORPORATE_OFFICE;
  const shortCatLabel = catConfig?.label.replace(/\(.*?\)/g, '').trim() || 'Corporate Offices';
  const dateLabel = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
  const defaultBatchPlaceholder = `${zone} · ${shortCatLabel} · ${dateLabel}`;
  const searchKeyword = catConfig?.searchKeyword || shortCatLabel || 'corporate offices';
  const defaultCity = /gift\s*city|infocity|gandhinagar/i.test(zone) ? 'Gandhinagar' : 'Ahmedabad';
  const cleanedCustom = customQuery.trim().replace(/\((?:priority|b2b)\)/gi, '').trim();
  const isBareLocation =
    cleanedCustom.length > 0 &&
    cleanedCustom.split(/\s+/).length < 2 &&
    !/companies|offices|factory|factories|hospital|hotel|hostel|coworking|architect|college|institute/i.test(cleanedCustom);
  const effectiveQueryPreview = cleanedCustom
    ? isBareLocation
      ? `${searchKeyword} ${cleanedCustom}`
      : cleanedCustom
    : zone.toLowerCase().includes(defaultCity.toLowerCase())
    ? `${searchKeyword} ${zone}`
    : `${searchKeyword} ${zone} ${defaultCity}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onStartJob({
      batchName: batchName.trim(),
      category,
      zone,
      query: customQuery.trim(),
      targetLimit,
      assignedToId,
    });
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          background: '#FFFFFF',
          borderRadius: 16,
          maxWidth: 540,
          width: '100%',
          border: '1px solid #E5DFD3',
          boxShadow: '0 22px 60px rgba(0,0,0,0.32)',
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className="text-[#FF7700]" />
            <div>
              <h3 className="text-[16px] font-extrabold text-[#000000]">
                Launch B2B Lead Discovery Sweep
              </h3>
              <p className="text-[11.5px] text-[#8B8778]">
                Bounded zero-fee Google Maps + MCA enrichment pipeline
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-[#8B8778] cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
            Batch Name (For Batch View Classification)
          </label>
          <input
            type="text"
            value={batchName}
            onChange={(e) => setBatchName(e.target.value)}
            placeholder={defaultBatchPlaceholder}
            maxLength={80}
            className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12.5px] text-[#111111]"
          />
          <p className="mt-1 text-[11px] text-[#8B8778]">
            Leave blank to auto-name as <span className="font-semibold text-[#333333]">{defaultBatchPlaceholder}</span>
          </p>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
              Target Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] bg-white text-[12.5px] text-[#111111]"
            >
              {Object.entries(LEAD_CATEGORIES).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
              City / Commercial Zone
            </label>
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] bg-white text-[12.5px] text-[#111111]"
            >
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
            Custom Search Override (Optional)
          </label>
          <input
            type="text"
            value={customQuery}
            onChange={(e) => setCustomQuery(e.target.value)}
            placeholder="e.g. IT parks in GIFT City Gandhinagar"
            className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12.5px] text-[#111111]"
          />
          <div className="mt-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[11px] text-[#666258]">
            <span className="font-bold text-[#111111]">Maps query preview: </span>
            <span>{effectiveQueryPreview}</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
              Target Lead Count (1 to 300)
            </label>
            <input
              type="number"
              min={1}
              max={300}
              value={targetLimit}
              onChange={(e) => setTargetLimit(Math.max(1, Math.min(300, Number(e.target.value) || 10)))}
              className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12.5px] text-[#111111]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
              Auto-Assign To Caller (Optional)
            </label>
            <select
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] bg-white text-[12.5px] text-[#111111]"
            >
              <option value="">Leave Unassigned (General Queue)</option>
              {salespersons.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} ({sp.employeeCode})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 pt-3 border-t border-[#F0ECE4]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#DCD5C4] bg-[#FAF8F5] text-[12px] font-bold text-[#333333] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isStarting}
            className="le-btn-primary"
          >
            <Play size={14} />
            <span>{isStarting ? 'Starting Sweep...' : 'Start Discovery'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
