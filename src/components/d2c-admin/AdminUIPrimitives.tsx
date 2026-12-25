'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Info, Loader2, ExternalLink } from 'lucide-react';

export function BlockingSaveOverlay({ active, label = 'Saving changes...' }: { active: boolean; label?: string }) {
  if (!active) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[120] bg-black/30 backdrop-blur-[1px] flex items-center justify-center"
    >
      <div className="bg-white border border-[#D8D3CB] rounded-xl px-6 py-4 shadow-xl flex items-center gap-3 text-[#000000]">
        <Loader2 size={18} className="animate-spin text-[#FF7700]" />
        <span className="text-[14px] font-semibold">{label}</span>
      </div>
    </div>
  );
}

export function InfoPopover({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        aria-label="More information"
        className="w-5 h-5 rounded-full border border-[#D8D3CB] bg-[#FAF8F5] text-[#333333] hover:border-[#000000] inline-flex items-center justify-center cursor-pointer"
      >
        <Info size={12} />
      </button>
      {open && (
        <span className="absolute left-0 top-7 z-40 w-64 p-3 rounded-xl bg-[#000000] text-white text-[12px] leading-relaxed shadow-lg">
          {text}
        </span>
      )}
    </span>
  );
}

export function PillToggle<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1.5" role="radiogroup">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-colors cursor-pointer ${
              active
                ? 'bg-[#000000] text-white border-[#000000]'
                : 'bg-white text-[#333333] border-[#D8D3CB] hover:border-[#000000]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export type TriTone = 'green' | 'orange' | 'red' | 'neutral';

export function StatusBadge({ tone, label }: { tone: TriTone; label: string }) {
  const cls =
    tone === 'green'
      ? 'bg-[#E9F7EF] text-[#27AE60] border-[#BCE6CE]'
      : tone === 'orange'
        ? 'bg-[#FFF3E6] text-[#FF7700] border-[#FFD3AD]'
        : tone === 'red'
          ? 'bg-[#FDEDEC] text-[#E74C3C] border-[#F5B7B1]'
          : 'bg-[#FAF8F5] text-[#333333] border-[#D8D3CB]';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${cls}`}>
      {label}
    </span>
  );
}

export function D2cAdminHeader({
  title,
  subtitle,
  infoText,
  actions,
}: {
  title: string;
  subtitle?: string;
  infoText?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5DFD3]">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="text-[22px] font-bold text-[#000000] tracking-tight">{title}</h1>
          {infoText ? <InfoPopover text={infoText} /> : null}
        </div>
        {subtitle ? <p className="text-[13px] text-[#6B7280]">{subtitle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <Link
          href="/showcase"
          target="_blank"
          rel="noopener noreferrer"
          className="h-9 px-3.5 rounded-lg border border-[#D8D3CB] bg-white hover:border-[#000000] text-[#333333] text-[12.5px] font-semibold inline-flex items-center gap-1.5"
        >
          <span>View /showcase</span>
          <ExternalLink size={13} />
        </Link>
        {actions}
      </div>
    </div>
  );
}

export function formatRupeesFromPaise(paise: number | null | undefined): string {
  if (paise == null || !Number.isFinite(paise)) return '–';
  return `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
}
