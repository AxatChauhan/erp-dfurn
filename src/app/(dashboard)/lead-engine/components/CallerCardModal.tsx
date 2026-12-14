'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  PhoneCall,
  Copy,
  Check,
  Send,
  Globe,
  MapPin,
  ArrowRight,
  MessageSquare,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { SEGMENT_DEFINITIONS } from '@/lib/lead-engine/config';
import LeadCallHistory from './LeadCallHistory';
import LeadSiteVisitsSection from './LeadSiteVisitsSection';
import {
  LeadItem,
  LeadSiteVisitPhoto,
  canConvertToEnquiry,
  canTransitionLeadStatus,
  formatPhoneForDisplay,
  formatDateTimeIST,
  formatOfficeSqFt,
  getAllNumbersForLead,
  getLeadContactChannels,
  getStatusBadge,
  getWhatsAppHref,
} from './leadHelpers';

interface CallerCardModalProps {
  lead: LeadItem;
  onClose: () => void;
  onCopyPhone: (phone: string) => void;
  onLogOutreach?: (lead: LeadItem, phone: string, channel?: string) => void;
  onUpdateStatus: (leadId: string, newStatus: string, options?: { note?: string; contactChannel?: 'CALL' | 'TEXT' }) => Promise<void>;
  onAddNote: (leadId: string, note: string) => Promise<void>;
  onConvertLead: (lead: LeadItem) => Promise<void>;
  onStepLead: (direction: 'prev' | 'next') => void;
  canStepPrev: boolean;
  canStepNext: boolean;
  canEditLead?: boolean;
  canConvert?: boolean;
  isSuperAdmin?: boolean;
  onOpenEnquiry?: (enquiryId: string) => void;
  isUpdatingStatus: boolean;
  convertingId: string | null;
  onHydrateLead: (fullLead: LeadItem) => void;
  onPreviewPhoto: (photo: LeadSiteVisitPhoto) => void;
  onToggleDnc?: (leadId: string, nextDoNotCall: boolean) => Promise<void>;
}

const CALLER_STAGE_BUTTONS = [
  { key: 'CONTACTED', label: 'Contacted' },
  { key: 'INTERESTED', label: 'Interested' },
  { key: 'FOLLOW_UP', label: 'Follow-Up' },
  { key: 'DISQUALIFIED', label: 'Disqualified' },
] as const;

export default function CallerCardModal({
  lead,
  onClose,
  onCopyPhone,
  onLogOutreach,
  onUpdateStatus,
  onAddNote,
  onConvertLead,
  onStepLead,
  canStepPrev,
  canStepNext,
  canEditLead = false,
  canConvert = false,
  isSuperAdmin = false,
  onOpenEnquiry,
  isUpdatingStatus,
  convertingId,
  onHydrateLead,
  onPreviewPhoto,
  onToggleDnc,
}: CallerCardModalProps) {
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isHydrating, setIsHydrating] = useState(false);
  const [askContactChannel, setAskContactChannel] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setIsHydrating(true);
    fetch(`/api/lead-engine/leads/${lead.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.lead) {
          onHydrateLead(data.lead);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsHydrating(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  const numbers = getAllNumbersForLead(lead);
  const contactChannels = getLeadContactChannels(lead);
  const conversionGate = canConvertToEnquiry(lead);
  const statusBadge = getStatusBadge(lead.status);
  const segInfo = lead.segment ? SEGMENT_DEFINITIONS[lead.segment] : null;
  const auditEntries = Array.isArray(lead.auditLog) ? [...lead.auditLog].reverse() : [];

  const handleCopyPhone = (num: string) => {
    navigator.clipboard.writeText(num);
    setCopiedPhone(num);
    toast.success(`Copied ${formatPhoneForDisplay(num)}`);
    setTimeout(() => setCopiedPhone(null), 1500);
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) {
      toast.error('Please enter a note before saving.');
      return;
    }
    setIsSavingNote(true);
    try {
      await onAddNote(lead.id, trimmed);
      setNoteInput('');
    } finally {
      setIsSavingNote(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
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
          maxWidth: 760,
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          border: '1px solid #E5DFD3',
          boxShadow: '0 24px 64px rgba(0,0,0,0.35)',
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F0ECE4]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#F4F1EC] text-[#555555] border border-[#DCD5C4]">
                {lead.leadCode}
              </span>
              <span
                className="text-[11px] font-bold px-2 py-0.5 rounded-full border"
                style={{
                  background: statusBadge.bg,
                  color: statusBadge.color,
                  borderColor: statusBadge.border,
                }}
              >
                {statusBadge.label}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#000000] text-[#FFFFFF]">
                Tier {lead.leadTier} · {lead.qualityScore}/100
              </span>
              {segInfo && (
                <span className="text-[11px] font-semibold text-[#666258] bg-[#FAF8F5] px-2 py-0.5 rounded border border-[#EAE4D8]">
                  {segInfo.name}
                </span>
              )}
              {lead.doNotCall && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                  DNC / Opt-Out
                </span>
              )}
            </div>
            <h2 className="text-[18px] font-extrabold text-[#000000] mt-2 leading-tight">
              {lead.companyName}
            </h2>
            <div className="flex items-center gap-3 text-[12px] text-[#666258] mt-1 flex-wrap">
              <span>{lead.contactPerson || 'Decision Maker Pending'}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} />
                {lead.city || 'Ahmedabad'}
              </span>
              {formatOfficeSqFt(lead.officeSqFt) && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-[#111111]">{formatOfficeSqFt(lead.officeSqFt)}</span>
                </>
              )}
              {lead.scaleSummary && (
                <>
                  <span>·</span>
                  <span>{lead.scaleSummary}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canEditLead && onToggleDnc && (
              <button
                type="button"
                onClick={() => onToggleDnc(lead.id, !lead.doNotCall)}
                className={`px-2 py-1 rounded-md border text-[11px] font-bold cursor-pointer ${
                  lead.doNotCall
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                }`}
                title={lead.doNotCall ? 'Clear Do Not Call' : 'Mark Do Not Call / Opt-Out'}
              >
                {lead.doNotCall ? 'DNC Active' : 'Mark DNC'}
              </button>
            )}
            <button
              type="button"
              disabled={!canStepPrev}
              onClick={() => onStepLead('prev')}
              className="p-1.5 rounded-md border border-[#DCD5C4] bg-[#FAF8F5] text-[#111111] disabled:opacity-40 cursor-pointer"
              title="Previous Lead"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={!canStepNext}
              onClick={() => onStepLead('next')}
              className="p-1.5 rounded-md border border-[#DCD5C4] bg-[#FAF8F5] text-[#111111] disabled:opacity-40 cursor-pointer"
              title="Next Lead"
            >
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#8B8778] hover:text-[#000000] cursor-pointer"
              title="Close Calling Card"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Manager Note Banner if present */}
        {lead.bossNotes && (
          <div className="mt-4 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[12px] text-[#78350F]">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#B45309] mb-1">
              Manager Note
            </div>
            <div>{lead.bossNotes}</div>
          </div>
        )}

        {/* Reach Out Numbers & Direct Links */}
        <div className="mt-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2">
            Direct Contact Channels
          </div>
          {numbers.length === 0 ? (
            <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[12px] text-[#8B8778]">
              No phone number found for this lead.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {numbers.map((item) => {
                const waHref = getWhatsAppHref(item.number);
                return (
                  <div
                    key={item.number}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]"
                  >
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-mono font-bold text-[#000000] truncate">
                        {formatPhoneForDisplay(item.number, item.type)}
                      </div>
                      <div className="text-[10.5px] text-[#8B8778] truncate">{item.label}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!lead.doNotCall ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onCopyPhone(item.number)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#000000] text-[#FFFFFF] text-[11px] font-bold cursor-pointer hover:bg-[#222222] border-none"
                            title={`Copy ${formatPhoneForDisplay(item.number, item.type)}`}
                          >
                            <PhoneCall size={12} />
                            <span>Call</span>
                          </button>
                          {canEditLead && waHref && item.type !== 'LANDLINE' && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => onLogOutreach?.(lead, item.number, 'WHATSAPP')}
                              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#EAF7EF] text-[#15803D] border border-[#BBF7D0]"
                              title="Open WhatsApp Chat"
                            >
                              <Send size={12} />
                            </a>
                          )}
                        </>
                      ) : (
                        <span className="text-[10.5px] font-bold text-[#B91C1C]">DNC</span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopyPhone(item.number)}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white text-[#555555] border border-[#DCD5C4] cursor-pointer"
                        title="Copy Number"
                      >
                        {copiedPhone === item.number ? <Check size={12} className="text-[#15803D]" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {(lead.website || lead.mapsUrl || lead.email) && (
            <div className="flex items-center gap-3 mt-2.5 flex-wrap text-[11.5px]">
              {lead.website && (
                <a
                  href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#333333] underline"
                >
                  <Globe size={12} />
                  <span>Website</span>
                </a>
              )}
              {lead.mapsUrl && (
                <a
                  href={lead.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#333333] underline"
                >
                  <MapPin size={12} />
                  <span>Google Maps</span>
                </a>
              )}
              {lead.email && <span className="text-[#666258]">{lead.email}</span>}
            </div>
          )}
        </div>

        {/* Status Transition & Contacted+Interested Enquiry Conversion Gate */}
        {(canEditLead || canConvert || lead.convertedEnquiry) && (
        <div className="mt-5 p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3]">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            {canEditLead ? (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2 flex items-center gap-2 flex-wrap">
                <span>Update Call Stage</span>
                {contactChannels.mode !== 'NONE' && (
                  <span
                    className="normal-case px-2 py-0.5 rounded text-[10.5px] font-bold border"
                    style={
                      contactChannels.viaText && !contactChannels.viaCall
                        ? { background: '#ECFDF5', color: '#15803D', borderColor: '#BBF7D0' }
                        : { background: '#EFF6FF', color: '#1D4ED8', borderColor: '#BFDBFE' }
                    }
                  >
                    Contacted: {contactChannels.label}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {CALLER_STAGE_BUTTONS.map((btn) => {
                  const active = lead.status === btn.key;
                  const transition = canTransitionLeadStatus(lead, btn.key);
                  const disabled = isUpdatingStatus || active || !transition.allowed;
                  return (
                    <button
                      key={btn.key}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (disabled) return;
                        if (
                          btn.key === 'CONTACTED' &&
                          (lead.status || 'NEW') === 'NEW' &&
                          contactChannels.mode === 'NONE'
                        ) {
                          setAskContactChannel((prev) => !prev);
                          return;
                        }
                        setAskContactChannel(false);
                        onUpdateStatus(lead.id, btn.key);
                      }}
                      title={
                        active
                          ? 'Current stage'
                          : transition.allowed
                          ? `Move stage to ${btn.label}`
                          : transition.reason
                      }
                      style={{
                        padding: '6px 12px',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: disabled ? 'not-allowed' : 'pointer',
                        opacity: !active && !transition.allowed ? 0.45 : 1,
                        background: active ? '#000000' : transition.isCompletedStep ? '#F4F1EC' : '#FFFFFF',
                        color: active ? '#FFFFFF' : transition.isCompletedStep ? '#666258' : '#333333',
                        border: active ? '1px solid #000000' : '1px solid #DCD5C4',
                      }}
                    >
                      {transition.isCompletedStep && !active ? `✓ ${btn.label}` : btn.label}
                    </button>
                  );
                })}
              </div>
            </div>
            ) : (
              <div className="text-[11.5px] font-semibold text-[#666258]">
                View Only Access · Stage updates locked
              </div>
            )}

            <div className="flex flex-col items-end gap-1">
              {lead.convertedEnquiry ? (
                isSuperAdmin && onOpenEnquiry ? (
                  <button
                    type="button"
                    onClick={() => onOpenEnquiry(lead.convertedEnquiry!.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#000000] hover:bg-[#222222] text-white text-[12px] font-bold cursor-pointer border-none"
                  >
                    <span>Open Enquiry</span>
                    <ArrowRight size={13} />
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] text-[12px] font-bold">
                    <ShieldCheck size={14} />
                    {lead.convertedEnquiry.enquiryNumber}
                  </span>
                )
              ) : canConvert ? (
                <button
                  type="button"
                  disabled={!conversionGate.allowed || convertingId === lead.id}
                  onClick={() => onConvertLead(lead)}
                  className={conversionGate.allowed ? 'le-enq-btn' : 'le-enq-btn le-enq-btn-disabled'}
                  title={conversionGate.allowed ? 'Convert Lead to ERP Enquiry' : conversionGate.reason}
                >
                  <span>{convertingId === lead.id ? 'Converting...' : 'Enquiry'}</span>
                  <ArrowRight size={13} />
                </button>
              ) : null}
              {canConvert && !lead.convertedEnquiry && !conversionGate.allowed && (
                <span className="text-[10.5px] text-[#6B7280] text-right max-w-[240px]">
                  {conversionGate.reason}
                </span>
              )}
            </div>
          </div>

          {canEditLead && askContactChannel && (lead.status || 'NEW') === 'NEW' && (
            <div className="mt-3 p-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11.5px] font-bold text-[#78350F]">
                How was this client contacted?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setAskContactChannel(false);
                    await onUpdateStatus(lead.id, 'CONTACTED', { contactChannel: 'CALL' });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11px] font-bold cursor-pointer"
                >
                  <PhoneCall size={11} />
                  <span>By Call</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setAskContactChannel(false);
                    await onUpdateStatus(lead.id, 'CONTACTED', { contactChannel: 'TEXT' });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[11px] font-bold cursor-pointer"
                >
                  <MessageSquare size={11} />
                  <span>By Text</span>
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Persistent Caller Note Form */}
        {canEditLead && (
        <form onSubmit={handleSubmitNote} className="mt-5">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="caller-account-note"
              className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] inline-flex items-center gap-1.5"
            >
              <MessageSquare size={12} />
              <span>Add Call / Account Note (Saved Permanently)</span>
            </label>
          </div>
          <div className="flex items-start gap-2">
            <textarea
              id="caller-account-note"
              rows={2}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Write verified buyer context, gatekeeper info, furniture requirement, or callback timing..."
              className="flex-1 rounded-lg border border-[#DCD5C4] bg-white px-3 py-2 text-[12.5px] text-[#111111] focus:outline-none focus:border-[#000000]"
            />
            <button
              type="submit"
              disabled={isSavingNote || !noteInput.trim()}
              className="px-4 py-2 rounded-lg bg-[#000000] text-[#FFFFFF] text-[12px] font-bold cursor-pointer disabled:opacity-40 shrink-0"
            >
              {isSavingNote ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </form>
        )}

        {/* Notes & Audit History */}
        <div className="mt-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2">
            Account Notes & Activity Trail
          </div>
          {auditEntries.length === 0 && !lead.enrichmentLog ? (
            <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[11.5px] text-[#8B8778]">
              No notes recorded yet for this account.
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto pr-1">
              {auditEntries.slice(0, 12).map((entry: any, idx: number) => (
                <div
                  key={`${entry.timestamp || 'log'}-${idx}`}
                  className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[11.5px]"
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#8B8778]">
                    <span className="font-bold text-[#111111]">
                      {entry.action || entry.step || 'UPDATE'}
                      {entry.changedBy ? ` · ${entry.changedBy}` : ''}
                    </span>
                    <span>{formatDateTimeIST(entry.timestamp)}</span>
                  </div>
                  {(entry.note || entry.details) && (
                    <div className="mt-1 text-[#333333]">{entry.note || entry.details}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Call History & Site Visits */}
        <div className="mt-5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2 inline-flex items-center gap-1.5">
            <Sparkles size={12} className="text-[#FF7700]" />
            <span>Call History</span>
          </div>
          <LeadCallHistory
            callSessions={lead.callSessions}
            outreachLogs={lead.outreachLogs}
            isLoading={isHydrating}
            compact
          />
        </div>

        {lead.siteVisits && lead.siteVisits.length > 0 && (
          <div className="mt-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2">
              Site Visits ({lead.siteVisits.length})
            </div>
            <LeadSiteVisitsSection siteVisits={lead.siteVisits} onPreviewPhoto={onPreviewPhoto} />
          </div>
        )}
      </div>
    </div>
  );
}
