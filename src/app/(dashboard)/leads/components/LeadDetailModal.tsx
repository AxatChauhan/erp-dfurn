"use client";

import React, { useState, useEffect } from "react";
import {
  Phone,
  MessageSquare,
  MapPin,
  ExternalLink,
  X,
  Clock,
  Building2,
  Calendar,
  Send,
  Copy,
  Check,
  Star,
  ChevronRight,
  Shield,
  FileText,
  AlertCircle,
  ThumbsUp,
  PhoneOff,
  Ban,
  User,
  Globe,
} from "lucide-react";

export interface Lead {
  id: string;
  businessName: string;
  contactPerson?: string | null;
  industry?: string | null;
  category?: string | null;
  city?: string | null;
  state?: string | null;
  address?: string | null;
  phone: string;
  email?: string | null;
  website?: string | null;
  rating?: number | string | null;
  reviewCount?: number | null;
  leadSource?: string | null;
  projectType?: string | null;
  workstationCount?: number | null;
  projectTimeline?: string | null;
  hasFloorPlan?: boolean | null;
  estimatedBudget?: string | null;
  leadTier?: string | null;
  totalScore?: number | null;
  qualificationStage?: string | null;
  operatorNotes?: string | null;
  portfolioTags?: string | null;
  hasCommercialFocus?: boolean | null;
  whatsappAvailable?: boolean | null;
  firstContactedAt?: string | null;
  lastContactedAt?: string | null;
  isDummyPhone?: boolean | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface CandidateEvent {
  id: string;
  candidateId: string;
  eventType: string;
  title: string;
  description?: string;
  channel: string;
  actor?: string;
  createdAt: string;
}

type TabKey = "OVERVIEW" | "WHATSAPP" | "LOGS";
type WhatsAppTemplateKey = "CATALOG" | "TRIED_CALLING" | "PRICING";

interface LeadDetailModalProps {
  isOpen: boolean;
  lead: Lead | null;
  onClose: () => void;
  onStageChange: (leadId: string, stage: string, note?: string) => Promise<void>;
  onLogEvent: (leadId: string, eventType: string, title: string, desc: string) => Promise<void>;
  onSavePhone: (leadId: string, newPhone: string) => Promise<void>;
  events: CandidateEvent[];
  loadingEvents: boolean;
  onCallAttempt: (lead: Lead) => void;
  onLaunchWhatsApp: (lead: Lead, templateKey: WhatsAppTemplateKey, customText: string) => void;
  showToast: (msg: string) => void;
}

export default function LeadDetailModal({
  isOpen,
  lead,
  onClose,
  onStageChange,
  onLogEvent,
  onSavePhone,
  events,
  loadingEvents,
  onCallAttempt,
  onLaunchWhatsApp,
  showToast,
}: LeadDetailModalProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("OVERVIEW");
  const [quickNote, setQuickNote] = useState<string>("");
  const [savingNote, setSavingNote] = useState<boolean>(false);
  const [copiedPhone, setCopiedPhone] = useState<boolean>(false);
  const [showCallbackPicker, setShowCallbackPicker] = useState<boolean>(false);
  const [showRejectPicker, setShowRejectPicker] = useState<boolean>(false);

  // Call Back Clock & Specific Time state
  const [callbackDateType, setCallbackDateType] = useState<"TODAY" | "TOMORROW" | "CUSTOM">("TOMORROW");
  const [callbackCustomDate, setCallbackCustomDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  });
  const [callbackTime, setCallbackTime] = useState<string>("16:30");
  const [callbackCustomNote, setCallbackCustomNote] = useState<string>("");

  // Rejection Custom Reason state
  const [rejectCustomReason, setRejectCustomReason] = useState<string>("");

  // Phone editing inline
  const [isEditingPhone, setIsEditingPhone] = useState<boolean>(false);
  const [editedPhone, setEditedPhone] = useState<string>("");
  const [savingPhone, setSavingPhone] = useState<boolean>(false);

  // WhatsApp template preview state
  const [activeWaTemplate, setActiveWaTemplate] = useState<WhatsAppTemplateKey>("CATALOG");
  const [waCustomText, setWaCustomText] = useState<string>("");

  // Smooth opening & closing animation transition state
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isAnimatingIn, setIsAnimatingIn] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const timer = setTimeout(() => {
        setIsAnimatingIn(true);
      }, 15);
      return () => clearTimeout(timer);
    } else {
      setIsAnimatingIn(false);
      const timer = setTimeout(() => {
        setShouldRender(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleSmoothClose = () => {
    setIsAnimatingIn(false);
    setTimeout(onClose, 200);
  };

  // Calculate human-readable scheduled callback text
  const getFormattedCallbackTime = () => {
    let dateLabel = "Today";
    if (callbackDateType === "TOMORROW") dateLabel = "Tomorrow";
    else if (callbackDateType === "CUSTOM") {
      try {
        const d = new Date(callbackCustomDate + "T00:00:00");
        dateLabel = d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
      } catch (_) {
        dateLabel = callbackCustomDate;
      }
    }

    let timeLabel = callbackTime;
    if (callbackTime && callbackTime.includes(":")) {
      const [h, m] = callbackTime.split(":").map(Number);
      const period = h >= 12 ? "PM" : "AM";
      const hour12 = h % 12 === 0 ? 12 : h % 12;
      timeLabel = `${hour12}:${String(m).padStart(2, "0")} ${period}`;
    }

    return `${dateLabel} at ${timeLabel}`;
  };

  const handleConfirmCallback = async () => {
    if (!lead) return;
    const scheduledTimeStr = getFormattedCallbackTime();
    const noteStr = callbackCustomNote.trim()
      ? `Call back scheduled: ${scheduledTimeStr} · Note: ${callbackCustomNote.trim()}`
      : `Call back scheduled: ${scheduledTimeStr}`;

    await onStageChange(lead.id, "FOLLOW_UP", noteStr);
    await onLogEvent(
      lead.id,
      "FOLLOW_UP_SCHEDULED",
      `Call Back Scheduled (${scheduledTimeStr})`,
      noteStr
    );
    setShowCallbackPicker(false);
    showToast(`Call back scheduled for ${scheduledTimeStr}`);
  };

  const handleConfirmDisqualification = async (reason: string) => {
    if (!lead) return;
    const finalReason = reason === "OTHER" ? (rejectCustomReason.trim() || "Unspecified reason") : reason;
    await onStageChange(lead.id, "DISQUALIFIED", `Disqualified: ${finalReason}`);
    await onLogEvent(
      lead.id,
      "DISQUALIFIED",
      "Marked Not Interested",
      `Reason: ${finalReason}`
    );
    setShowRejectPicker(false);
    showToast(`Marked ${lead.businessName} as Not Interested`);
  };

  // Keyboard navigation: Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        handleSmoothClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Sync WhatsApp template text whenever lead or template changes
  useEffect(() => {
    if (lead) {
      const company = lead.businessName || "Prospect";
      const city = lead.city || "Ahmedabad";
      const templates = {
        CATALOG: `Namaste ${company} team! This is D'furn Modular Systems Ahmedabad. We manufacture commercial office workstations, executive desks, and acoustic meeting pods directly from our factory. Sharing our 2026 Modular Office Catalog for your ${city} office. Would love to assist you with floor plans or factory pricing.`,
        TRIED_CALLING: `Namaste ${company} team! Tried calling you just now regarding commercial office workstations and modular fitouts. Sharing our product catalog here on WhatsApp for your convenience. Please let us know a suitable time to connect for 2 minutes.`,
        PRICING: `Namaste ${company} team! Calling from D'furn Modular Systems Ahmedabad. We provide direct OEM factory pricing with a 15-day turnaround for office workstations. Do you have an office floor plan or workstation count you would like us to estimate?`,
      };
      setWaCustomText(templates[activeWaTemplate]);
      setIsEditingPhone(false);
      setEditedPhone(lead.phone || "");
    }
  }, [lead, activeWaTemplate]);

  if (!shouldRender || !lead) return null;

  const handleCopyPhone = () => {
    if (!lead.phone) return;
    navigator.clipboard.writeText(lead.phone);
    setCopiedPhone(true);
    showToast(`Copied ${lead.phone} to clipboard`);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handleSaveQuickNote = async () => {
    if (!lead || !quickNote.trim()) return;
    try {
      setSavingNote(true);
      await onLogEvent(lead.id, "OPERATOR_NOTE", "Call Discussion Note", quickNote.trim());
      setQuickNote("");
      showToast("Note recorded in call history.");
    } finally {
      setSavingNote(false);
    }
  };

  const handleUpdatePhone = async () => {
    if (!editedPhone.trim() || !lead) return;
    try {
      setSavingPhone(true);
      await onSavePhone(lead.id, editedPhone.trim());
      setIsEditingPhone(false);
    } finally {
      setSavingPhone(false);
    }
  };

  // Google Maps Search link
  const mapsSearchQuery = [lead.businessName, lead.address, lead.city || "Ahmedabad"].filter(Boolean).join(" ");
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsSearchQuery)}`;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 transition-all duration-200 ease-out ${
        isAnimatingIn
          ? "bg-black/50 backdrop-blur-sm opacity-100"
          : "bg-black/0 backdrop-blur-none opacity-0 pointer-events-none"
      }`}
      onClick={handleSmoothClose}
    >
      <div
        className={`bg-[#FAF8F5] sm:rounded-2xl border border-[#E5DFD3] shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col transform-gpu transition-all duration-250 ease-out ${
          isAnimatingIn
            ? "opacity-100 scale-100 translate-y-0"
            : "opacity-0 scale-95 translate-y-3"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* =========================================================================
            1. MODAL HEADER: Prospect Title, Badges, Quick Telecalling Actions
           ========================================================================= */}
        <div className="p-4 sm:p-5 bg-white border-b border-[#E5DFD3] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-[#E5DFD3] flex items-center justify-center text-[#111827] shrink-0 font-bold text-sm">
              <Building2 className="w-5 h-5 text-[#FF7700]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-[#111827] truncate">
                  {lead.businessName}
                </h2>
                {lead.leadTier && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF8F5] text-[#374151] border border-[#D8D3CB]">
                    Tier {lead.leadTier}
                  </span>
                )}
                {lead.totalScore !== undefined && lead.totalScore !== null && (
                  <span className="text-[10px] font-semibold text-[#6B7280]">
                    Score: {lead.totalScore}/100
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6B7280] flex items-center gap-1.5 mt-0.5 truncate">
                <span className="font-medium text-[#374151]">{lead.city || "Ahmedabad"}</span>
                <span>·</span>
                <span>{lead.category || "Commercial Specifier"}</span>
              </p>
            </div>
          </div>

          {/* Quick Action CTAs */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Call Lead Button */}
            <button
              type="button"
              onClick={() => onCallAttempt(lead)}
              className="px-4 py-2 rounded-xl bg-[#FF7700] hover:bg-[#E06900] text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition cursor-pointer"
              title="Click to dial and log call attempt"
            >
              <Phone className="w-4 h-4 fill-current" />
              <span>Call Lead</span>
            </button>

            {/* WhatsApp Chat Button */}
            <button
              type="button"
              onClick={() => onLaunchWhatsApp(lead, activeWaTemplate, waCustomText)}
              className="px-3.5 py-2 rounded-xl bg-[#27AE60] hover:bg-[#219653] text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              title="Open WhatsApp chat with tailored catalog message"
            >
              <MessageSquare className="w-4 h-4 fill-current" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            {/* Google Maps Button */}
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#D8D3CB] text-[#374151] text-xs font-semibold flex items-center gap-1 transition"
              title="View address and building on Google Maps"
            >
              <MapPin className="w-4 h-4 text-[#EF4444]" />
              <span className="hidden sm:inline">Maps</span>
              <ExternalLink className="w-3 h-3 text-[#9CA3AF]" />
            </a>

            {/* Close Button */}
            <button
              type="button"
              onClick={handleSmoothClose}
              className="p-2 rounded-xl text-[#6B7280] hover:text-[#111827] hover:bg-[#FAF8F5] transition cursor-pointer ml-1"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* =========================================================================
            2. INTERACTIVE ONE-CLICK STAGE WORKFLOW BAR (relative z-30, no overflow clipping)
           ========================================================================= */}
        <div className="relative z-30 px-4 sm:px-5 py-2.5 bg-[#FAF8F5] border-b border-[#E5DFD3] flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider shrink-0">
            Pipeline Stage:
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* New */}
            <button
              type="button"
              onClick={() => onStageChange(lead.id, "NEW")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer border ${
                (lead.qualificationStage || "NEW") === "NEW"
                  ? "bg-[#000000] text-white border-[#000000] shadow-sm"
                  : "bg-white text-[#4B5563] border-[#E5DFD3] hover:border-[#9CA3AF]"
              }`}
            >
              📞 New
            </button>

            {/* Interested / Qualified */}
            <button
              type="button"
              onClick={() => onStageChange(lead.id, "QUALIFIED", "Prospect confirmed commercial interest")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer border ${
                lead.qualificationStage === "QUALIFIED"
                  ? "bg-[#27AE60] text-white border-[#27AE60] shadow-sm"
                  : "bg-white text-[#15803D] border-[#BBF7D0] hover:bg-[#DCFCE7]"
              }`}
            >
              ⭐ Interested
            </button>

            {/* Schedule Call Back with Clock & Specific Time */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowCallbackPicker(!showCallbackPicker);
                  setShowRejectPicker(false);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer border flex items-center gap-1.5 ${
                  lead.qualificationStage === "FOLLOW_UP"
                    ? "bg-[#7C3AED] text-white border-[#7C3AED] shadow-sm"
                    : "bg-white text-[#6D28D9] border-[#DDD6FE] hover:bg-[#EDE9FE]"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>⏰ Call Back</span>
                <span className="text-[10px] opacity-75">▼</span>
              </button>

              {/* Clock & Specific Time Schedule Popover */}
              {showCallbackPicker && (
                <div className="absolute top-full left-0 mt-2 z-50 w-80 sm:w-88 bg-white border border-[#D8D3CB] rounded-2xl shadow-2xl p-4 text-xs space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
                        <Clock className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#111827]">Schedule Call Back</div>
                        <div className="text-[10px] text-[#8B8778]">Set exact date & clock time</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCallbackPicker(false)}
                      className="text-[#8B8778] hover:text-[#111827] p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Date Selector */}
                  <div>
                    <label className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider block mb-1.5">
                      Select Date:
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCallbackDateType("TODAY")}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          callbackDateType === "TODAY"
                            ? "bg-[#000000] text-white border-[#000000]"
                            : "bg-white text-[#4B5563] border-[#E5DFD3] hover:bg-[#FAF8F5]"
                        }`}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => setCallbackDateType("TOMORROW")}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          callbackDateType === "TOMORROW"
                            ? "bg-[#000000] text-white border-[#000000]"
                            : "bg-white text-[#4B5563] border-[#E5DFD3] hover:bg-[#FAF8F5]"
                        }`}
                      >
                        Tomorrow
                      </button>
                      <button
                        type="button"
                        onClick={() => setCallbackDateType("CUSTOM")}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          callbackDateType === "CUSTOM"
                            ? "bg-[#000000] text-white border-[#000000]"
                            : "bg-white text-[#4B5563] border-[#E5DFD3] hover:bg-[#FAF8F5]"
                        }`}
                      >
                        Pick Date
                      </button>
                    </div>
                    {callbackDateType === "CUSTOM" && (
                      <input
                        type="date"
                        value={callbackCustomDate}
                        onChange={(e) => setCallbackCustomDate(e.target.value)}
                        className="w-full mt-2 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-[#DCD5C4] bg-white text-[#111827] focus:outline-none focus:border-[#000000]"
                      />
                    )}
                  </div>

                  {/* Clock Time Selector */}
                  <div>
                    <label className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider block mb-1.5">
                      Clock Time (Set Specific Time):
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="time"
                          value={callbackTime}
                          onChange={(e) => setCallbackTime(e.target.value)}
                          className="w-full text-base font-bold font-mono px-3 py-2 rounded-xl border border-[#DCD5C4] bg-[#FAF8F5] text-[#111827] focus:outline-none focus:border-[#7C3AED] focus:bg-white transition"
                        />
                      </div>
                      <span className="text-xs font-bold text-[#7C3AED] bg-[#EDE9FE] px-2.5 py-2 rounded-xl border border-[#DDD6FE]">
                        {getFormattedCallbackTime().split(" at ")[1] || callbackTime}
                      </span>
                    </div>

                    {/* Quick Popular Clock Presets */}
                    <div className="flex items-center gap-1.5 flex-wrap mt-2">
                      {[
                        { label: "10:30 AM", time: "10:30" },
                        { label: "12:00 PM", time: "12:00" },
                        { label: "02:30 PM", time: "14:30" },
                        { label: "04:30 PM", time: "16:30" },
                        { label: "06:00 PM", time: "18:00" },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setCallbackTime(preset.time)}
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border transition cursor-pointer ${
                            callbackTime === preset.time
                              ? "bg-[#7C3AED] text-white border-[#7C3AED]"
                              : "bg-white text-[#6D28D9] border-[#DDD6FE] hover:bg-[#EDE9FE]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Note Input */}
                  <div>
                    <label className="text-[10px] font-bold text-[#6B7280] uppercase tracking-wider block mb-1">
                      Follow-up Reminder Note:
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Call after MD meeting / send catalog first"
                      value={callbackCustomNote}
                      onChange={(e) => setCallbackCustomNote(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[#DCD5C4] bg-white text-[#111827] placeholder-[#8B8778] focus:outline-none focus:border-[#000000]"
                    />
                  </div>

                  {/* Preview Strip & Action Buttons */}
                  <div className="bg-[#FAF8F5] p-2.5 rounded-xl border border-[#E5DFD3] flex items-center justify-between">
                    <div className="text-[11px] font-bold text-[#7C3AED] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{getFormattedCallbackTime()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCallbackPicker(false)}
                        className="px-2.5 py-1 text-xs font-semibold text-[#6B7280] hover:text-[#111827] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmCallback}
                        className="px-3 py-1.5 text-xs font-bold rounded-lg bg-[#7C3AED] text-white hover:bg-[#6D28D9] transition shadow-xs cursor-pointer"
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* No Answer */}
            <button
              type="button"
              onClick={() => onStageChange(lead.id, "CONTACTED", "Phone rang / busy. No answer.")}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer border ${
                lead.qualificationStage === "CONTACTED"
                  ? "bg-[#0284C7] text-white border-[#0284C7] shadow-sm"
                  : "bg-white text-[#0369A1] border-[#BAE6FD] hover:bg-[#E0F2FE]"
              }`}
            >
              📵 No Answer
            </button>

            {/* Disqualified / Not Interested */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowRejectPicker(!showRejectPicker);
                  setShowCallbackPicker(false);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer border flex items-center gap-1 ${
                  lead.qualificationStage === "DISQUALIFIED"
                    ? "bg-[#DC2626] text-white border-[#DC2626] shadow-sm"
                    : "bg-white text-[#B91C1C] border-[#FECACA] hover:bg-[#FEE2E2]"
                }`}
              >
                <span>❌ Not Interested</span>
                <span className="text-[10px] opacity-75">▼</span>
              </button>

              {/* Rejection Reason Quick Picker Popover */}
              {showRejectPicker && (
                <div className="absolute top-full right-0 mt-2 z-50 w-72 sm:w-80 bg-white border border-[#D8D3CB] rounded-2xl shadow-2xl p-3.5 text-xs space-y-2.5 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between border-b border-[#E5DFD3] pb-2">
                    <div className="text-xs font-bold text-[#111827]">Select Disqualification Reason</div>
                    <button
                      type="button"
                      onClick={() => setShowRejectPicker(false)}
                      className="text-[#8B8778] hover:text-[#111827] p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    {[
                      "Retail / Single chair enquiry (Residential)",
                      "Residential Mismatch (Kitchen / Wardrobe)",
                      "Budget too low for factory OEM standard",
                      "Competitor / Broker price checking",
                      "Invalid or unreachable phone number",
                      "Project delayed / No current requirement",
                    ].map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => handleConfirmDisqualification(reason)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#FAF8F5] text-[#374151] font-medium transition cursor-pointer flex items-center justify-between"
                      >
                        <span className="truncate">{reason}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-[#E5DFD3] flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Other custom reason..."
                      value={rejectCustomReason}
                      onChange={(e) => setRejectCustomReason(e.target.value)}
                      className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-[#DCD5C4] bg-white text-[#111827] placeholder-[#8B8778] focus:outline-none focus:border-[#000000]"
                    />
                    <button
                      type="button"
                      onClick={() => handleConfirmDisqualification("OTHER")}
                      className="px-2.5 py-1.5 text-xs font-bold rounded-lg bg-[#DC2626] text-white hover:bg-[#B91C1C] transition cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* =========================================================================
            3. TAB NAVIGATION BAR (Active strictly Black #000000)
           ========================================================================= */}
        <div className="px-4 sm:px-5 bg-white border-b border-[#E5DFD3] flex items-center gap-2 shrink-0">
          {[
            { key: "OVERVIEW" as TabKey, label: "Overview & Facts" },
            { key: "WHATSAPP" as TabKey, label: "WhatsApp Templates" },
            { key: "LOGS" as TabKey, label: `Call History (${events.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`py-3 px-3 text-xs sm:text-sm font-semibold border-b-2 transition cursor-pointer -mb-px flex items-center gap-1.5 ${
                activeTab === tab.key
                  ? "border-[#000000] text-[#000000]"
                  : "border-transparent text-[#6B7280] hover:text-[#111827]"
              }`}
            >
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* =========================================================================
            4. TAB CONTENT AREA
           ========================================================================= */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* TAB 1: OVERVIEW & COMMERCIAL FACTS */}
          {activeTab === "OVERVIEW" && (
            <div className="space-y-4">
              {/* Contact & Phone Card */}
              <div className="p-4 rounded-xl bg-white border border-[#E5DFD3] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                    Contact & Telecalling Information
                  </span>
                  {!isEditingPhone ? (
                    <button
                      type="button"
                      onClick={() => setIsEditingPhone(true)}
                      className="text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                    >
                      Edit Number
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleUpdatePhone}
                        disabled={savingPhone}
                        className="text-xs font-bold text-[#16A34A] hover:underline cursor-pointer"
                      >
                        {savingPhone ? "Saving..." : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditingPhone(false)}
                        className="text-xs font-medium text-[#6B7280] hover:underline cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-[#8B8778] uppercase block">
                      Telephone Number
                    </label>
                    {!isEditingPhone ? (
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-base font-bold text-[#111827]">
                          {lead.phone || "No phone listed"}
                        </span>
                        {lead.phone && (
                          <button
                            type="button"
                            onClick={handleCopyPhone}
                            className="p-1 rounded hover:bg-[#FAF8F5] text-[#6B7280] transition cursor-pointer"
                            title="Copy number"
                          >
                            {copiedPhone ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                          </button>
                        )}
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={editedPhone}
                        onChange={(e) => setEditedPhone(e.target.value)}
                        placeholder="+91 XXXXX XXXXX"
                        className="mt-1 w-full px-3 py-1.5 text-sm font-mono border border-[#D8D3CB] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#000000]"
                      />
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-[#8B8778] uppercase block">
                      Contact Person / Specifier
                    </label>
                    <span className="text-sm font-semibold text-[#111827] mt-1 block">
                      {lead.contactPerson || "To be asked on call"}
                    </span>
                  </div>

                  {lead.email && (
                    <div>
                      <label className="text-[10px] font-bold text-[#8B8778] uppercase block">
                        Email Address
                      </label>
                      <span className="text-sm text-[#374151] mt-1 block truncate">
                        {lead.email}
                      </span>
                    </div>
                  )}

                  {lead.website && (
                    <div>
                      <label className="text-[10px] font-bold text-[#8B8778] uppercase block">
                        Official Website
                      </label>
                      <a
                        href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-[#0284C7] hover:underline mt-1 block truncate"
                      >
                        {lead.website}
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Address & Building Footprint Card */}
              <div className="p-4 rounded-xl bg-white border border-[#E5DFD3] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                    Commercial Address & Landmark
                  </span>
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[#FF7700] hover:underline flex items-center gap-1"
                  >
                    <span>View on Google Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <p className="text-sm text-[#374151] leading-relaxed">
                  {lead.address || (lead.city ? `${lead.city}, Gujarat` : "Ahmedabad Commercial Hub")}
                </p>
                <div className="text-xs text-[#6B7280] flex items-center gap-2 pt-1">
                  <span>City: <strong className="text-[#111827]">{lead.city || "Ahmedabad"}</strong></span>
                  <span>·</span>
                  <span>State: <strong className="text-[#111827]">{lead.state || "Gujarat"}</strong></span>
                </div>
              </div>

              {/* Lead Qualification & Specifier Scale */}
              <div className="p-4 rounded-xl bg-white border border-[#E5DFD3] space-y-3">
                <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider block">
                  Lead Qualification & Specifier Profile
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3]">
                    <span className="text-[10px] font-bold text-[#8B8778] uppercase block">Scoring Tier</span>
                    <span className="text-sm font-bold text-[#111827] mt-0.5 block truncate">
                      {lead.leadTier ? `Tier ${lead.leadTier}` : "Standard"}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3]">
                    <span className="text-[10px] font-bold text-[#8B8778] uppercase block">Lead Score</span>
                    <span className="text-sm font-bold text-[#111827] mt-0.5 block">
                      {lead.totalScore !== undefined && lead.totalScore !== null ? `${lead.totalScore}/100` : "Evaluation Pending"}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3]">
                    <span className="text-[10px] font-bold text-[#8B8778] uppercase block">Workstations</span>
                    <span className="text-sm font-bold text-[#111827] mt-0.5 block truncate">
                      {lead.workstationCount ? `${lead.workstationCount} Seats` : "Confirm on call"}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3]">
                    <span className="text-[10px] font-bold text-[#8B8778] uppercase block">Floor Plan</span>
                    <span className="text-sm font-bold text-[#111827] mt-0.5 block">
                      {lead.hasFloorPlan ? "CAD Ready" : "Request on WhatsApp"}
                    </span>
                  </div>
                </div>

                {lead.operatorNotes && (
                  <div className="p-3 rounded-lg bg-[#FAF8F5] border border-[#E5DFD3] text-xs">
                    <span className="text-[10px] font-bold text-[#8B8778] uppercase block mb-1">
                      Initial Operator Notes & Attributions:
                    </span>
                    <p className="text-[#374151] leading-relaxed font-mono text-[11px]">
                      {lead.operatorNotes}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: WHATSAPP TEMPLATES */}
          {activeTab === "WHATSAPP" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-white border border-[#E5DFD3] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                    Select WhatsApp Message Template:
                  </span>
                  <span className="text-xs text-[#6B7280]">
                    Recipient: <strong className="text-[#111827] font-mono">{lead.phone}</strong>
                  </span>
                </div>

                {/* Template selector pills */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "CATALOG" as WhatsAppTemplateKey, label: "2026 Modular Catalog" },
                    { key: "TRIED_CALLING" as WhatsAppTemplateKey, label: "Tried Calling You" },
                    { key: "PRICING" as WhatsAppTemplateKey, label: "Factory Direct Pricing" },
                  ].map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => setActiveWaTemplate(tpl.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer border ${
                        activeWaTemplate === tpl.key
                          ? "bg-[#27AE60] text-white border-[#27AE60] shadow-sm"
                          : "bg-white text-[#4B5563] border-[#E5DFD3] hover:border-[#9CA3AF]"
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                {/* Editable Textarea */}
                <div>
                  <label className="text-[10px] font-bold text-[#8B8778] uppercase block mb-1">
                    Live Editable Message (customize before sending):
                  </label>
                  <textarea
                    rows={5}
                    value={waCustomText}
                    onChange={(e) => setWaCustomText(e.target.value)}
                    className="w-full p-3 text-xs sm:text-sm border border-[#E5DFD3] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#27AE60] bg-[#FAF8F5] leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <p className="text-[11px] text-[#6B7280]">
                    Advances stage from <strong>NEW</strong> to <strong>CONTACTED</strong> automatically.
                  </p>
                  <button
                    type="button"
                    onClick={() => onLaunchWhatsApp(lead, activeWaTemplate, waCustomText)}
                    className="px-4 py-2 bg-[#27AE60] hover:bg-[#219653] text-white font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send on WhatsApp</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CHRONOLOGICAL ACTIVITY & LOGS */}
          {activeTab === "LOGS" && (
            <div className="space-y-4">
              {/* Quick Note Input Box */}
              <div className="p-3.5 rounded-xl bg-white border border-[#E5DFD3] space-y-2">
                <span className="text-[10px] font-bold text-[#8B8778] uppercase block">
                  Record Call Discussion Note
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Type discussion notes here (press Enter to save)..."
                    value={quickNote}
                    onChange={(e) => setQuickNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveQuickNote();
                    }}
                    className="flex-1 px-3.5 py-2 text-xs sm:text-sm border border-[#E5DFD3] rounded-lg focus:outline-none focus:ring-1 focus:ring-[#000000] bg-[#FAF8F5]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveQuickNote}
                    disabled={!quickNote.trim() || savingNote}
                    className="px-4 py-2 bg-[#000000] hover:bg-[#1F2937] text-white text-xs font-semibold rounded-lg transition disabled:opacity-40 shrink-0 cursor-pointer"
                  >
                    {savingNote ? "Saving..." : "Save Note"}
                  </button>
                </div>
              </div>

              {/* Chronological Event History */}
              <div className="p-4 rounded-xl bg-white border border-[#E5DFD3] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                    Call History & System Telemetry
                  </span>
                  <span className="text-xs text-[#6B7280]">
                    Total Events: {events.length}
                  </span>
                </div>

                {loadingEvents ? (
                  <p className="text-xs text-[#9CA3AF] text-center py-4">Loading call history...</p>
                ) : events.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF] italic text-center py-4">
                    No call events logged yet for this lead. Press "Call Lead" or "Save Note" to record activity.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {events.map((evt) => (
                      <div
                        key={evt.id}
                        className="p-3 rounded-xl bg-[#FAF8F5] border border-[#F3F4F6] text-xs flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] shrink-0" />
                            <strong className="text-[#111827] font-bold text-xs truncate">
                              {evt.title}
                            </strong>
                            {evt.channel && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-white text-[#6B7280] border border-[#E5DFD3]">
                                {evt.channel}
                              </span>
                            )}
                          </div>
                          {evt.description && (
                            <p className="text-[11px] text-[#4B5563] pl-3.5 leading-relaxed">
                              {evt.description}
                            </p>
                          )}
                        </div>
                        <span className="text-[10px] text-[#9CA3AF] font-mono shrink-0">
                          {new Date(evt.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 sm:p-4 bg-[#FAF8F5] border-t border-[#E5DFD3] flex items-center justify-between text-xs text-[#6B7280] shrink-0">
          <span>
            Lead ID: <span className="font-mono">{lead.id}</span>
          </span>
          <button
            type="button"
            onClick={handleSmoothClose}
            className="px-4 py-1.5 rounded-lg bg-white border border-[#D8D3CB] hover:bg-[#F3EFE6] text-[#374151] font-semibold transition cursor-pointer"
          >
            Close Card
          </button>
        </div>
      </div>
    </div>
  );
}
