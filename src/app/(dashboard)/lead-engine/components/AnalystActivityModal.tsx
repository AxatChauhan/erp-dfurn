'use client';

import React, { useEffect, useState } from 'react';
import { X, RefreshCw, Headphones, PhoneCall, MapPin, Eye, CheckCircle, Building2, Users } from 'lucide-react';
import { toast } from 'sonner';
import {
  formatCallOutcomeLabel,
  formatDateTimeIST,
  formatPhoneForDisplay,
  normalizeSiteVisitMeasurements,
  normalizeSiteVisitProducts,
} from './leadHelpers';

interface AnalystActivityModalProps {
  onClose: () => void;
}

type AnalystTab = 'calls' | 'visits' | 'analysts' | 'locations' | 'outcomes' | 'categories';

export default function AnalystActivityModal({ onClose }: AnalystActivityModalProps) {
  const [metrics, setMetrics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<AnalystTab>('calls');
  const [expandedCallId, setExpandedCallId] = useState<string | null>(null);

  const fetchMetrics = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/lead-engine/analyst-metrics');
      if (!res.ok) throw new Error('Failed to load analyst metrics');
      const data = await res.json();
      setMetrics(data);
    } catch (err: any) {
      toast.error(err?.message || 'Error loading analyst metrics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  const summary = metrics?.summary || {};
  const analysts: any[] = Array.isArray(metrics?.analysts) ? metrics.analysts : [];
  const dutyLogs: any[] = Array.isArray(metrics?.dutyLogs) ? metrics.dutyLogs : [];
  const recentCalls: any[] = Array.isArray(metrics?.recentCalls) ? metrics.recentCalls : [];
  const siteVisits: any[] = Array.isArray(metrics?.siteVisits) ? metrics.siteVisits : [];
  const locationBreakdown: any[] = Array.isArray(metrics?.locationBreakdown) ? metrics.locationBreakdown : [];
  const outcomeBreakdown: any[] = Array.isArray(metrics?.outcomeBreakdown) ? metrics.outcomeBreakdown : [];
  const categoryBreakdown: any[] = Array.isArray(metrics?.categoryBreakdown) ? metrics.categoryBreakdown : [];

  const tabs: Array<{ key: AnalystTab; label: string; count: number; icon: React.ReactNode }> = [
    { key: 'calls', label: 'Calls & Recordings', count: recentCalls.length, icon: <PhoneCall size={12} /> },
    { key: 'visits', label: 'Site Visits & Photos', count: siteVisits.length, icon: <Eye size={12} /> },
    { key: 'analysts', label: 'Analyst Performance', count: analysts.length, icon: <Users size={12} /> },
    { key: 'locations', label: 'Location & Zones', count: locationBreakdown.length, icon: <MapPin size={12} /> },
    { key: 'outcomes', label: 'Outcomes', count: outcomeBreakdown.length, icon: <CheckCircle size={12} /> },
    { key: 'categories', label: 'Categories', count: categoryBreakdown.length, icon: <Building2 size={12} /> },
  ];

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
          maxWidth: 960,
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          border: '1px solid #E5DFD3',
          boxShadow: '0 24px 72px rgba(0,0,0,0.35)',
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between pb-3 border-b border-[#F0ECE4]">
          <div className="flex items-center gap-2.5">
            <Headphones size={18} className="text-[#FF7700]" />
            <div>
              <h3 className="text-[17px] font-extrabold text-[#000000]">
                Team Calling &amp; Visit Activity
              </h3>
              <p className="text-[12px] text-[#8B8778]">
                Live calling volume, talk time duration, transcripts, and field visit check-ins
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchMetrics}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#DCD5C4] text-[12px] font-semibold text-[#333333] cursor-pointer"
            >
              <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button type="button" onClick={onClose} className="text-[#8B8778] cursor-pointer p-1">
              <X size={18} />
            </button>
          </div>
        </div>

        {isLoading && !metrics ? (
          <div className="py-16 text-center text-[#8B8778] text-[13px]">
            Loading activity...
          </div>
        ) : (
          <div className="mt-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]">
                <div className="text-[10.5px] font-bold uppercase text-[#8B8778]">Total Calls</div>
                <div className="text-[22px] font-extrabold text-[#000000] mt-1">
                  {summary.totalCalls || 0}
                </div>
                <div className="text-[11px] text-[#666258]">
                  {summary.connectedCalls || 0} connected · {summary.missedCalls || 0} missed
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]">
                <div className="text-[10.5px] font-bold uppercase text-[#15803D]">Total Talk Time</div>
                <div className="text-[22px] font-extrabold text-[#15803D] mt-1">
                  {summary.formattedTotalDuration || '0s'}
                </div>
                <div className="text-[11px] text-[#666258]">
                  {summary.recordingsCount || 0} audio · {summary.transcribedCount || 0} transcripts
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]">
                <div className="text-[10.5px] font-bold uppercase text-[#FF7700]">Calls Today</div>
                <div className="text-[22px] font-extrabold text-[#FF7700] mt-1">
                  {summary.callsToday || 0}
                </div>
                <div className="text-[11px] text-[#666258]">Active daily outreach</div>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]">
                <div className="text-[10.5px] font-bold uppercase text-[#111111]">Site Visits</div>
                <div className="text-[22px] font-extrabold text-[#000000] mt-1">
                  {summary.siteVisitsCount || 0}
                </div>
                <div className="text-[11px] text-[#666258]">
                  {summary.sitePhotosCount || 0} uploaded photos · {summary.totalAssignedLeads || 0} assigned
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-b border-[#F0ECE4] pb-3 flex-wrap">
              {tabs.map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '6px 12px',
                      borderRadius: 9999,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: active ? '#000000' : '#FAF8F5',
                      color: active ? '#FFFFFF' : '#444444',
                      border: active ? '1px solid #000000' : '1px solid #E5DFD3',
                    }}
                  >
                    <span style={{ color: active ? '#FF7700' : '#8B8778', display: 'inline-flex' }}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                    <span
                      style={{
                        fontSize: 10.5,
                        padding: '0 6px',
                        borderRadius: 8,
                        background: active ? '#333333' : '#FFFFFF',
                        color: active ? '#FFFFFF' : '#666258',
                      }}
                    >
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              {tab === 'analysts' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {analysts.length === 0 ? (
                      <div className="text-[12px] text-[#8B8778]">No caller telemetry recorded yet.</div>
                    ) : (
                      analysts.map((a: any, idx: number) => (
                        <div
                          key={a.userId || a.employeeId || a.name || idx}
                          className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] font-bold text-[#000000]">{a.name}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    a.isOnDuty
                                      ? 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]'
                                      : 'bg-[#F4F3ED] text-[#666258] border-[#E5DFD3]'
                                  }`}
                                >
                                  {a.isOnDuty ? 'ON DUTY' : 'OFF DUTY'}
                                </span>
                              </div>
                              <div className="text-[10.5px] text-[#8B8778]">
                                @{a.username} · {String(a.role || '').replace(/_/g, ' ')}
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-[11px] font-bold text-[#111111]">
                                {a.assignedLeadsCount || 0} leads
                              </span>
                              <div className="text-[10px] font-semibold text-[#15803D]">
                                {a.qualifiedCount || 0} qual · {a.convertedCount || 0} conv
                              </div>
                            </div>
                          </div>
                          {(a.dutyStartedAt || a.dutyEndedAt) && (
                            <div className="mt-2 pt-2 border-t border-[#EAE5DC] flex items-center justify-between gap-2 text-[10.5px] text-[#666258] flex-wrap">
                              <span>
                                Clock In:{' '}
                                <strong className="text-[#111111]">
                                  {a.dutyStartedAt ? formatDateTimeIST(a.dutyStartedAt) : '-'}
                                </strong>
                              </span>
                              <span>
                                Clock Out:{' '}
                                <strong className="text-[#111111]">
                                  {a.dutyEndedAt ? formatDateTimeIST(a.dutyEndedAt) : '-'}
                                </strong>
                              </span>
                            </div>
                          )}
                          <div className="mt-2.5 grid grid-cols-4 gap-2 text-[11.5px]">
                            <div>
                              <div className="text-[#8B8778]">Calls (Today)</div>
                              <div className="font-bold text-[#111111]">
                                {a.totalCalls || 0}{' '}
                                <span className="text-[#FF7700]">({a.callsToday || 0})</span>
                              </div>
                            </div>
                            <div>
                              <div className="text-[#8B8778]">Connect Rate</div>
                              <div className="font-bold text-[#15803D]">{a.connectRate || 0}%</div>
                            </div>
                            <div>
                              <div className="text-[#8B8778]">Audio / Text</div>
                              <div className="font-bold text-[#111111]">
                                {a.recordingsCount || 0} / {a.transcribedCount || 0}
                              </div>
                            </div>
                            <div>
                              <div className="text-[#8B8778]">Talk Time</div>
                              <div className="font-bold text-[#111111]">
                                {a.formattedTotalTime || '0s'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {dutyLogs.length > 0 && (
                    <div className="pt-3 border-t border-[#EFECE4]">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[#8B8778] mb-2">
                        Shift Clock-In / Clock-Out &amp; Session Log
                      </div>
                      <div className="flex flex-col gap-1.5 max-h-[190px] overflow-y-auto">
                        {dutyLogs.map((ev: any) => (
                          <div
                            key={ev.id}
                            className="px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3] flex items-center justify-between gap-2 text-[11.5px] flex-wrap"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                  ev.eventType === 'DUTY_STARTED'
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : ev.eventType === 'DUTY_ENDED'
                                      ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                      : 'bg-[#F4F3ED] text-[#333333]'
                                }`}
                              >
                                {ev.eventType}
                              </span>
                              <span className="font-bold text-[#000000]">{ev.employeeName}</span>
                              <span className="text-[#666258]">{ev.description}</span>
                            </div>
                            <span className="text-[10.5px] text-[#8B8778]">
                              {formatDateTimeIST(ev.createdAt)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === 'calls' && (
                <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto">
                  {recentCalls.length === 0 ? (
                    <div className="text-[12px] text-[#8B8778]">No calls logged yet.</div>
                  ) : (
                    recentCalls.map((call: any) => {
                      const hasDetails = Boolean(
                        call.recordingUrl || call.transcription || call.aiSummary || call.quickNotes
                      );
                      const isExpanded = expandedCallId === call.id;
                      return (
                        <div
                          key={call.id}
                          className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]"
                        >
                          <div
                            className={`flex items-center justify-between gap-2 flex-wrap ${
                              hasDetails ? 'cursor-pointer' : ''
                            }`}
                            onClick={() =>
                              hasDetails && setExpandedCallId(isExpanded ? null : call.id)
                            }
                          >
                            <div className="flex items-center gap-2 text-[12px] flex-wrap">
                              <PhoneCall size={13} className="text-[#FF7700]" />
                              <span className="font-bold text-[#000000]">
                                {call.companyName || 'Lead'}
                              </span>
                              <span className="text-[#666258]">· {call.callerName}</span>
                              <span className="font-mono text-[#333333]">
                                {formatPhoneForDisplay(call.phoneNumber)}
                              </span>
                              {(call.zone || call.city) && (
                                <span className="text-[10.5px] text-[#8B8778]">
                                  · {[call.zone, call.city].filter(Boolean).join(', ')}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-[#8B8778]">
                              <span className="font-bold text-[#000000]">
                                {String(call.outcome || call.status || '').replace(/_/g, ' ')}
                              </span>
                              <span>· {call.latestLeadDurationFormatted || call.durationFormatted || '0s'}</span>
                              <span>· {formatDateTimeIST(call.connectedAt || call.createdAt)}</span>
                            </div>
                          </div>

                          {(isExpanded || call.recordingUrl) && hasDetails && (
                            <div className="mt-2.5 flex flex-col gap-2">
                              {call.recordingUrl && (
                                <audio controls preload="none" src={call.recordingUrl} style={{ width: '100%', height: 30 }} />
                              )}
                              {isExpanded && call.transcription && (
                                <div className="p-2 rounded-lg bg-white border border-[#E5DFD3] text-[11.5px] text-[#333333]">
                                  <div className="text-[10px] font-bold uppercase text-[#8B8778] mb-0.5">
                                    Call Transcript
                                  </div>
                                  <div className="whitespace-pre-wrap">{call.transcription}</div>
                                </div>
                              )}
                              {isExpanded && (call.aiSummary || call.quickNotes) && (
                                <div className="p-2 rounded-lg bg-white border border-[#E5DFD3] text-[11.5px] text-[#333333]">
                                  {call.aiSummary && (
                                    <div>
                                      <strong>AI Summary:</strong> {call.aiSummary}
                                    </div>
                                  )}
                                  {call.quickNotes && call.quickNotes !== call.aiSummary && (
                                    <div className="mt-0.5">
                                      <strong>Notes:</strong> {call.quickNotes}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'visits' && (
                <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto">
                  {siteVisits.length === 0 ? (
                    <div className="text-[12px] text-[#8B8778]">No field site visits logged yet.</div>
                  ) : (
                    siteVisits.map((visit: any) => {
                      const visitProducts = normalizeSiteVisitProducts(visit.productRequirements);
                      const visitMeasurements = normalizeSiteVisitMeasurements(visit.measurements);
                      return (
                        <div
                          key={visit.id}
                          className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]"
                        >
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 text-[12px]">
                              <MapPin size={13} className="text-[#FF7700]" />
                              <span className="font-bold text-[#000000]">{visit.companyName}</span>
                              <span className="text-[#666258]">({visit.visitCode})</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-[#DCD5C4]">
                                {visit.status}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#8B8778]">
                              {visit.repName} · {formatDateTimeIST(visit.scheduledAt)}
                            </span>
                          </div>
                          {visitProducts.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {visitProducts.map((p, idx) => (
                                <span
                                  key={`${visit.id}-vp-${idx}`}
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white border border-[#EAE4D8] text-[11px] text-[#111111]"
                                >
                                  <strong>{p.productName}</strong>
                                  {p.productCode && <span className="font-mono text-[#666258]">({p.productCode})</span>}
                                  <span className="px-1.5 py-0.5 rounded bg-[#000000] text-white text-[10px] font-bold">
                                    Qty {p.quantity}
                                  </span>
                                  {p.dimensionsLabel && (
                                    <span className="font-mono text-[10px] text-[#666258]">
                                      {p.dimensionsLabel}
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}
                          {visitMeasurements.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {visitMeasurements.map((m, idx) => (
                                <span
                                  key={`${visit.id}-vm-${idx}`}
                                  className="px-2 py-0.5 rounded bg-white border border-[#EAE4D8] text-[10.5px] text-[#444444]"
                                >
                                  {m.areaName}: {m.dimensionsLabel || '–'}
                                </span>
                              ))}
                            </div>
                          )}
                          {visit.visitNotes && (
                            <div className="mt-1.5 text-[11.5px] text-[#333333]">{visit.visitNotes}</div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'locations' && (
                <div className="border border-[#E5DFD3] rounded-xl overflow-x-auto max-h-[380px] overflow-y-auto">
                  {locationBreakdown.length === 0 ? (
                    <div className="p-8 text-center text-[12px] text-[#8B8778]">
                      No location or zone records found.
                    </div>
                  ) : (
                    <table className="w-full border-collapse text-[12px]">
                      <thead>
                        <tr className="bg-[#FAF8F5] border-b border-[#E5DFD3] text-left text-[10.5px] uppercase text-[#8B8778]">
                          <th className="p-2.5">Zone / City</th>
                          <th className="p-2.5 text-center">Leads</th>
                          <th className="p-2.5 text-center">Calls</th>
                          <th className="p-2.5 text-center">Connected</th>
                          <th className="p-2.5 text-right">Talk Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {locationBreakdown.map((loc: any, idx: number) => (
                          <tr key={idx} className="border-b border-[#F0ECE4]">
                            <td className="p-2.5">
                              <div className="font-bold text-[#000000]">{loc.zone}</div>
                              <div className="text-[10.5px] text-[#8B8778]">{loc.city}</div>
                            </td>
                            <td className="p-2.5 text-center font-bold text-[#000000]">{loc.leadsCount}</td>
                            <td className="p-2.5 text-center font-bold text-[#FF7700]">{loc.callsCount}</td>
                            <td className="p-2.5 text-center font-bold text-[#15803D]">{loc.connectedCalls}</td>
                            <td className="p-2.5 text-right font-mono font-semibold text-[#333333]">
                              {loc.formattedTalkTime || '0s'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {tab === 'outcomes' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {outcomeBreakdown.length === 0 ? (
                    <div className="text-[12px] text-[#8B8778]">No disposition outcomes recorded yet.</div>
                  ) : (
                    outcomeBreakdown.map((item: any) => (
                      <div
                        key={item.outcome}
                        className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]"
                      >
                        <div className="text-[11px] font-bold text-[#111111]">
                          {formatCallOutcomeLabel(item.outcome)}
                        </div>
                        <div className="mt-1 flex items-baseline justify-between">
                          <span className="text-[20px] font-extrabold text-[#000000]">
                            {item.count}
                          </span>
                          <span className="text-[11px] font-semibold text-[#666258]">
                            {item.percentage}%
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'categories' && (
                <div className="border border-[#E5DFD3] rounded-xl overflow-x-auto max-h-[380px] overflow-y-auto">
                  {categoryBreakdown.length === 0 ? (
                    <div className="p-8 text-center text-[12px] text-[#8B8778]">
                      No category breakdown available.
                    </div>
                  ) : (
                    <table className="w-full border-collapse text-[12px]">
                      <thead>
                        <tr className="bg-[#FAF8F5] border-b border-[#E5DFD3] text-left text-[10.5px] uppercase text-[#8B8778]">
                          <th className="p-2.5">Category</th>
                          <th className="p-2.5 text-center">Leads</th>
                          <th className="p-2.5 text-center">Calls</th>
                          <th className="p-2.5 text-center">Connected</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categoryBreakdown.map((cat: any) => (
                          <tr key={cat.category} className="border-b border-[#F0ECE4]">
                            <td className="p-2.5 font-bold text-[#000000]">
                              {String(cat.category).replace(/_/g, ' ')}
                            </td>
                            <td className="p-2.5 text-center font-bold text-[#000000]">{cat.leadsCount}</td>
                            <td className="p-2.5 text-center font-bold text-[#FF7700]">{cat.callsCount}</td>
                            <td className="p-2.5 text-center font-bold text-[#15803D]">{cat.connectedCalls}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
