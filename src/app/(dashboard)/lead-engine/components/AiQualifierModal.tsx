'use client';

import React, { useState } from 'react';
import { X, Sparkles, Copy, Check, Filter } from 'lucide-react';
import { toast } from 'sonner';

interface AiQualifierModalProps {
  pendingAiAuditCount: number;
  aiOptimizedCount: number;
  onClose: () => void;
  onFilterPendingAi: () => void;
}

export default function AiQualifierModal({
  pendingAiAuditCount,
  aiOptimizedCount,
  onClose,
  onFilterPendingAi,
}: AiQualifierModalProps) {
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleCopyPrompt = async () => {
    const prompt =
      'Antigravity, execute autonomous AI lead qualification on all pending leads in the database using dfurn-lead-scout. Inspect their corporate websites, extract decision makers, check MCA statutory records, and update their scale and notable projects.';
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      toast.success('AI qualification prompt copied to clipboard.');
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      toast.error('Failed to copy prompt to clipboard.');
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 16,
          maxWidth: 520,
          width: '100%',
          border: '1px solid #E5DFD3',
          boxShadow: '0 22px 60px rgba(0,0,0,0.32)',
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2">
            <Sparkles size={17} className="text-[#7C3AED]" />
            <div>
              <h3 className="text-[16px] font-extrabold text-[#000000]">
                Antigravity AI Lead Qualification
              </h3>
              <p className="text-[11.5px] text-[#8B8778]">
                Cognitive enrichment via website, LinkedIn, and MCA21 registry
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-[#8B8778] cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <p className="mt-3.5 text-[12.5px] text-[#333333] leading-relaxed">
          Execute autonomous cognitive analysis on pending accounts. Antigravity AI inspects
          websites, verified social channels, Zauba/MCA statutory records, and extracts decision
          maker rosters.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#7C3AED]">
              Pending AI Audit
            </div>
            <div className="text-[22px] font-extrabold text-[#000000] mt-0.5">
              {pendingAiAuditCount}
            </div>
            <div className="text-[11px] text-[#666258]">Unverified leads awaiting analysis</div>
          </div>

          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#15803D]">
              AI Verified
            </div>
            <div className="text-[22px] font-extrabold text-[#15803D] mt-0.5">
              {aiOptimizedCount}
            </div>
            <div className="text-[11px] text-[#666258]">Enriched with source provenance</div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-[#F0ECE4] flex-wrap">
          <button
            type="button"
            onClick={() => {
              onFilterPendingAi();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCD5C4] bg-white text-[12px] font-bold text-[#111111] cursor-pointer"
          >
            <Filter size={13} />
            <span>View Pending AI Leads ({pendingAiAuditCount})</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C3AED] text-white text-[12px] font-bold cursor-pointer border-none"
            >
              {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedPrompt ? 'Copied Prompt' : 'Copy AI Prompt'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#DCD5C4] bg-[#FAF8F5] text-[12px] font-bold text-[#333333] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
