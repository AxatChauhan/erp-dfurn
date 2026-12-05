'use client';

import React from 'react';
import { X, Sparkles } from 'lucide-react';
import { ActiveCallSession, formatPhoneForDisplay } from './leadHelpers';

interface PostCallHudModalProps {
  session: ActiveCallSession;
  hudOutcome: string;
  setHudOutcome: (val: string) => void;
  hudNotes: string;
  setHudNotes: (val: string) => void;
  hudFollowUpDate: string;
  setHudFollowUpDate: (val: string) => void;
  hudAutoAdvance: boolean;
  setHudAutoAdvance: (val: boolean) => void;
  isSubmitting: boolean;
  isAutoDisposing: boolean;
  onTriggerAiDisposition: () => void;
  onSubmitDisposition: () => void;
  onClose: () => void;
}

const OUTCOME_SHORTCUTS = [
  { key: 'INTERESTED_CATALOG', num: '1', label: 'Interested · Send Catalog', bg: '#DCFCE7', text: '#166534', border: '#86EFAC' },
  { key: 'QUOTE_REQUESTED', num: '2', label: 'Quote Requested', bg: '#FFEDD5', text: '#9A3412', border: '#FDBA74' },
  { key: 'FOLLOW_UP', num: '3', label: 'Follow Up Needed', bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
  { key: 'GATEKEEPER', num: '4', label: 'Gatekeeper / Re-route', bg: '#F1F5F9', text: '#334155', border: '#CBD5E1' },
  { key: 'BUSY_CALLBACK', num: '5', label: 'Busy / Call Later', bg: '#F3F4F6', text: '#374151', border: '#E5E7EB' },
  { key: 'NOT_ICP', num: '6', label: 'Not ICP / Wrong #', bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' },
] as const;

export default function PostCallHudModal({
  session,
  hudOutcome,
  setHudOutcome,
  hudNotes,
  setHudNotes,
  hudFollowUpDate,
  setHudFollowUpDate,
  hudAutoAdvance,
  setHudAutoAdvance,
  isSubmitting,
  isAutoDisposing,
  onTriggerAiDisposition,
  onSubmitDisposition,
  onClose,
}: PostCallHudModalProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1450,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 14,
          maxWidth: 520,
          width: '100%',
          border: '1px solid #E5DFD3',
          boxShadow: '0 16px 48px rgba(0,0,0,0.3)',
          padding: 20,
        }}
      >
        <div className="flex items-start justify-between border-b border-[#F0ECE4] pb-2.5 mb-3.5">
          <div>
            <h3 className="text-[16px] font-extrabold text-[#000000]">
              Call Completed: {session.companyName || 'Prospect'}
            </h3>
            <div className="text-[12px] text-[#8B8778] mt-0.5 flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-[#111111]">
                {formatPhoneForDisplay(session.phoneNumber)}
              </span>
              <span>·</span>
              <span
                className="font-bold"
                style={{ color: session.durationSeconds ? '#15803D' : '#D97706' }}
              >
                {session.durationSeconds
                  ? `Duration: ${session.durationFormatted || `${session.durationSeconds}s`}`
                  : 'Duration: Awaiting Mobile Sync...'}
              </span>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-[#8B8778] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        {session.aiDispositionReady && (
          <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3 py-2 mb-3 flex items-center justify-between text-[11.5px] font-bold text-[#166534]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#16A34A]" />
              AI Auto-Disposition Applied
            </span>
          </div>
        )}

        {session.recordingUrl && (
          <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-lg p-2.5 mb-3">
            <div className="text-[10px] font-bold text-[#8B8778] uppercase mb-1 flex items-center justify-between">
              <span>Cloud Call Recording</span>
              <span className="text-[#16A34A]">Supabase Storage</span>
            </div>
            <audio controls src={session.recordingUrl} style={{ width: '100%', height: 32 }} />
          </div>
        )}

        {session.transcription && (
          <div className="bg-[#FAF8F5] border border-[#E5DFD3] rounded-lg p-2.5 mb-3 text-[11px] text-[#444444]">
            <div className="text-[10px] font-bold text-[#8B8778] uppercase mb-0.5">
              Call Audio Transcription
            </div>
            <div>{session.transcription}</div>
          </div>
        )}

        <div className="mb-3">
          <button
            type="button"
            onClick={onTriggerAiDisposition}
            disabled={isAutoDisposing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#DCD5C4] bg-[#FAF8F5] text-[11px] font-bold text-[#333333] cursor-pointer disabled:opacity-50"
          >
            <Sparkles size={12} className="text-[#FF7700]" />
            <span>
              {isAutoDisposing
                ? 'Analyzing Call Audio...'
                : session.aiDispositionReady
                ? 'Re-analyze Audio with AI'
                : 'Analyze Audio with AI'}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3.5">
          {OUTCOME_SHORTCUTS.map((item) => {
            const active = hudOutcome === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setHudOutcome(item.key)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: active ? '2px solid #000000' : `1px solid ${item.border}`,
                  background: active ? item.bg : '#FAF8F5',
                  color: item.text,
                  fontSize: 12,
                  fontWeight: 700,
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>{item.label}</span>
                <span className="text-[10px] bg-black/10 px-1.5 py-0.5 rounded">[{item.num}]</span>
              </button>
            );
          })}
        </div>

        <div className="mb-3">
          <input
            type="text"
            placeholder="Quick call notes (e.g. asked to call back at 4pm)..."
            value={hudNotes}
            onChange={(e) => setHudNotes(e.target.value)}
            className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12.5px]"
          />
        </div>

        {(hudOutcome === 'FOLLOW_UP' || hudOutcome === 'BUSY_CALLBACK' || hudFollowUpDate) && (
          <div className="mb-3">
            <label className="block text-[10.5px] font-bold text-[#8B8778] uppercase mb-1">
              Next Follow-Up Date & Time
            </label>
            <input
              type="datetime-local"
              value={hudFollowUpDate}
              onChange={(e) => setHudFollowUpDate(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12px]"
            />
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#F0ECE4] pt-3">
          <label className="flex items-center gap-1.5 text-[12px] text-[#555555] cursor-pointer">
            <input
              type="checkbox"
              checked={hudAutoAdvance}
              onChange={(e) => setHudAutoAdvance(e.target.checked)}
            />
            <span>Auto-Advance to Next Lead</span>
          </label>

          <button
            type="button"
            onClick={onSubmitDisposition}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-lg bg-[#000000] text-white text-[12.5px] font-bold cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Recording...' : 'Save & Continue [Enter]'}
          </button>
        </div>
      </div>
    </div>
  );
}
