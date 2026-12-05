'use client';

import React, { useState } from 'react';
import { X, Star } from 'lucide-react';
import { LeadItem } from './leadHelpers';

interface AdminNoteModalProps {
  lead: LeadItem;
  onClose: () => void;
  onSave: (leadId: string, payload: { bossNotes: string; bossPriority: 'HIGH' | 'NORMAL' | 'LOW' }) => Promise<void>;
}

export default function AdminNoteModal({ lead, onClose, onSave }: AdminNoteModalProps) {
  const [noteInput, setNoteInput] = useState(lead.bossNotes || '');
  const [priority, setPriority] = useState<'HIGH' | 'NORMAL' | 'LOW'>(
    (lead.bossPriority as 'HIGH' | 'NORMAL' | 'LOW') || 'HIGH'
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave(lead.id, { bossNotes: noteInput.trim(), bossPriority: priority });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1400,
        background: 'rgba(0,0,0,0.58)',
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
          borderRadius: 14,
          maxWidth: 460,
          width: '100%',
          border: '1px solid #E5DFD3',
          boxShadow: '0 18px 48px rgba(0,0,0,0.28)',
          padding: 20,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2">
            <Star size={16} className="text-[#FF7700]" />
            <h3 className="text-[15px] font-extrabold text-[#000000]">
              Manager Directive: {lead.companyName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#8B8778] hover:text-[#000000] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2">
            Priority Level
          </div>
          <div className="flex items-center gap-2">
            {(['HIGH', 'NORMAL', 'LOW'] as const).map((level) => {
              const active = priority === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriority(level)}
                  style={{
                    flex: 1,
                    padding: '7px 10px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: active ? '#000000' : '#FAF8F5',
                    color: active ? '#FFFFFF' : '#333333',
                    border: active ? '1px solid #000000' : '1px solid #DCD5C4',
                  }}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="admin-directive-notes"
            className="block text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1.5"
          >
            Instructions for Assigned Caller
          </label>
          <textarea
            id="admin-directive-notes"
            rows={4}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Specify target furniture scope, key stakeholder, or follow-up priority..."
            className="w-full rounded-lg border border-[#DCD5C4] p-2.5 text-[12.5px] text-[#111111] focus:outline-none focus:border-[#000000]"
          />
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#DCD5C4] bg-[#FAF8F5] text-[12px] font-bold text-[#333333] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-4 py-2 rounded-lg bg-[#000000] text-white text-[12px] font-bold cursor-pointer disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save Directive'}
          </button>
        </div>
      </form>
    </div>
  );
}
