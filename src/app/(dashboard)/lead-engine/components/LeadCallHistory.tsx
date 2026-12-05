'use client';

import React from 'react';
import { PhoneCall, FileText, Sparkles } from 'lucide-react';
import { LeadCallSession, formatDateTimeIST, formatPhoneForDisplay } from './leadHelpers';

interface LeadCallHistoryProps {
  callSessions?: LeadCallSession[];
  isLoading?: boolean;
  compact?: boolean;
}

export default function LeadCallHistory({
  callSessions,
  isLoading = false,
  compact = false,
}: LeadCallHistoryProps) {
  if (isLoading && (!callSessions || callSessions.length === 0)) {
    return (
      <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[11.5px] text-[#8B8778]">
        Loading call recordings and telemetry...
      </div>
    );
  }

  if (!callSessions || callSessions.length === 0) {
    return (
      <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[11.5px] text-[#8B8778]">
        No recorded calls yet for this account.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {callSessions.map((cs) => {
        const outcomeLabel = cs.outcome || cs.detectedOutcome || cs.status;
        return (
          <div
            key={cs.id}
            style={{
              background: '#FAF8F5',
              border: '1px solid #E5DFD3',
              borderRadius: 8,
              padding: compact ? '8px 10px' : '10px 12px',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[#111111]">
                <PhoneCall size={12} className="text-[#FF7700]" />
                <span>{formatPhoneForDisplay(cs.phoneNumber)}</span>
                <span className="text-[#8B8778]">·</span>
                <span className="text-[11px] font-bold text-[#000000]">{outcomeLabel}</span>
                {cs.rep?.name && (
                  <>
                    <span className="text-[#8B8778]">·</span>
                    <span className="text-[11px] text-[#666258]">{cs.rep.name}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10.5px] text-[#8B8778]">
                {cs.durationSeconds > 0 && (
                  <span className="font-mono font-semibold text-[#15803D]">
                    {cs.durationFormatted || `${cs.durationSeconds}s`}
                  </span>
                )}
                <span>{formatDateTimeIST(cs.createdAt)}</span>
              </div>
            </div>

            {cs.quickNotes && (
              <div className="mt-1.5 text-[11.5px] text-[#333333] bg-white px-2.5 py-1.5 rounded border border-[#EAE4D8]">
                {cs.quickNotes}
              </div>
            )}

            {cs.recordingUrl && (
              <div className="mt-2">
                <audio controls src={cs.recordingUrl} style={{ width: '100%', height: 30 }} />
              </div>
            )}

            {cs.aiSummary && (
              <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#166534] bg-[#F0FDF4] px-2.5 py-1.5 rounded border border-[#BBF7D0]">
                <Sparkles size={12} className="shrink-0 mt-0.5" />
                <span>{cs.aiSummary}</span>
              </div>
            )}

            {cs.transcription && !compact && (
              <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#555555] bg-white px-2.5 py-1.5 rounded border border-[#EAE4D8]">
                <FileText size={12} className="shrink-0 mt-0.5 text-[#8B8778]" />
                <span className="whitespace-pre-wrap">{cs.transcription}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
