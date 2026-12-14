'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Building2,
  MapPin,
  Globe,
  PhoneCall,
  Send,
  Star,
  Trash2,
  ArrowRight,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { LEAD_CATEGORIES, SEGMENT_DEFINITIONS } from '@/lib/lead-engine/config';
import LeadCallHistory from './LeadCallHistory';
import LeadSiteVisitsSection from './LeadSiteVisitsSection';
import {
  LeadItem,
  LeadSiteVisitPhoto,
  SalespersonOption,
  VALID_LEAD_STATUSES,
  buildLeadJourneySteps,
  canConvertToEnquiry,
  canTransitionLeadStatus,
  formatDateTimeIST,
  formatOfficeSqFt,
  formatPhoneForDisplay,
  getAllNumbersForLead,
  getLeadContactChannels,
  getStatusBadge,
  getWhatsAppHref,
} from './leadHelpers';

interface LeadIntelDossierModalProps {
  lead: LeadItem;
  isManagerOrAdmin: boolean;
  isSuperAdmin?: boolean;
  onOpenEnquiry?: (enquiryId: string) => void;
  canEditLead?: boolean;
  canConvert?: boolean;
  canDeleteLead?: boolean;
  salespersons: SalespersonOption[];
  onClose: () => void;
  onHydrateLead: (fullLead: LeadItem) => void;
  onCopyPhone: (phone: string) => void;
  onLogOutreach?: (lead: LeadItem, phone: string, channel?: string) => void;
  onUpdateStatus: (leadId: string, newStatus: string, options?: { note?: string; contactChannel?: 'CALL' | 'TEXT' }) => Promise<void>;
  onAssignLead: (leadId: string, assignedToId: string | null) => Promise<void>;
  onToggleStar: (leadId: string, currentStarred?: boolean) => Promise<void>;
  onOpenAdminNote: (lead: LeadItem) => void;
  onAddNote: (leadId: string, note: string) => Promise<void>;
  onConvertLead: (lead: LeadItem) => Promise<void>;
  onDeleteLead: (lead: LeadItem) => Promise<void>;
  onToggleDnc?: (leadId: string, nextDoNotCall: boolean) => Promise<void>;
  onErasePii?: (leadId: string) => Promise<void>;
  onPreviewPhoto: (photo: LeadSiteVisitPhoto) => void;
  convertingId: string | null;
}

type DossierTab = 'overview' | 'mca' | 'calls' | 'visits' | 'audit';

export default function LeadIntelDossierModal({
  lead,
  isManagerOrAdmin,
  isSuperAdmin = false,
  onOpenEnquiry,
  canEditLead = false,
  canConvert = false,
  canDeleteLead = false,
  salespersons,
  onClose,
  onHydrateLead,
  onCopyPhone,
  onLogOutreach,
  onUpdateStatus,
  onAssignLead,
  onToggleStar,
  onOpenAdminNote,
  onAddNote,
  onConvertLead,
  onDeleteLead,
  onToggleDnc,
  onErasePii,
  onPreviewPhoto,
  convertingId,
}: LeadIntelDossierModalProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>('overview');
  const [isHydrating, setIsHydrating] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);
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

  const statusBadge = getStatusBadge(lead.status);
  const contactChannels = getLeadContactChannels(lead);
  const conversionGate = canConvertToEnquiry(lead);
  const journeySteps = buildLeadJourneySteps(lead);
  const numbers = getAllNumbersForLead(lead);
  const segLabel = (lead.segment && SEGMENT_DEFINITIONS[lead.segment]?.name) || lead.segment || '–';
  const catLabel = LEAD_CATEGORIES[lead.category]?.label || lead.category.replace(/_/g, ' ');
  const mca = lead.socialLinks?.mcaIntel || {};
  const auditEntries = Array.isArray(lead.auditLog) ? [...lead.auditLog].reverse() : [];

  const handleNoteSubmit = async (e: React.FormEvent) => {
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
          maxWidth: 920,
          width: '100%',
          maxHeight: '92vh',
          overflowY: 'auto',
          border: '1px solid #E5DFD3',
          boxShadow: '0 24px 72px rgba(0,0,0,0.35)',
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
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
              <span className="text-[11px] text-[#666258] bg-[#FAF8F5] px-2 py-0.5 rounded border border-[#EAE4D8]">
                {segLabel}
              </span>
              {lead.doNotCall && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                  DNC / Opt-Out
                </span>
              )}
              {contactChannels.mode !== 'NONE' && (
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded border"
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

            <h2 className="text-[20px] font-extrabold text-[#000000] mt-2 leading-tight flex items-center gap-2">
              <Building2 size={18} className="text-[#FF7700] shrink-0" />
              <span>{lead.companyName}</span>
            </h2>

            <div className="flex items-center gap-3 text-[12px] text-[#666258] mt-1 flex-wrap">
              <span>{catLabel}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} />
                {lead.address || lead.city || 'Ahmedabad'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {(canEditLead || isManagerOrAdmin) && onToggleDnc && (
              <button
                type="button"
                onClick={() => onToggleDnc(lead.id, !lead.doNotCall)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-bold cursor-pointer ${
                  lead.doNotCall
                    ? 'border-[#DC2626] bg-[#DC2626] text-white'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                }`}
                title={lead.doNotCall ? 'Clear Do Not Call status' : 'Mark Do Not Call / Opt-Out'}
              >
                {lead.doNotCall ? 'DNC Active' : 'Mark DNC'}
              </button>
            )}
            {isManagerOrAdmin && onErasePii && !lead.erasedAt && (
              <button
                type="button"
                onClick={() => setConfirmErase(true)}
                className="px-2.5 py-1.5 rounded-lg border border-[#DCD5C4] bg-[#FAF8F5] text-[#B91C1C] text-[11.5px] font-bold cursor-pointer"
                title="Erase personal data per DPDP Sec. 12"
              >
                Erase PII
              </button>
            )}
            {isManagerOrAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onToggleStar(lead.id, lead.isStarredByBoss)}
                  className="p-2 rounded-lg border border-[#DCD5C4] bg-[#FAF8F5] cursor-pointer"
                  title={lead.isStarredByBoss ? 'Remove Priority Star' : 'Mark Priority'}
                >
                  <Star
                    size={15}
                    className={lead.isStarredByBoss ? 'text-[#FF7700] fill-[#FF7700]' : 'text-[#8B8778]'}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAdminNote(lead)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#DCD5C4] bg-[#FAF8F5] text-[11.5px] font-bold text-[#111111] cursor-pointer"
                >
                  Manager Note
                </button>
                {canDeleteLead && (
                <button
                  type="button"
                  disabled={Boolean(lead.convertedEnquiry)}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-[11.5px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={
                    lead.convertedEnquiry
                      ? 'Converted leads cannot be deleted'
                      : 'Delete lead permanently'
                  }
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>
                )}
              </>
            )}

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
                title={conversionGate.allowed ? 'Convert Lead to Enquiry' : conversionGate.reason}
              >
                <span>{convertingId === lead.id ? 'Converting...' : 'Enquiry'}</span>
                <ArrowRight size={13} />
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-[#8B8778] hover:text-[#000000] cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {askContactChannel && (lead.status || 'NEW') === 'NEW' && (
          <div className="mt-2.5 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[12px] font-bold text-[#78350F]">
              How was {lead.companyName} contacted?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setAskContactChannel(false);
                  await onUpdateStatus(lead.id, 'CONTACTED', { contactChannel: 'CALL' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11.5px] font-bold cursor-pointer"
              >
                <PhoneCall size={12} />
                <span>By Call</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setAskContactChannel(false);
                  await onUpdateStatus(lead.id, 'CONTACTED', { contactChannel: 'TEXT' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[11.5px] font-bold cursor-pointer"
              >
                <MessageSquare size={12} />
                <span>By Text</span>
              </button>
              <button
                type="button"
                onClick={() => setAskContactChannel(false)}
                className="px-2 py-1 text-[11.5px] text-[#666258] cursor-pointer bg-transparent border-none"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* DPDP PII Erasure Confirmation Prompt */}
        {confirmErase && isManagerOrAdmin && onErasePii && (
          <div className="mt-4 p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] flex items-center justify-between gap-3 flex-wrap">
            <div className="text-[12px] text-[#991B1B] font-semibold">
              Erase personal contact details, recordings, and transcripts for {lead.companyName} per DPDP Sec. 12?
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmErase(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[11.5px] font-bold text-[#333333] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onErasePii(lead.id);
                  setConfirmErase(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-[11.5px] font-bold cursor-pointer"
              >
                Confirm Erase PII
              </button>
            </div>
          </div>
        )}

        {/* Delete Confirmation Prompt */}
        {confirmDelete && isManagerOrAdmin && (
          <div className="mt-4 p-3 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] flex items-center justify-between gap-3 flex-wrap">
            <div className="text-[12px] text-[#991B1B] font-semibold">
              Permanently delete {lead.companyName} and all linked call/visit logs?
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[11.5px] font-bold text-[#333333] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onDeleteLead(lead);
                  setConfirmDelete(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-[11.5px] font-bold cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}

        {/* Journey Stepper */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
          {journeySteps.map((step) => (
            <div
              key={step.key}
              className="p-2.5 rounded-lg border text-center"
              style={{
                background: step.completed ? '#000000' : '#FAF8F5',
                borderColor: step.completed ? '#000000' : '#EAE4D8',
                color: step.completed ? '#FFFFFF' : '#666258',
              }}
            >
              <div className="text-[10.5px] font-bold uppercase tracking-wide flex items-center justify-center gap-1">
                {step.completed && <CheckCircle2 size={11} />}
                <span>{step.label}</span>
              </div>
              <div
                className="text-[10.5px] mt-0.5"
                style={{ color: step.completed ? '#E5DFD3' : '#8B8778' }}
              >
                {step.dateLabel}
              </div>
            </div>
          ))}
        </div>

        {/* Assignment + Stage Controls Bar */}
        {(isManagerOrAdmin || canEditLead) && (
        <div className="mt-4 p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] flex items-center justify-between gap-4 flex-wrap">
          {isManagerOrAdmin && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] inline-flex items-center gap-1">
                <Users size={12} />
                Assignee:
              </span>
              <select
                value={lead.assignedTo?.id || '__UNASSIGN__'}
                onChange={(e) => {
                  const val = e.target.value === '__UNASSIGN__' ? null : e.target.value;
                  onAssignLead(lead.id, val);
                }}
                className="h-8 px-2.5 rounded-lg border border-[#DCD5C4] bg-white text-[12px] font-semibold text-[#111111]"
              >
                <option value="__UNASSIGN__">Unassign (General Queue)</option>
                {salespersons.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.name} ({sp.employeeCode})
                  </option>
                ))}
              </select>
            </div>
          )}

          {canEditLead && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {VALID_LEAD_STATUSES.filter((s) => s !== 'CONVERTED').map((st) => {
              const active = lead.status === st;
              const transition = canTransitionLeadStatus(lead, st);
              const disabled = active || !transition.allowed;
              return (
                <button
                  key={st}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (disabled) return;
                    if (
                      st === 'CONTACTED' &&
                      (lead.status || 'NEW') === 'NEW' &&
                      contactChannels.mode === 'NONE'
                    ) {
                      setAskContactChannel((prev) => !prev);
                      return;
                    }
                    setAskContactChannel(false);
                    onUpdateStatus(lead.id, st);
                  }}
                  title={
                    active
                      ? 'Current stage'
                      : transition.allowed
                      ? `Move stage to ${st.replace('_', ' ')}`
                      : transition.reason
                  }
                  style={{
                    padding: '5px 10px',
                    borderRadius: 7,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    opacity: !active && !transition.allowed ? 0.45 : 1,
                    background: active ? '#000000' : transition.isCompletedStep ? '#F4F1EC' : '#FFFFFF',
                    color: active ? '#FFFFFF' : transition.isCompletedStep ? '#666258' : '#333333',
                    border: active ? '1px solid #000000' : '1px solid #DCD5C4',
                  }}
                >
                  {transition.isCompletedStep && !active ? `✓ ${st.replace('_', ' ')}` : st.replace('_', ' ')}
                </button>
              );
            })}
          </div>
          )}
        </div>
        )}

        {askContactChannel && (lead.status || 'NEW') === 'NEW' && (
          <div className="mt-2.5 p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[12px] font-bold text-[#78350F]">
              How was {lead.companyName} contacted?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  setAskContactChannel(false);
                  await onUpdateStatus(lead.id, 'CONTACTED', { contactChannel: 'CALL' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11.5px] font-bold cursor-pointer"
              >
                <PhoneCall size={12} />
                <span>By Call</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  setAskContactChannel(false);
                  await onUpdateStatus(lead.id, 'CONTACTED', { contactChannel: 'TEXT' });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[11.5px] font-bold cursor-pointer"
              >
                <MessageSquare size={12} />
                <span>By Text</span>
              </button>
              <button
                type="button"
                onClick={() => setAskContactChannel(false)}
                className="px-2 py-1 text-[11.5px] text-[#666258] cursor-pointer bg-transparent border-none"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Tabs Navigation */}
        <div className="mt-4 flex items-center gap-2 border-b border-[#F0ECE4] pb-3 flex-wrap">
          {(
            [
              { key: 'overview', label: 'Overview & Contacts' },
              { key: 'mca', label: 'Company Registry' },
              { key: 'calls', label: `Calls & Texts (${(lead.callSessions?.length ?? lead._count?.callSessions ?? 0) + (lead.outreachLogs?.length ?? lead._count?.outreachLogs ?? 0)})` },
              { key: 'visits', label: `Site Visits (${lead.siteVisits?.length ?? lead._count?.siteVisits ?? 0})` },
              { key: 'audit', label: `Notes & History (${auditEntries.length})` },
            ] as Array<{ key: DossierTab; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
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
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Panels */}
        <div className="mt-4">
          {activeTab === 'overview' && (
            <div className="flex flex-col gap-4">
              {lead.bossNotes && (
                <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[12px] text-[#78350F]">
                  <span className="font-bold">Manager Note: </span>
                  {lead.bossNotes}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE4D8]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2">
                    Business Overview & Fit
                  </div>
                  <p className="text-[12.5px] text-[#222222] leading-relaxed">
                    {lead.businessOverview || lead.icpVerdictReason || 'No summary captured yet.'}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11.5px]">
                    <div>
                      <span className="text-[#8B8778]">Office Area: </span>
                      <span className="font-semibold text-[#111111]">
                        {formatOfficeSqFt(lead.officeSqFt) || '–'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#8B8778]">Scale: </span>
                      <span className="font-semibold text-[#111111]">{lead.scaleSummary || '–'}</span>
                    </div>
                    <div>
                      <span className="text-[#8B8778]">Employees: </span>
                      <span className="font-semibold text-[#111111]">{lead.employeeCount || '–'}</span>
                    </div>
                    <div>
                      <span className="text-[#8B8778]">Fit: </span>
                      <span className="font-semibold text-[#111111]">{lead.commercialFit}</span>
                    </div>
                    <div>
                      <span className="text-[#8B8778]">Email: </span>
                      <span className="font-semibold text-[#111111]">{lead.email || '–'}</span>
                    </div>
                  </div>
                  {(lead.website || lead.mapsUrl) && (
                    <div className="mt-3 flex items-center gap-3 text-[11.5px]">
                      {lead.website && (
                        <a
                          href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline text-[#111111]"
                        >
                          <Globe size={12} />
                          Website
                        </a>
                      )}
                      {lead.mapsUrl && (
                        <a
                          href={lead.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline text-[#111111]"
                        >
                          <MapPin size={12} />
                          Google Maps
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#EAE4D8]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-2">
                    Verified Contact Numbers ({numbers.length})
                  </div>
                  {numbers.length === 0 ? (
                    <div className="text-[12px] text-[#8B8778]">No phone number available.</div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {numbers.map((item) => {
                        const waHref = getWhatsAppHref(item.number);
                        return (
                          <div
                            key={item.number}
                            className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-[#EAE4D8]"
                          >
                            <div className="min-w-0">
                              <div className="font-mono text-[12px] font-bold text-[#000000]">
                                {formatPhoneForDisplay(item.number, item.type)}
                              </div>
                              <div className="text-[10.5px] text-[#8B8778]">{item.label}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {!lead.doNotCall ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onCopyPhone(item.number)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#000000] text-white text-[11px] font-bold cursor-pointer border-none"
                                    title={`Copy ${formatPhoneForDisplay(item.number, item.type)}`}
                                  >
                                    <PhoneCall size={11} />
                                    Call
                                  </button>
                                  {waHref && item.type !== 'LANDLINE' && (
                                    <a
                                      href={waHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => onLogOutreach?.(lead, item.number, 'WHATSAPP')}
                                      className="p-1.5 rounded-md bg-[#EAF7EF] text-[#15803D] border border-[#BBF7D0]"
                                      title="Open WhatsApp"
                                    >
                                      <Send size={11} />
                                    </a>
                                  )}
                                </>
                              ) : (
                                <span className="text-[10.5px] font-bold text-[#B91C1C]">DNC Blocked</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'mca' && (
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#EAE4D8]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-3">
                Company Registration Details
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">Legal Entity</div>
                  <div className="font-semibold text-[#111111]">
                    {mca.legalEntityName || lead.socialLinks?.legalEntityName || '–'}
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">CIN</div>
                  <div className="font-mono font-semibold text-[#111111]">{mca.cin || '–'}</div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">RoC Office</div>
                  <div className="font-semibold text-[#111111]">{mca.rocOffice || '–'}</div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">Registry Status</div>
                  <div className="font-semibold text-[#111111]">{mca.status || '–'}</div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">Incorporation Date</div>
                  <div className="font-semibold text-[#111111]">{mca.incorporationDate || '–'}</div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">Company Age</div>
                  <div className="font-semibold text-[#111111]">
                    {mca.companyAgeYears != null ? `${mca.companyAgeYears} Years` : '–'}
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">Paid-Up Capital</div>
                  <div className="font-semibold text-[#111111]">{mca.paidUpCapital || '–'}</div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[#8B8778]">GSTIN</div>
                  <div className="font-mono font-semibold text-[#111111]">
                    {lead.socialLinks?.gstinIntel?.gstin || lead.socialLinks?.gstin || '–'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'calls' && (
            <LeadCallHistory
              callSessions={lead.callSessions}
              outreachLogs={lead.outreachLogs}
              isLoading={isHydrating}
            />
          )}

          {activeTab === 'visits' && (
            <LeadSiteVisitsSection siteVisits={lead.siteVisits} onPreviewPhoto={onPreviewPhoto} />
          )}

          {activeTab === 'audit' && (
            <div className="flex flex-col gap-3">
              {canEditLead && (
              <form onSubmit={handleNoteSubmit} className="flex items-start gap-2">
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add persistent account note..."
                  className="flex-1 h-9 px-3 rounded-lg border border-[#DCD5C4] text-[12.5px] text-[#111111]"
                />
                <button
                  type="submit"
                  disabled={isSavingNote || !noteInput.trim()}
                  className="h-9 px-4 rounded-lg bg-[#000000] text-white text-[12px] font-bold cursor-pointer disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  <MessageSquare size={13} />
                  <span>{isSavingNote ? 'Saving...' : 'Add Note'}</span>
                </button>
              </form>
              )}

              {auditEntries.length === 0 ? (
                <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[12px] text-[#8B8778]">
                  No audit entries or notes recorded yet.
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[260px] overflow-y-auto">
                  {auditEntries.map((entry: any, idx: number) => (
                    <div
                      key={`${entry.timestamp || 'entry'}-${idx}`}
                      className="p-2.5 rounded-lg bg-[#FAF8F5] border border-[#EAE4D8] text-[11.5px]"
                    >
                      <div className="flex items-center justify-between text-[10.5px] text-[#8B8778]">
                        <span className="font-bold text-[#111111]">
                          {entry.action || entry.step || 'LOG'}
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
          )}
        </div>
      </div>
    </div>
  );
}
