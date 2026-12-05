'use client';

import React, { useEffect, useState } from 'react';
import { X, RefreshCw, Headphones, PhoneCall, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import {
  formatDateTimeIST,
  formatPhoneForDisplay,
  normalizeSiteVisitMeasurements,
  normalizeSiteVisitProducts,
} from './leadHelpers';

interface AnalystActivityModalProps {
  onClose: () => void;
}

export default function AnalystActivityModal({ onClose }: AnalystActivityModalProps) {
  const [metrics, setMetrics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [tab, setTab] = useState<'analysts' | 'calls' | 'visits'>('analysts');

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
  const recentCalls: any[] = Array.isArray(metrics?.recentCalls) ? metrics.recentCalls : [];
  const siteVisits: any[] = Array.isArray(metrics?.siteVisits) ? metrics.siteVisits : [];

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
                Caller & Field Activity Telemetry
              </h3>
              <p className="text-[12px] text-[#8B8778]">
                Live calling volume, talk time duration, and field visit check-ins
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
            Loading analyst telemetry...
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
                  {summary.sitePhotosCount || 0} uploaded photos
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-b border-[#F0ECE4] pb-3">
              {[
                { key: 'analysts' as const, label: `Analysts (${analysts.length})` },
                { key: 'calls' as const, label: `Recent Calls (${recentCalls.length})` },
                { key: 'visits' as const, label: `Site Visits (${siteVisits.length})` },
              ].map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 9999,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: active ? '#000000' : '#FAF8F5',
                      color: active ? '#FFFFFF' : '#444444',
                      border: active ? '1px solid #000000' : '1px solid #E5DFD3',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              {tab === 'analysts' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {analysts.length === 0 ? (
                    <div className="text-[12px] text-[#8B8778]">No caller telemetry recorded yet.</div>
                  ) : (
                    analysts.map((a: any, idx: number) => (
                      <div
                        key={a.id || a.name || idx}
                        className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]"
                      >
                        <div className="flex items-center justify-between">
                          <div className="text-[13px] font-bold text-[#000000]">{a.name}</div>
                          <span className="text-[11px] font-semibold text-[#666258]">
                            {a.assignedLeads || 0} leads
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-[11.5px]">
                          <div>
                            <div className="text-[#8B8778]">Calls</div>
                            <div className="font-bold text-[#111111]">{a.totalCalls || 0}</div>
                          </div>
                          <div>
                            <div className="text-[#8B8778]">Connected</div>
                            <div className="font-bold text-[#15803D]">{a.connectedCalls || 0}</div>
                          </div>
                          <div>
                            <div className="text-[#8B8778]">Talk Time</div>
                            <div className="font-bold text-[#111111]">{a.formattedDuration || '0s'}</div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {tab === 'calls' && (
                <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto">
                  {recentCalls.length === 0 ? (
                    <div className="text-[12px] text-[#8B8778]">No calls logged yet.</div>
                  ) : (
                    recentCalls.map((call: any) => (
                      <div
                        key={call.id}
                        className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 text-[12px]">
                            <PhoneCall size={13} className="text-[#FF7700]" />
                            <span className="font-bold text-[#000000]">{call.companyName || 'Lead'}</span>
                            <span className="text-[#666258]">· {call.callerName}</span>
                            <span className="font-mono text-[#333333]">{formatPhoneForDisplay(call.phoneNumber)}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[#8B8778]">
                            <span className="font-bold text-[#000000]">{call.outcome}</span>
                            <span>· {call.durationFormatted}</span>
                            <span>· {formatDateTimeIST(call.createdAt)}</span>
                          </div>
                        </div>
                        {call.recordingUrl && (
                          <div className="mt-2">
                            <audio controls src={call.recordingUrl} style={{ width: '100%', height: 30 }} />
                          </div>
                        )}
                      </div>
                    ))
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
