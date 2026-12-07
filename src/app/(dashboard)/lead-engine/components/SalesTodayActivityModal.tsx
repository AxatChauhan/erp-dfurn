'use client';

import React, { useEffect, useState } from 'react';
import {
  CalendarCheck,
  Clock,
  MapPin,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatCallOutcomeLabel, formatDateTimeIST, formatPhoneForDisplay } from './leadHelpers';

interface SalesTodayActivityModalProps {
  onClose: () => void;
}

export default function SalesTodayActivityModal({ onClose }: SalesTodayActivityModalProps) {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<'all' | 'calls' | 'texts' | 'visits'>('all');

  const fetchToday = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/lead-engine/today-activity');
      if (!res.ok) throw new Error('Failed to load today activity');
      setData(await res.json());
    } catch (err: any) {
      toast.error(err?.message || 'Unable to load today activity');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchToday();
  }, []);

  const summary = data?.summary || {};
  const calls: any[] = Array.isArray(data?.calls) ? data.calls : [];
  const texts: any[] = Array.isArray(data?.texts) ? data.texts : [];
  const visits: any[] = Array.isArray(data?.visits) ? data.visits : [];

  const timeline = [
    ...calls.map((c) => ({ ...c, kind: 'CALL' as const })),
    ...texts.map((t) => ({ ...t, kind: 'TEXT' as const })),
    ...visits.map((v) => ({ ...v, kind: 'VISIT' as const })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const visibleItems =
    tab === 'calls'
      ? calls.map((c) => ({ ...c, kind: 'CALL' as const }))
      : tab === 'texts'
      ? texts.map((t) => ({ ...t, kind: 'TEXT' as const }))
      : tab === 'visits'
      ? visits.map((v) => ({ ...v, kind: 'VISIT' as const }))
      : timeline;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1350,
        background: 'rgba(0,0,0,0.62)',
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
          maxWidth: 760,
          width: '100%',
          maxHeight: '88vh',
          overflowY: 'auto',
          border: '1px solid #E5DFD3',
          boxShadow: '0 24px 72px rgba(0,0,0,0.35)',
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-[#F0ECE4]">
          <div>
            <h3 className="text-[17px] font-extrabold text-[#000000] flex items-center gap-2">
              <CalendarCheck size={18} className="text-[#FF7700]" />
              <span>Today&apos;s Activity</span>
            </h3>
            <p className="text-[12px] text-[#8B8778] mt-0.5">
              {data?.repName || 'Sales Rep'} - {data?.dateLabelIst || 'Today (IST)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchToday}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCD5C4] text-[11px] font-bold text-[#333333] cursor-pointer bg-white"
            >
              <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-[#8B8778] hover:text-[#000000] cursor-pointer p-1"
              aria-label="Close today activity"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4D8]">
            <div className="text-[10px] font-bold uppercase text-[#8B8778]">Calls Today</div>
            <div className="text-[22px] font-extrabold text-[#000000] mt-0.5">
              {summary.callsCount ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4D8]">
            <div className="text-[10px] font-bold uppercase text-[#8B8778]">Texts Sent Today</div>
            <div className="text-[22px] font-extrabold text-[#000000] mt-0.5">
              {summary.textsCount ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4D8]">
            <div className="text-[10px] font-bold uppercase text-[#8B8778]">Leads Contacted</div>
            <div className="text-[22px] font-extrabold text-[#000000] mt-0.5">
              {summary.touchedLeadsCount ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4D8]">
            <div className="text-[10px] font-bold uppercase text-[#8B8778]">Follow-Ups Due</div>
            <div className="text-[22px] font-extrabold text-[#FF7700] mt-0.5">
              {summary.followUpsDueCount ?? 0}
            </div>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 mt-4 flex-wrap">
          {(
            [
              { key: 'all', label: `All (${timeline.length})` },
              { key: 'calls', label: `Calls (${calls.length})` },
              { key: 'texts', label: `Texts (${texts.length})` },
              { key: 'visits', label: `Site Visits (${visits.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`px-3 py-1.5 rounded-full text-[11.5px] font-bold border cursor-pointer ${
                  active
                    ? 'bg-[#000000] text-white border-[#000000]'
                    : 'bg-white text-[#555555] border-[#DCD5C4]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Timeline List */}
        <div className="mt-4 space-y-2.5">
          {isLoading ? (
            <div className="py-12 text-center text-[13px] text-[#8B8778]">
              Loading your activity for today...
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="py-12 text-center rounded-xl border border-dashed border-[#DCD5C4] text-[13px] text-[#8B8778]">
              No calls, texts, or site visits logged yet today.
            </div>
          ) : (
            visibleItems.map((entry) => (
              <div
                key={`${entry.kind}-${entry.id}`}
                className="p-3 rounded-xl border border-[#EAE4D8] bg-[#FFFFFF] flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {entry.kind === 'CALL' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[10px] font-bold">
                        <PhoneCall size={10} /> CALL ({entry.durationFormatted})
                      </span>
                    )}
                    {entry.kind === 'TEXT' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[10px] font-bold">
                        <MessageSquare size={10} /> {entry.channel || 'WHATSAPP'}
                      </span>
                    )}
                    {entry.kind === 'VISIT' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFF5EB] text-[#C2410C] border border-[#FED7AA] text-[10px] font-bold">
                        <MapPin size={10} /> VISIT ({entry.status})
                      </span>
                    )}
                    <span className="font-bold text-[13px] text-[#000000]">
                      {entry.companyName}
                    </span>
                    {entry.leadCode && (
                      <span className="font-mono text-[10.5px] text-[#8B8778]">
                        {entry.leadCode}
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-[#555555] mt-1">
                    {entry.kind === 'CALL' && (
                      <>
                        {formatPhoneForDisplay(entry.phoneNumber)} -{' '}
                        <strong>{formatCallOutcomeLabel(entry.outcome)}</strong>
                        {entry.quickNotes ? ` - ${entry.quickNotes}` : ''}
                      </>
                    )}
                    {entry.kind === 'TEXT' && (
                      <>
                        {formatPhoneForDisplay(entry.recipientPhone)} - {entry.messageContent}
                      </>
                    )}
                    {entry.kind === 'VISIT' && (
                      <>{entry.visitNotes || `Site visit ${entry.visitCode}`}</>
                    )}
                  </div>
                </div>
                <div className="text-[11px] text-[#8B8778] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                  <Clock size={11} />
                  {formatDateTimeIST(entry.at)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
