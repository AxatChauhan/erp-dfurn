'use client';

import React, { useState, useEffect, useRef, useMemo, useDeferredValue } from 'react';
import './lead-engine.css';
import '../clients/clients.css';
import '../enquiries/enquiries.css';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Mail, 
  Globe, 
  CheckCircle, 
  AlertCircle,
  XCircle, 
  Sparkles, 
  Search, 
  RefreshCw, 
  Play, 
  Square, 
  UserCheck, 
  Send, 
  ArrowRight,
  Plus,
  ShieldCheck,
  Briefcase,
  Users,
  Download,
  Eye,
  X,
  Copy,
  Check,
  Smartphone,
  PhoneCall,
  PhoneOff,
  Headphones,
  Clock,
  Settings,
  Calendar,
  MessageCircle,
  ExternalLink,
  Star,
  MessageSquare,
  GraduationCap,
  Stethoscope,
  Factory,
  Bed,
  Hotel,
  ChevronDown,
  UserPlus,
  Trash2,
  Filter,
  Lock
} from 'lucide-react';
import { LEAD_CATEGORIES, ZONES, SEGMENT_DEFINITIONS } from '@/lib/lead-engine/config';

export const LEAD_STATUS_TABS = [
  { key: 'ALL', label: 'All Leads' },
  { key: 'NEW', label: 'Dial Queue' },
  { key: 'CONTACTED', label: 'Contacted' },
  { key: 'INTERESTED', label: 'Interested' },
  { key: 'FOLLOW_UP', label: 'Follow-Up' },
  { key: 'QUALIFIED', label: 'Qualified' },
  { key: 'CONVERTED', label: 'Converted' },
  { key: 'DISQUALIFIED', label: 'Disqualified' },
] as const;

import { toast } from 'sonner';

export interface LeadItem {
  id: string;
  leadCode: string;
  companyName: string;
  category: string;
  segment?: string;
  scaleSummary?: string | null;
  employeeCount?: string | null;
  notableProjects?: string[];
  businessOverview?: string | null;
  aiStatus?: 'PENDING' | 'OPTIMIZED';
  auditLog?: Array<{
    step?: string;
    action?: string;
    timestamp?: string;
    verdict?: 'PASS' | 'FLAG' | 'INFO';
    details?: string;
    note?: string;
    previousStatus?: string;
    newStatus?: string;
    changedBy?: string;
    userRole?: string;
  }> | null;
  bossPriority?: 'HIGH' | 'NORMAL' | 'LOW';
  bossNotes?: string | null;
  isStarredByBoss?: boolean;
  contactPerson?: string | null;
  phone?: string | null;
  whatsappPhone?: string | null;
  email?: string | null;
  website?: string | null;
  mapsUrl?: string | null;
  address?: string | null;
  city: string;
  commercialFit: 'COMMERCIAL_EXCLUSIVE' | 'MIXED' | 'RESIDENTIAL_ONLY';
  qualityScore: number;
  leadTier: 'A+' | 'A' | 'B' | 'C';
  status: string;
  doNotCall?: boolean;
  icpVerdictReason?: string | null;
  primaryDecisionMaker?: {
    name: string;
    legalName?: string | null;
    title: string;
    din?: string | null;
    phone?: string | null;
    isDirectVerified?: boolean;
    badgeLabel?: string;
  } | null;
  rawIntelligence?: any;
  commercialKeywords?: string[];
  socialLinks?: {
    linkedin?: string;
    instagram?: string;
    facebook?: string;
    youtube?: string;
    twitter?: string;
    socialProfiles?: {
      instagram?: { url: string; handle?: string | null };
      facebook?: { url: string; page?: string | null };
      youtube?: { url: string; channel?: string | null };
      twitter?: { url: string; handle?: string | null };
      notes?: string;
    };
    website?: string;
    legalEntityName?: string;
    multiTouchAudit?: any;
    dataSources?: Record<string, string>;
    gstin?: string;
    hiring?: boolean;
    companySummary?: string;
    pitchHook?: string;
    productFit?: string[];
    buyerSignals?: { code: string; label: string; points: number }[];
    decisionMakers?: Array<{
      name: string;
      title: string;
      din?: string | null;
      legalName?: string | null;
      email?: string;
      source?: string;
      verifiedSources?: string[];
      linkedinUrl?: string | null;
      isPrimary?: boolean;
    }>;
    allLabeledPhones?: Array<{ number: string; label: string; type?: string; source?: string; isVerifiedDirect?: boolean }>;
    allEmails?: Array<{ email: string; label?: string; source: string; verified?: boolean }>;
    labeledPhones?: Array<{ number: string; label: string; type?: string; isVerifiedDirect?: boolean }>;
    labeledEmails?: Array<{ email: string; label?: string; source: string; verified?: boolean }>;
    mcaIntel?: {
      cin?: string | null;
      legalEntityName?: string | null;
      status?: string | null;
      companyAgeYears?: number | null;
      incorporationDate?: string | null;
      paidUpCapital?: string | null;
      authorizedCapital?: string | null;
      rocOffice?: string | null;
      industry?: string | null;
      subCategory?: string | null;
      classOfCompany?: string | null;
      lastBalanceSheet?: string | null;
      sourceUrl?: string | null;
      zaubaUrl?: string;
      rocEmail?: string | null;
    };
    linkedInIntel?: {
      companyUrl?: string | null;
      vanityName?: string | null;
      executiveProfiles?: Array<{
        name: string;
        profileUrl: string;
        title?: string;
      }>;
      verifiedPresence?: boolean;
    };
    gstinIntel?: { gstin: string; entityTypeLabel: string };
  } | null;
  enrichmentLog?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    employeeCode: string;
    designation: string;
  } | null;
  convertedEnquiry?: {
    id: string;
    enquiryNumber: string;
    stage: string;
  } | null;
  callSessions?: Array<{
    id: string;
    sessionCode: string;
    phoneNumber: string;
    status: string;
    dispatchedAt: string;
    connectedAt?: string | null;
    endedAt?: string | null;
    durationSeconds: number;
    durationFormatted?: string | null;
    outcome?: string | null;
    quickNotes?: string | null;
    recordingUrl?: string | null;
    recordingDuration?: number | null;
    transcription?: string | null;
    aiSummary?: string | null;
    detectedOutcome?: string | null;
    aiDispositionReady?: boolean;
    createdAt: string;
    rep?: {
      id: string;
      name: string;
      employeeCode: string;
    } | null;
  }>;
  siteVisits?: Array<{
    id: string;
    visitCode: string;
    status: string;
    scheduledAt: string;
    checkedInAt?: string | null;
    checkedOutAt?: string | null;
    checkInAddress?: string | null;
    isGeofenceVerified?: boolean;
    propertyType?: string | null;
    siteReadiness?: string | null;
    metContactName?: string | null;
    metContactRole?: string | null;
    metContactPhone?: string | null;
    visitNotes?: string | null;
    nextAction?: string | null;
    rep?: {
      id: string;
      name: string;
      employeeCode: string;
    } | null;
    photos?: Array<{
      id: string;
      url: string;
      category?: string | null;
      originalName?: string | null;
      caption?: string | null;
      uploadedByName?: string | null;
      createdAt: string;
    }>;
  }>;
  createdAt: string;
}

interface ActiveJob {
  id: string;
  category: string;
  zone: string;
  query: string;
  targetLimit: number;
  status: string;
  progress: number;
  statusMessage?: string | null;
  commercialCount: number;
  totalDiscovered: number;
  discardedCount?: number;
}

function decodeHtmlEntities(str?: string | null): string {
  if (!str) return '';
  return str
    .replace(/&#x2B;/gi, '+')
    .replace(/&#43;/g, '+')
    .replace(/%2B/gi, '+')
    .replace(/%20/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCharCode(parseInt(dec, 10)); } catch { return _; }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCharCode(parseInt(hex, 16)); } catch { return _; }
    })
    .trim();
}

function formatPhoneForDisplay(raw?: string | null, type?: string): string {
  if (!raw) return '';
  const decoded = decodeHtmlEntities(raw);
  const trimmed = decoded.trim();
  const digits = trimmed.replace(/\D/g, '');

  // Detect Ahmedabad / Gandhinagar landline (STD 079)
  if (
    type === 'LANDLINE' ||
    trimmed.startsWith('079') ||
    trimmed.startsWith('+91 79') ||
    trimmed.startsWith('+91079') ||
    trimmed.startsWith('+91-79') ||
    (digits.startsWith('079') && digits.length === 11) ||
    (digits.startsWith('9179') && digits.length === 12 && ['2', '3', '4', '5', '6'].includes(digits[4])) ||
    (digits.startsWith('79') && digits.length === 10 && ['2', '3', '4', '5', '6'].includes(digits[2]))
  ) {
    const localPart = digits.startsWith('9179')
      ? digits.slice(4)
      : digits.startsWith('079')
      ? digits.slice(3)
      : digits.startsWith('79')
      ? digits.slice(2)
      : digits;
    return '079 ' + localPart;
  }

  // Detect other Gujarat/Indian landlines
  const stdMatch = trimmed.match(/^(?:\+?91[\s-]?)?(0(?:261|265|281|278|288|22|11|80|20|40))[\s-]?(\d{6,8})$/);
  if (stdMatch) {
    return stdMatch[1] + ' ' + stdMatch[2];
  }

  // Indian Mobile: 10 digits starting with 6, 7, 8, 9
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return '+91 ' + digits;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return '+91 ' + digits.slice(1);
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return '+91 ' + digits.slice(2);
  }

  return trimmed;
}

export default function LeadEnginePage() {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userRole, setUserRole] = useState<string>('SALES');
  const [kpiStats, setKpiStats] = useState({
    totalLeads: 0,
    highTierCount: 0,
    corpItCount: 0,
    bossPriorityCount: 0,
    pendingAiAuditCount: 0,
    aiOptimizedCount: 0,
  });

  // Filters & Deferred Search
  const [selectedSegment, setSelectedSegment] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTier, setSelectedTier] = useState<string>('ALL');
  const [selectedZone, setSelectedZone] = useState<string>('ALL');
  const [selectedSalesperson, setSelectedSalesperson] = useState<string>('');
  const [corpItOnly, setCorpItOnly] = useState<boolean>(false);
  const [adminPriorityOnly, setAdminPriorityOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'priority' | 'score' | 'newest'>('priority');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearch = useDeferredValue(searchQuery);

  // Popover menus & Filter Dropdowns
  const [zoneOpen, setZoneOpen] = useState(false);
  const [spOpen, setSpOpen] = useState(false);
  const [sectorOpen, setSectorOpen] = useState(false);
  const [tierOpen, setTierOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [dialerQueueOpen, setDialerQueueOpen] = useState(false);
  const zoneRef = useRef<HTMLDivElement>(null);
  const spRef = useRef<HTMLDivElement>(null);
  const sectorRef = useRef<HTMLDivElement>(null);
  const tierRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const dialerQueueRef = useRef<HTMLDivElement>(null);

  const closeOtherPopovers = (except?: string) => {
    if (except !== 'zone') setZoneOpen(false);
    if (except !== 'sp') setSpOpen(false);
    if (except !== 'sector') setSectorOpen(false);
    if (except !== 'tier') setTierOpen(false);
    if (except !== 'status') setStatusOpen(false);
    if (except !== 'dialerQueue') setDialerQueueOpen(false);
  };

  // Accordion row expansion
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [animPhase, setAnimPhase] = useState<'opening' | 'closing' | null>(null);
  const animTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Multi-selection for Admin bulk actions
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [isBulkAssigning, setIsBulkAssigning] = useState(false);
  const [bulkAssignTarget, setBulkAssignTarget] = useState<string>('');

  // Modals & Drawers
  const [inspectLead, setInspectLead] = useState<LeadItem | null>(null);
  const [callerCardLead, setCallerCardLead] = useState<LeadItem | null>(null);
  const [selectedStatusTab, setSelectedStatusTab] = useState<string>('ALL');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [copiedAiPrompt, setCopiedAiPrompt] = useState(false);
  const [copiedModalPhone, setCopiedModalPhone] = useState<string | null>(null);
  const [copiedPitchId, setCopiedPitchId] = useState<string | null>(null);
  const [openPhoneMenuId, setOpenPhoneMenuId] = useState<string | null>(null);

  // Admin Directive / Note Modal (Replacing Boss Note)
  const [noteModalLead, setNoteModalLead] = useState<LeadItem | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState<string>('');
  const [adminPriorityLevel, setAdminPriorityLevel] = useState<'HIGH' | 'NORMAL' | 'LOW'>('HIGH');
  const [isSavingNote, setIsSavingNote] = useState<boolean>(false);
  const [togglingStarId, setTogglingStarId] = useState<string | null>(null);

  // Admin Generator Drawer
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [genCategory, setGenCategory] = useState<string>('CORPORATE_OFFICE');
  const [genZone, setGenZone] = useState<string>('Bodakdev');
  const [genCustomQuery, setGenCustomQuery] = useState<string>('');
  const [genTargetLimit, setGenTargetLimit] = useState<number>(10);
  const [genAssignedToId, setGenAssignedToId] = useState<string>('');
  const [salespersons, setSalespersons] = useState<Array<{ id: string; name: string; employeeCode: string }>>([]);

  // Active Job Telemetry
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(null);
  const [isStartingJob, setIsStartingJob] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Conversion State
  const [convertingId, setConvertingId] = useState<string | null>(null);

  // Telephony & Active Call State
  const [telephonyConfig, setTelephonyConfig] = useState<{
    telephonyEnabled: boolean;
    telephonyWebhookUrl: string | null;
    telephonyDeviceName: string | null;
  }>({
    telephonyEnabled: false,
    telephonyWebhookUrl: null,
    telephonyDeviceName: null,
  });
  const [isHandsetModalOpen, setIsHandsetModalOpen] = useState(false);
  const [handsetFormUrl, setHandsetFormUrl] = useState('');
  const [handsetFormDevice, setHandsetFormDevice] = useState('Samsung Galaxy A15 (SIM 1)');
  const [isSavingHandset, setIsSavingHandset] = useState(false);
  const [testRingStatus, setTestRingStatus] = useState<'idle' | 'testing' | 'success' | 'failed'>('idle');
  const [testRingMessage, setTestRingMessage] = useState('');

  // Live Call Session & 3-Second Post-Call HUD
  const [activeCallSession, setActiveCallSession] = useState<any | null>(null);
  const [callPhase, setCallPhase] = useState<'IDLE' | 'IN_CALL' | 'POST_CALL_HUD'>('IDLE');
  const [isDispatchingCall, setIsDispatchingCall] = useState(false);
  const [dispatchingLeadId, setDispatchingLeadId] = useState<string | null>(null);
  const [callTimerSeconds, setCallTimerSeconds] = useState(0);

  // Post-Call Disposition HUD
  const [hudOutcome, setHudOutcome] = useState<string>('INTERESTED_CATALOG');
  const [hudNotes, setHudNotes] = useState<string>('');
  const [hudFollowUpDate, setHudFollowUpDate] = useState<string>('');
  const [hudAutoAdvance, setHudAutoAdvance] = useState<boolean>(true);
  const [isSubmittingHud, setIsSubmittingHud] = useState(false);
  const [isAutoDisposing, setIsAutoDisposing] = useState(false);

  // Calling Station (Non-Admin Calling Queue)
  const [callsTodayCount, setCallsTodayCount] = useState<number>(0);
  const [dialerFilterQueue, setDialerFilterQueue] = useState<'ALL' | 'TO_CALL' | 'WON'>('ALL');

  // Track leads that have been dialed in this session
  const [calledLeadsInSession, setCalledLeadsInSession] = useState<Set<string>>(new Set());

  // Lead Analyst Metrics Modal (Admin Only)
  const [isAnalystModalOpen, setIsAnalystModalOpen] = useState(false);
  const [analystMetrics, setAnalystMetrics] = useState<any | null>(null);
  const [isLoadingAnalystMetrics, setIsLoadingAnalystMetrics] = useState(false);
  const [analystActiveTab, setAnalystActiveTab] = useState<'calls' | 'analysts' | 'locations' | 'siteVisits' | 'outcomes' | 'categories'>('calls');
  const [expandedAnalystCallId, setExpandedAnalystCallId] = useState<string | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; caption?: string; meta?: string } | null>(null);

  const fetchAnalystMetrics = async () => {
    setIsLoadingAnalystMetrics(true);
    try {
      const res = await fetch('/api/lead-engine/analyst-metrics');
      if (!res.ok) throw new Error('Failed to load analyst metrics');
      const data = await res.json();
      setAnalystMetrics(data);
    } catch (err: any) {
      toast.error(err.message || 'Error loading analyst metrics');
    } finally {
      setIsLoadingAnalystMetrics(false);
    }
  };

  const handleOpenAnalystModal = () => {
    setIsAnalystModalOpen(true);
    fetchAnalystMetrics();
  };

  // Read role from cookie or auth
  useEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)user_role=([^;]+)/);
    if (match) setUserRole(decodeURIComponent(match[1]));
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(d => {
        if (d.user?.role) setUserRole(d.user.role);
      })
      .catch(() => {});
  }, []);

  // Fetch initial data
  useEffect(() => {
    fetchLeads();
    fetchSalespersons();
    fetchTelephonyConfig();
    fetchCallsToday();
    checkActiveCallSession();
  }, [selectedSegment, selectedCategory, selectedTier, selectedZone, selectedSalesperson, corpItOnly, adminPriorityOnly, sortBy, deferredSearch]);

  // Close popovers on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (zoneRef.current && !zoneRef.current.contains(e.target as Node)) {
        setZoneOpen(false);
      }
      if (spRef.current && !spRef.current.contains(e.target as Node)) {
        setSpOpen(false);
      }
      if (sectorRef.current && !sectorRef.current.contains(e.target as Node)) {
        setSectorOpen(false);
      }
      if (tierRef.current && !tierRef.current.contains(e.target as Node)) {
        setTierOpen(false);
      }
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setStatusOpen(false);
      }
      if (dialerQueueRef.current && !dialerQueueRef.current.contains(e.target as Node)) {
        setDialerQueueOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Clean up timers
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
    };
  }, []);

  const fetchLeads = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedSegment !== 'ALL') params.set('segment', selectedSegment);
      if (selectedCategory !== 'ALL') params.set('category', selectedCategory);
      if (selectedTier !== 'ALL') params.set('tier', selectedTier);
      if (selectedZone !== 'ALL') params.set('zone', selectedZone);
      if (selectedSalesperson) params.set('assignedToId', selectedSalesperson);
      if (corpItOnly) params.set('corpItOnly', 'true');
      if (adminPriorityOnly) params.set('bossPriorityOnly', 'true');
      if (sortBy) params.set('sortBy', sortBy);
      if (deferredSearch) params.set('search', deferredSearch);

      const res = await fetch(`/api/lead-engine/leads?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      const fetchedLeads: LeadItem[] = data.leads || [];
      setLeads(fetchedLeads);
      setCallerCardLead(prev => (prev ? fetchedLeads.find(l => l.id === prev.id) || prev : null));
      setInspectLead(prev => (prev ? fetchedLeads.find(l => l.id === prev.id) || prev : null));
      if (data.kpis) {
        setKpiStats({
          totalLeads: data.kpis.totalLeads || 0,
          highTierCount: data.kpis.highTierCount || 0,
          corpItCount: data.kpis.corpItCount || 0,
          bossPriorityCount: data.kpis.bossPriorityCount || 0,
          pendingAiAuditCount: data.kpis.pendingAiAuditCount || 0,
          aiOptimizedCount: data.kpis.aiOptimizedCount || 0,
        });
      }
    } catch (err) {
      console.error('Failed to fetch leads:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSalespersons = async () => {
    try {
      const res = await fetch('/api/salespersons');
      if (!res.ok) return;
      const data = await res.json();
      setSalespersons(data.salespersons || []);
    } catch {}
  };

  const fetchTelephonyConfig = async () => {
    try {
      const res = await fetch('/api/telephony/rep-config');
      if (!res.ok) return;
      const data = await res.json();
      if (data.config) {
        setTelephonyConfig(data.config);
        if (data.config.telephonyWebhookUrl) {
          setHandsetFormUrl(data.config.telephonyWebhookUrl);
        }
        if (data.config.telephonyDeviceName) {
          setHandsetFormDevice(data.config.telephonyDeviceName);
        }
      }
    } catch {}
  };

  // Top Sector Calculation for KPI Card 3
  const topSectorInfo = useMemo(() => {
    const counts: Record<string, number> = {};
    leads.forEach(l => {
      const seg = l.segment || 'COMM-WKSP';
      const label = SEGMENT_DEFINITIONS[seg]?.name || l.category.replace(/_/g, ' ');
      counts[label] = (counts[label] || 0) + 1;
    });

    let topName = 'Corporate Workstations';
    let topCount = 0;
    Object.entries(counts).forEach(([name, count]) => {
      if (count > topCount) {
        topName = name;
        topCount = count;
      }
    });

    return { name: topName, count: topCount };
  }, [leads]);

  // Toggle Accordion Row with Smooth Animation
  const toggleRow = (id: string) => {
    if (animTimerRef.current) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }

    if (expandedId === id) {
      if (animPhase === 'closing') return;
      setAnimPhase('closing');
      animTimerRef.current = setTimeout(() => {
        setExpandedId(null);
        setAnimPhase(null);
        animTimerRef.current = null;
      }, 280);
    } else if (expandedId) {
      setAnimPhase('closing');
      animTimerRef.current = setTimeout(() => {
        setExpandedId(id);
        setAnimPhase('opening');
        animTimerRef.current = setTimeout(() => {
          setAnimPhase(null);
          animTimerRef.current = null;
        }, 380);
      }, 200);
    } else {
      setExpandedId(id);
      setAnimPhase('opening');
      animTimerRef.current = setTimeout(() => {
        setAnimPhase(null);
        animTimerRef.current = null;
      }, 380);
    }
  };

  // Multi-Select Handlers
  const handleSelectAll = () => {
    if (selectedLeadIds.size === leads.length) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(leads.map(l => l.id)));
    }
  };

  const handleToggleSelectRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedLeadIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Bulk Assign to Sales Rep
  const handleBulkAssign = async (employeeId: string) => {
    if (!employeeId || selectedLeadIds.size === 0) return;
    setIsBulkAssigning(true);
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: Array.from(selectedLeadIds),
          assignedToId: employeeId,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Assigned ${selectedLeadIds.size} leads to sales rep.`);
        setSelectedLeadIds(new Set());
        fetchLeads();
      } else {
        toast.error(data.error || 'Failed to assign leads');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error assigning leads');
    } finally {
      setIsBulkAssigning(false);
    }
  };

  // Bulk Star for Priority
  const handleBulkStarPriority = async () => {
    if (selectedLeadIds.size === 0) return;
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: Array.from(selectedLeadIds),
          isStarredByBoss: true,
          bossPriority: 'HIGH',
        }),
      });
      if (res.ok) {
        toast.success(`Marked ${selectedLeadIds.size} leads as Priority.`);
        setSelectedLeadIds(new Set());
        fetchLeads();
      }
    } catch (err: any) {
      toast.error('Error starring leads');
    }
  };

  // 1-Click Toggle Priority Star
  const handleTogglePriorityStar = async (leadId: string, currentStatus?: boolean, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTogglingStarId(leadId);
    try {
      const newStatus = !currentStatus;
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: leadId,
          isStarredByBoss: newStatus,
          bossPriority: newStatus ? 'HIGH' : 'NORMAL',
        }),
      });
      if (res.ok) {
        setLeads(prev =>
          prev.map(l => (l.id === leadId ? { ...l, isStarredByBoss: newStatus, bossPriority: newStatus ? 'HIGH' : 'NORMAL' } : l))
        );
        toast.success(newStatus ? 'Account marked as Priority.' : 'Priority flag removed.');
      }
    } catch {
      toast.error('Failed to update priority flag');
    } finally {
      setTogglingStarId(null);
    }
  };


  // 1-Tap Lead Status Transition
  const handleUpdateLeadStatus = async (
    leadId: string,
    newStatus: string,
    options?: { note?: string; disqualifiedReason?: string; disqualifiedNote?: string; nextFollowUpAt?: string }
  ) => {
    setIsUpdatingStatus(true);
    try {
      const res = await fetch('/api/lead-engine/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId,
          status: newStatus,
          note: options?.note,
          disqualifiedReason: options?.disqualifiedReason,
          disqualifiedNote: options?.disqualifiedNote,
          nextFollowUpAt: options?.nextFollowUpAt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update lead status');
        return;
      }
      toast.success(`Lead status moved to ${newStatus}`);
      setLeads(prev =>
        prev.map(l => {
          if (l.id === leadId) {
            const raw = (l.rawIntelligence as Record<string, any>) || {};
            const stageDates = data.leadStageDates || {
              ...(raw.leadStageDates || {}),
              [`${newStatus.toLowerCase()}At`]: new Date().toISOString(),
            };
            return {
              ...l,
              status: newStatus,
              rawIntelligence: {
                ...raw,
                leadStageDates: stageDates,
                disqualifiedReason: options?.disqualifiedReason || raw.disqualifiedReason,
                disqualifiedNote: options?.disqualifiedNote || raw.disqualifiedNote,
                nextFollowUpAt: options?.nextFollowUpAt || raw.nextFollowUpAt,
              },
            };
          }
          return l;
        })
      );
      if (callerCardLead?.id === leadId) {
        setCallerCardLead(prev => (prev ? { ...prev, status: newStatus } : null));
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Helper to extract all verified numbers cleanly
  const getAllNumbersForLead = (lead: LeadItem) => {
    const result: Array<{ number: string; label: string }> = [];
    const seen = new Set<string>();

    const addNum = (raw?: string | null, label?: string) => {
      if (!raw) return;
      const decoded = decodeHtmlEntities(raw);
      const digits = decoded.replace(/\D/g, '');
      const key = digits.length >= 10 ? digits.slice(-10) : digits;
      if (key && !seen.has(key)) {
        seen.add(key);
        result.push({ number: formatPhoneForDisplay(decoded), label: label || 'Direct' });
      }
    };

    if (lead.phone) addNum(lead.phone, 'Primary');

    const extra = lead.socialLinks?.allLabeledPhones || [];
    extra.forEach(p => {
      if (p.number) addNum(p.number, p.label || 'Direct');
    });

    if (lead.whatsappPhone) addNum(lead.whatsappPhone, 'WhatsApp');

    return result.length > 0 ? result : (lead.phone ? [{ number: formatPhoneForDisplay(lead.phone), label: 'Primary' }] : []);
  };

  // Helper for subtle state-based background color coding
  const getLeadStatusClass = (status?: string | null) => {
    switch (status) {
      case 'INTERESTED':
        return 'le-row-interested';
      case 'QUALIFIED':
        return 'le-row-qualified';
      case 'FOLLOW_UP':
        return 'le-row-follow-up';
      case 'DISQUALIFIED':
        return 'le-row-disqualified';
      default:
        return '';
    }
  };

  const getLeadCardStatusClass = (status?: string | null) => {
    switch (status) {
      case 'INTERESTED':
        return 'le-card-interested';
      case 'QUALIFIED':
        return 'le-card-qualified';
      case 'FOLLOW_UP':
        return 'le-card-follow-up';
      case 'DISQUALIFIED':
        return 'le-card-disqualified';
      default:
        return '';
    }
  };

  const getLeadCardHeaderClass = (status?: string | null) => {
    switch (status) {
      case 'INTERESTED':
        return 'le-card-interested-header';
      case 'QUALIFIED':
        return 'le-card-qualified-header';
      case 'FOLLOW_UP':
        return 'le-card-follow-up-header';
      case 'DISQUALIFIED':
        return 'le-card-disqualified-header';
      default:
        return '';
    }
  };

  // 5-Step Commercial Journey Stepper (Modeled on Enquiry Module)
  const buildLeadJourneySteps = (lead: LeadItem) => {
    const status = lead.status || (lead.convertedEnquiry ? 'CONVERTED' : 'NEW');
    const stageDates = (lead.rawIntelligence as any)?.leadStageDates || {};
    const isDisqualified = status === 'DISQUALIFIED';
    const isConverted = status === 'CONVERTED' || !!lead.convertedEnquiry;

    const order = ['NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'CONVERTED'];
    const curIdx = order.indexOf(status);

    const fmtDate = (d?: string | null) => {
      if (!d) return '';
      try {
        const dt = new Date(d);
        return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      } catch {
        return '';
      }
    };

    return [
      {
        label: 'Discovered',
        sub: lead.createdAt ? fmtDate(lead.createdAt) : 'Scraped',
        state: 'done',
      },
      {
        label: 'Contacted',
        sub: stageDates.contactedAt ? fmtDate(stageDates.contactedAt) : (curIdx >= 1 || isConverted ? 'Outreach logged' : 'Pending dial'),
        state: curIdx >= 1 || isConverted ? 'done' : (status === 'NEW' ? 'active' : 'todo'),
      },
      {
        label: 'Catalog Shared',
        sub: stageDates.interestedAt ? fmtDate(stageDates.interestedAt) : (curIdx >= 2 || isConverted ? 'Catalog shared' : 'Pending pitch'),
        state: curIdx >= 2 || isConverted ? 'done' : (curIdx === 1 ? 'active' : 'todo'),
      },
      {
        label: 'Qualified',
        sub: stageDates.qualifiedAt ? fmtDate(stageDates.qualifiedAt) : (curIdx >= 3 || isConverted ? 'Fit verified' : 'Pending review'),
        state: curIdx >= 3 || isConverted ? 'done' : (curIdx === 2 ? 'active' : 'todo'),
      },
      {
        label: 'Converted',
        sub: lead.convertedEnquiry ? `#${lead.convertedEnquiry.enquiryNumber}` : (isConverted ? 'Enquiry active' : (isDisqualified ? 'Disqualified' : 'Not converted')),
        state: isConverted ? 'done' : (isDisqualified ? 'bad' : 'todo'),
      },
    ];
  };

  // Open Admin Directive / Note Modal
  const handleOpenNoteModal = (lead: LeadItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setNoteModalLead(lead);
    setAdminNoteInput(lead.bossNotes || '');
    setAdminPriorityLevel(lead.bossPriority || 'HIGH');
  };

  // Save Admin Directive Note
  const handleSaveAdminNote = async () => {
    if (!noteModalLead) return;
    setIsSavingNote(true);
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: noteModalLead.id,
          bossNotes: adminNoteInput.trim() || null,
          bossPriority: adminPriorityLevel,
          isStarredByBoss: adminPriorityLevel === 'HIGH' ? true : noteModalLead.isStarredByBoss,
        }),
      });
      if (res.ok) {
        setLeads(prev =>
          prev.map(l =>
            l.id === noteModalLead.id
              ? {
                  ...l,
                  bossNotes: adminNoteInput.trim() || null,
                  bossPriority: adminPriorityLevel,
                  isStarredByBoss: adminPriorityLevel === 'HIGH' ? true : l.isStarredByBoss,
                }
              : l
          )
        );
        toast.success('Admin directive saved.');
        setNoteModalLead(null);
      } else {
        toast.error('Failed to save directive');
      }
    } catch {
      toast.error('Error saving directive');
    } finally {
      setIsSavingNote(false);
    }
  };

  // Convert to Enquiry
  const convertToEnquiry = async (leadId: string) => {
    setConvertingId(leadId);
    try {
      const res = await fetch('/api/lead-engine/convert-to-enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to convert to enquiry');
        return;
      }
      toast.success(`Converted to Enquiry #${data.enquiry.enquiryNumber}!`);
      setLeads(prev =>
        prev.map(l => (l.id === leadId ? { ...l, convertedEnquiry: data.enquiry, status: 'CONVERTED' } : l))
      );
    } catch (err: any) {
      toast.error(err.message || 'Network error during conversion');
    } finally {
      setConvertingId(null);
    }
  };

  // 1-Click Push-to-Dial via D'furn Dialer & Sync
  const dispatchMobileCall = async (lead?: LeadItem | null, customPhone?: string | null) => {
    const targetPhone = customPhone || lead?.phone;
    if (!targetPhone) {
      toast.error('No valid phone number to dial');
      return;
    }

    if (lead?.doNotCall) {
      toast.error('Strict DNC Protection: This lead is marked Do Not Call.');
      return;
    }

    if (lead?.id) {
      setCalledLeadsInSession(prev => new Set(prev).add(lead.id));
    }

    if (!telephonyConfig.telephonyWebhookUrl) {
      setIsHandsetModalOpen(true);
      return;
    }

    setDispatchingLeadId(lead?.id || 'manual');
    setIsDispatchingCall(true);
    try {
      const res = await fetch('/api/telephony/dispatch-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead?.id,
          phoneNumber: targetPhone,
          contactPerson: lead?.primaryDecisionMaker?.name || lead?.contactPerson,
          companyName: lead?.companyName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.requiresHandsetSetup) {
          setIsHandsetModalOpen(true);
        } else {
          toast.error(data.error || 'Failed to dispatch call to handset');
        }
        return;
      }

      setActiveCallSession({
        ...data.session,
        lead,
        device: data.device,
      });
      setCallPhase('IN_CALL');
      setCallTimerSeconds(0);
      toast.success(`Waking ${data.device || 'Android handset'} to dial ${formatPhoneForDisplay(targetPhone)}`);
    } catch (err: any) {
      toast.error(`Call error: ${err.message || 'Network error'}`);
    } finally {
      setIsDispatchingCall(false);
      setDispatchingLeadId(null);
    }
  };

  // End Active Call
  const endActiveCall = async () => {
    if (!activeCallSession?.id) {
      setCallPhase('IDLE');
      return;
    }
    const sessionToDispose = activeCallSession;
    try {
      const res = await fetch('/api/telephony/active-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionToDispose.id,
          action: 'end',
        }),
      });
      const data = await res.json();
      if (data.session) {
        setActiveCallSession(data.session);
      }
    } catch {}
    setCallPhase('POST_CALL_HUD');

    // Automatically trigger Call Audio Transcription & Auto-Disposition
    // Derived strictly from mobile-reported session duration, not browser HUD timer
    handleTriggerAiAutoDisposition(sessionToDispose.id, sessionToDispose.durationSeconds || undefined);
  };

  // 1-Click WhatsApp Pitch Message
  const openWhatsAppPitch = (lead: LeadItem, directPhone?: string | null) => {
    const phoneToUse = directPhone || lead.whatsappPhone || lead.phone;
    if (!phoneToUse) {
      toast.error('No phone number available for WhatsApp');
      return;
    }
    const digits = phoneToUse.replace(/\D/g, '');
    const cleanNumber = digits.length === 10 ? `91${digits}` : digits;

    const recipientName = lead.primaryDecisionMaker?.name || lead.contactPerson || 'Team';
    const company = lead.companyName || 'your office';
    const pitchMessage =
      lead.socialLinks?.pitchHook ||
      `Hello ${recipientName}, I am contacting you from D'furn Modular Systems Ahmedabad.\n\nWe manufacture factory-direct ergonomic linear workstations and commercial modular systems locally in Ahmedabad.\n\nSharing our 2026 Commercial Workstation Catalog for ${company}. Would you like to review our catalog or schedule a brief factory visit?`;

    const text = encodeURIComponent(pitchMessage);
    window.open(`https://wa.me/${cleanNumber}?text=${text}`, '_blank');
  };

  // Submit Disposition from 3-Second HUD
  const submitDisposition = async () => {
    if (!activeCallSession?.id) {
      setCallPhase('IDLE');
      return;
    }

    setIsSubmittingHud(true);
    try {
      const res = await fetch('/api/telephony/disposition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: activeCallSession.id,
          leadId: activeCallSession.leadId || activeCallSession.lead?.id,
          outcome: hudOutcome,
          disposition: hudOutcome,
          notes: hudNotes.trim() || undefined,
          quickNotes: hudNotes.trim() || undefined,
          followUpDate: hudFollowUpDate || undefined,
          nextFollowUpAt: hudFollowUpDate || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save call disposition');
        return;
      }

      toast.success('Call outcome recorded.');
      const currentLeadId = activeCallSession.leadId || activeCallSession.lead?.id;
      setCallPhase('IDLE');
      setActiveCallSession(null);
      setHudNotes('');
      setHudFollowUpDate('');
      fetchLeads();

      // Auto-advance to next lead if enabled
      if (hudAutoAdvance && currentLeadId) {
        const currIdx = leads.findIndex(l => l.id === currentLeadId);
        if (currIdx !== -1 && currIdx < leads.length - 1) {
          const nextLead = leads[currIdx + 1];
          toggleRow(nextLead.id);
          toast.info(`Next Account: ${nextLead.companyName}`);
        }
      }
    } catch (err: any) {
      toast.error(`Disposition error: ${err.message}`);
    } finally {
      setIsSubmittingHud(false);
    }
  };

  // Keyboard Shortcuts for 3-Second HUD
  useEffect(() => {
    if (callPhase !== 'POST_CALL_HUD') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          submitDisposition();
        }
        return;
      }

      if (e.key === '1') setHudOutcome('INTERESTED_CATALOG');
      else if (e.key === '2') setHudOutcome('QUOTE_REQUESTED');
      else if (e.key === '3') setHudOutcome('FOLLOW_UP');
      else if (e.key === '4') setHudOutcome('GATEKEEPER');
      else if (e.key === '5') setHudOutcome('BUSY_CALLBACK');
      else if (e.key === '6') setHudOutcome('NOT_ICP');
      else if (e.key === 'Escape') setCallPhase('IDLE');
      else if (e.key === 'Enter') {
        e.preventDefault();
        submitDisposition();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [callPhase, hudOutcome, hudNotes, hudFollowUpDate, activeCallSession, hudAutoAdvance]);

  const fetchCallsToday = async () => {
    try {
      const res = await fetch('/api/telephony/call-log?limit=50');
      if (!res.ok) return;
      const data = await res.json();
      const todayStr = new Date().toISOString().slice(0, 10);
      const count = (data.logs || []).filter((l: any) => (l.dispatchedAt || l.createdAt || '').slice(0, 10) === todayStr).length;
      setCallsTodayCount(count);
    } catch {}
  };

  const handleTriggerAiAutoDisposition = async (overrideSessionId?: string, overrideDuration?: number) => {
    const targetSessionId = overrideSessionId || activeCallSession?.id;
    if (!targetSessionId) return;
    setIsAutoDisposing(true);
    try {
      const res = await fetch('/api/telephony/auto-disposition', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: targetSessionId,
          durationSeconds: overrideDuration || activeCallSession?.durationSeconds || undefined,
        }),
      });
      const data = await res.json();
      if (data.success && data.aiDisposition) {
        setHudOutcome(data.aiDisposition.detectedOutcome);
        setHudNotes(data.aiDisposition.aiSummary);
        if (data.aiDisposition.suggestedFollowUp) {
          try {
            setHudFollowUpDate(new Date(data.aiDisposition.suggestedFollowUp).toISOString().slice(0, 16));
          } catch {}
        }
        setActiveCallSession((prev: any) => ({
          ...prev,
          aiDispositionReady: true,
          detectedOutcome: data.aiDisposition.detectedOutcome,
          aiSummary: data.aiDisposition.aiSummary,
          transcription: data.aiDisposition.transcription,
          suggestedFollowUp: data.aiDisposition.suggestedFollowUp,
        }));
        toast.success("AI Call Transcription & Auto-Disposition ready!");
      } else {
        toast.error(data.error || 'Auto-disposition failed');
      }
    } catch (err: any) {
      toast.error(err.message || 'Auto-disposition error');
    } finally {
      setIsAutoDisposing(false);
    }
  };

  const checkActiveCallSession = async () => {
    try {
      const res = await fetch('/api/telephony/active-session');
      if (!res.ok) return;
      const data = await res.json();
      if (data.phase === 'IN_CALL' && data.session) {
        setActiveCallSession(data.session);
        setCallPhase('IN_CALL');
      } else if (data.phase === 'POST_CALL_HUD' && data.session) {
        setActiveCallSession(data.session);
        if (data.session.durationSeconds) {
          setCallTimerSeconds(data.session.durationSeconds);
        }
        if (data.session.detectedOutcome) {
          setHudOutcome(data.session.detectedOutcome);
        }
        if (data.session.aiSummary) {
          setHudNotes(data.session.aiSummary);
        }
        if (data.session.suggestedFollowUp) {
          try {
            setHudFollowUpDate(new Date(data.session.suggestedFollowUp).toISOString().slice(0, 16));
          } catch {}
        }
        setCallPhase('POST_CALL_HUD');
      }
    } catch {}
  };

  // Call duration counter & automatic phone hang-up detector
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    let pollInterval: NodeJS.Timeout | null = null;

    if (callPhase === 'IN_CALL') {
      timer = setInterval(() => setCallTimerSeconds(prev => prev + 1), 1000);

      // Automatically detect when phone call ends on the handset
      pollInterval = setInterval(async () => {
        try {
          const res = await fetch('/api/telephony/active-session');
          if (!res.ok) return;
          const data = await res.json();
          if (data.phase === 'POST_CALL_HUD' && data.session) {
            setActiveCallSession(data.session);
            if (data.session.durationSeconds) {
              setCallTimerSeconds(data.session.durationSeconds);
            }
            if (data.session.detectedOutcome) {
              setHudOutcome(data.session.detectedOutcome);
            }
            if (data.session.aiSummary) {
              setHudNotes(data.session.aiSummary);
            }
            if (data.session.suggestedFollowUp) {
              try {
                setHudFollowUpDate(new Date(data.session.suggestedFollowUp).toISOString().slice(0, 16));
              } catch {}
            }
            setCallPhase('POST_CALL_HUD');
          } else if (data.phase === 'IDLE' && !data.session) {
            setCallPhase('IDLE');
          }
        } catch {}
      }, 1500);
    }

    return () => {
      if (timer) clearInterval(timer);
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [callPhase]);

  // Export CSV
  const handleExportCsv = () => {
    if (leads.length === 0) return;
    const exportData = selectedLeadIds.size > 0 ? leads.filter(l => selectedLeadIds.has(l.id)) : leads;
    const headers = [
      'Lead Code',
      'Company Name',
      'Category',
      'Segment',
      'Quality Tier',
      'Score',
      'Phone',
      'Email',
      'Decision Maker',
      'Facility Scale',
      'Projects',
      'Priority Note',
      'Address',
    ];

    const rows = exportData.map(l => [
      `"${l.leadCode}"`,
      `"${l.companyName.replace(/"/g, '""')}"`,
      `"${l.category}"`,
      `"${l.segment || ''}"`,
      `"${l.leadTier}"`,
      l.qualityScore,
      `"${l.phone || ''}"`,
      `"${l.email || ''}"`,
      `"${(l.primaryDecisionMaker?.name || l.contactPerson || '').replace(/"/g, '""')}"`,
      `"${(l.scaleSummary || '').replace(/"/g, '""')}"`,
      `"${(l.notableProjects || []).join('; ').replace(/"/g, '""')}"`,
      `"${(l.bossNotes || '').replace(/"/g, '""')}"`,
      `"${(l.address || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Dfurn_Commercial_Leads_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${exportData.length} leads to CSV.`);
  };

  // Launch Lead Discovery Job
  const handleStartDiscoveryJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsStartingJob(true);
    try {
      const res = await fetch('/api/lead-engine/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: genCategory,
          zone: genZone,
          query: genCustomQuery.trim() || undefined,
          targetLimit: genTargetLimit,
          assignedToId: genAssignedToId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to start discovery');
        return;
      }
      const active = data.job || {
        id: data.jobId,
        category: genCategory,
        zone: genZone,
        query: data.query || `${genCategory} in ${genZone} Ahmedabad`,
        targetLimit: genTargetLimit,
        status: 'PENDING',
        progress: 0,
        statusMessage: 'Discovery run initialized...',
        commercialCount: 0,
        totalDiscovered: 0,
      };
      setActiveJob(active);
      setIsGeneratorOpen(false);
      toast.success('Autonomous lead discovery run started.');

      // Start Polling
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      const targetJobId = data.jobId || data.job?.id;
      if (targetJobId) {
        pollTimerRef.current = setInterval(async () => {
          try {
            const sRes = await fetch(`/api/lead-engine/jobs/${targetJobId}`);
            if (!sRes.ok) return;
            const sData = await sRes.json();
            if (sData.job) {
              setActiveJob(sData.job);
              if (sData.job.status === 'COMPLETED' || sData.job.status === 'FAILED' || sData.job.status === 'ABORTED') {
                if (pollTimerRef.current) clearInterval(pollTimerRef.current);
                fetchLeads();
              }
            }
          } catch {}
        }, 3000);
      }
    } catch (err: any) {
      toast.error(err.message || 'Error launching discovery');
    } finally {
      setIsStartingJob(false);
    }
  };

  // Abort Discovery Job
  const abortDiscovery = async () => {
    if (!activeJob) return;
    try {
      await fetch(`/api/lead-engine/jobs/${activeJob.id}/abort`, {
        method: 'POST',
      });
      toast.info('Discovery run aborted.');
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      setActiveJob(null);
      fetchLeads();
    } catch {}
  };

  const isAdmin = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';
  const effectiveIsAdmin = isAdmin;

  const statusTallies = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: leads.length,
      NEW: 0,
      CONTACTED: 0,
      INTERESTED: 0,
      FOLLOW_UP: 0,
      QUALIFIED: 0,
      CONVERTED: 0,
      DISQUALIFIED: 0,
    };
    leads.forEach(l => {
      const s = l.status || (l.convertedEnquiry ? 'CONVERTED' : 'NEW');
      if (s in counts) counts[s]++;
      else counts.NEW++;
    });
    return counts;
  }, [leads]);

  const displayedLeads = useMemo(() => {
    let list = leads;
    if (selectedStatusTab !== 'ALL') {
      list = list.filter(l => {
        const s = l.status || (l.convertedEnquiry ? 'CONVERTED' : 'NEW');
        return s === selectedStatusTab;
      });
    }
    if (!effectiveIsAdmin) {
      if (dialerFilterQueue === 'TO_CALL') list = list.filter(l => !l.convertedEnquiry && l.status !== 'DISQUALIFIED');
      if (dialerFilterQueue === 'WON') list = list.filter(l => !!l.convertedEnquiry || l.status === 'CONVERTED');
    }
    return list;
  }, [leads, selectedStatusTab, effectiveIsAdmin, dialerFilterQueue]);
  const filterDirty = selectedSegment !== 'ALL' || selectedCategory !== 'ALL' || selectedStatusTab !== 'ALL' || selectedTier !== 'ALL' || selectedZone !== 'ALL' || !!selectedSalesperson || corpItOnly || adminPriorityOnly || !!searchQuery;

  const handleClearFilters = () => {
    setSelectedSegment('ALL');
    setSelectedCategory('ALL');
    setSelectedStatusTab('ALL');
    setSelectedTier('ALL');
    setSelectedZone('ALL');
    setSelectedSalesperson('');
    setCorpItOnly(false);
    setAdminPriorityOnly(false);
    setSearchQuery('');
    setExpandedId(null);
  };

  // Shared Call Details, Recording & Transcript Section (Shown on Lead Card & Intel Dossier when calls exist)
  const renderCallHistorySection = (callSessions?: LeadItem['callSessions'], fallbackRepName?: string | null) => {
    if (!callSessions || callSessions.length === 0) return null;

    const formatOutcomeLabel = (raw?: string | null) => {
      if (!raw) return 'LOGGED';
      return raw.replace(/_/g, ' ');
    };

    return (
      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14, marginBottom: 16 }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #E5DFD3', paddingBottom: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Headphones size={12} style={{ color: '#FF7700' }} />
            CALL DETAILS, RECORDINGS &amp; TRANSCRIPTS ({callSessions.length})
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {callSessions.map((cs, cIdx) => {
            const callTimeRaw = cs.connectedAt || cs.dispatchedAt || cs.createdAt;
            let callTimeStr = '';
            let endTimeStr = '';
            try {
              if (callTimeRaw) {
                callTimeStr = new Date(callTimeRaw).toLocaleString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });
              }
              if (cs.endedAt) {
                endTimeStr = new Date(cs.endedAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                });
              }
            } catch {}

            const outcomeTag = cs.outcome || cs.detectedOutcome || cs.status;
            const effectiveSec = cs.recordingDuration || cs.durationSeconds || 0;
            const durationText =
              cs.durationFormatted && cs.durationFormatted !== 'Recorded'
                ? cs.durationFormatted
                : `${effectiveSec}s`;

            return (
              <div
                key={cs.id || cIdx}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E5DFD3',
                  borderRadius: 8,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                {/* Call Header Meta */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <PhoneCall size={12} style={{ color: '#FF7700', flexShrink: 0 }} />
                    <span style={{ fontFamily: 'monospace', fontSize: 12, fontWeight: 700, color: '#000000' }}>
                      {formatPhoneForDisplay(cs.phoneNumber)}
                    </span>
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        padding: '1.5px 6px',
                        borderRadius: 4,
                        background: cs.outcome === 'INTERESTED_CATALOG' || cs.outcome === 'QUOTE_REQUESTED' ? '#DCFCE7' : cs.outcome === 'NOT_ICP' || cs.outcome === 'WRONG_NUMBER' ? '#FEE2E2' : '#F4F1EC',
                        color: cs.outcome === 'INTERESTED_CATALOG' || cs.outcome === 'QUOTE_REQUESTED' ? '#166534' : cs.outcome === 'NOT_ICP' || cs.outcome === 'WRONG_NUMBER' ? '#991B1B' : '#333333',
                        border: '1px solid #E5DFD3',
                        textTransform: 'uppercase',
                      }}
                    >
                      {formatOutcomeLabel(outcomeTag)}
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: cs.durationSeconds > 0 ? '#15803D' : '#8B8778', fontFamily: 'monospace' }}>
                      {durationText}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, color: '#8B8778' }}>
                    {(cs.rep?.name || fallbackRepName) && (
                      <span style={{ fontWeight: 500, color: '#333333' }}>
                        {cs.rep?.name || fallbackRepName}
                      </span>
                    )}
                    {callTimeStr && (
                      <span>
                        {(cs.rep?.name || fallbackRepName) ? '· ' : ''}{callTimeStr}{endTimeStr ? ` (Ended ${endTimeStr})` : ''}
                      </span>
                    )}
                  </div>
                </div>

                {/* Audio Recording Player */}
                {cs.recordingUrl && (
                  <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 6, padding: '6px 8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase' }}>
                        Call Recording
                      </span>
                      <a
                        href={cs.recordingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 10, fontWeight: 600, color: '#FF7700', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                      >
                        <span>Open Audio</span>
                        <ExternalLink size={10} />
                      </a>
                    </div>
                    <audio controls preload="none" src={cs.recordingUrl} style={{ width: '100%', height: 32 }} />
                  </div>
                )}

                {/* AI Call Audio Transcript */}
                {cs.transcription && (
                  <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 6, padding: '7px 9px' }}>
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 2 }}>
                      Call Audio Transcript
                    </div>
                    <div style={{ fontSize: 11.5, color: '#333333', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                      {cs.transcription}
                    </div>
                  </div>
                )}

                {/* AI Summary / Caller Notes */}
                {(cs.aiSummary || cs.quickNotes) && (
                  <div style={{ fontSize: 11.5, color: '#333333', lineHeight: 1.45, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {cs.aiSummary && (
                      <div>
                        <span style={{ fontWeight: 700, color: '#000000', fontSize: 10.5 }}>AI Summary: </span>
                        <span>{cs.aiSummary}</span>
                      </div>
                    )}
                    {cs.quickNotes && cs.quickNotes !== cs.aiSummary && (
                      <div>
                        <span style={{ fontWeight: 700, color: '#000000', fontSize: 10.5 }}>Caller Notes: </span>
                        <span>{cs.quickNotes}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  // Shared Site Visits & Photos Section (Shown on Intel Dossier & Lead Card when visits exist)
  const renderSiteVisitsSection = (siteVisits?: LeadItem['siteVisits'], fallbackRepName?: string | null) => {
    if (!siteVisits || siteVisits.length === 0) return null;

    return (
      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14, marginBottom: 16 }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #E5DFD3', paddingBottom: 6 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <MapPin size={12} style={{ color: '#FF7700' }} />
            SITE VISITS &amp; FIELD PHOTOS ({siteVisits.length})
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {siteVisits.map((v, vIdx) => {
            const visitDateStr = v.checkedInAt || v.scheduledAt;
            let formattedDate = '';
            try {
              if (visitDateStr) {
                formattedDate = new Date(visitDateStr).toLocaleString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });
              }
            } catch {}

            return (
              <div
                key={v.id || vIdx}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E5DFD3',
                  borderRadius: 8,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'monospace', fontSize: 11.5, fontWeight: 700, color: '#000000' }}>
                      {v.visitCode}
                    </span>
                    <span
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        padding: '1.5px 6px',
                        borderRadius: 4,
                        background: v.status === 'COMPLETED' ? '#DCFCE7' : v.status === 'IN_PROGRESS' ? '#FFF7ED' : '#F4F1EC',
                        color: v.status === 'COMPLETED' ? '#166534' : v.status === 'IN_PROGRESS' ? '#C2410C' : '#333333',
                        border: '1px solid #E5DFD3',
                      }}
                    >
                      {v.status}
                    </span>
                    {v.isGeofenceVerified && (
                      <span style={{ fontSize: 9.5, fontWeight: 700, padding: '1.5px 6px', borderRadius: 4, background: '#E8F7EE', color: '#1E7E44' }}>
                        GPS Verified
                      </span>
                    )}
                    {v.siteReadiness && (
                      <span style={{ fontSize: 10, fontWeight: 600, color: '#555555', background: '#FAF8F5', padding: '1.5px 6px', borderRadius: 4, border: '1px solid #E5DFD3' }}>
                        {v.propertyType || 'Commercial'} · {v.siteReadiness}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 10.5, color: '#8B8778' }}>
                    {(v.rep?.name || fallbackRepName) ? `${v.rep?.name || fallbackRepName} · ` : ''}{formattedDate}
                  </div>
                </div>

                {v.checkInAddress && (
                  <div style={{ fontSize: 11, color: '#555555' }}>
                    <strong style={{ color: '#000000' }}>Site Address:</strong> {v.checkInAddress}
                  </div>
                )}

                {v.visitNotes && (
                  <div style={{ fontSize: 11.5, color: '#333333', lineHeight: 1.45 }}>
                    <strong style={{ color: '#000000' }}>Inspection Notes:</strong> {v.visitNotes}
                  </div>
                )}

                {v.photos && v.photos.length > 0 && (
                  <div>
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 6 }}>
                      Captured Site Photos ({v.photos.length})
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 8 }}>
                      {v.photos.map((p, pIdx) => (
                        <button
                          key={p.id || pIdx}
                          type="button"
                          onClick={() =>
                            setLightboxPhoto({
                              url: p.url,
                              caption: p.caption || p.originalName || 'Site Inspection Photo',
                              meta: `${v.visitCode}${v.rep?.name ? ` · ${v.rep.name}` : ''}`,
                            })
                          }
                          style={{
                            border: '1px solid #E5DFD3',
                            borderRadius: 6,
                            overflow: 'hidden',
                            background: '#FAF8F5',
                            padding: 0,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                          title="Click to enlarge site photo"
                        >
                          <img
                            src={p.url}
                            alt={p.caption || 'Site Visit Photo'}
                            style={{ width: '100%', height: 84, objectFit: 'cover', display: 'block' }}
                          />
                          <div style={{ padding: '4px 6px', fontSize: 9.5, color: '#333333', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {p.caption || p.category || 'Site Photo'}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="le-container">
      {/* 2. ACTIVE JOB TELEMETRY BAR (DISCOVERY IN PROGRESS - ADMIN ONLY) */}
      {effectiveIsAdmin && activeJob && (
        <div className="mb-4 p-4 rounded-xl border border-orange-200 bg-orange-50/70 shadow-xs">
          <div className="flex items-center justify-between gap-4 mb-2">
            <div className="flex items-center gap-2">
              {activeJob.status === 'PROCESSING' ? (
                <RefreshCw size={15} className="animate-spin text-[#FF7700]" />
              ) : activeJob.status === 'COMPLETED' ? (
                <CheckCircle size={15} className="text-[#27AE60]" />
              ) : (
                <AlertCircle size={15} className="text-[#E74C3C]" />
              )}
              <span className="text-xs font-bold text-gray-900">
                {activeJob.status === 'PROCESSING' ? 'Autonomous Discovery In Progress' : `Status: ${activeJob.status}`}
              </span>
              <span className="text-xs text-gray-500">· {activeJob.query}</span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-gray-800">{activeJob.progress}%</span>
              {activeJob.status === 'PROCESSING' && isAdmin && (
                <button
                  type="button"
                  onClick={abortDiscovery}
                  className="px-2.5 py-1 text-xs font-bold bg-[#E74C3C] text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Square size={11} /> Stop Run
                </button>
              )}
            </div>
          </div>

          <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden mb-2">
            <div
              className="bg-[#FF7700] h-1.5 transition-all duration-300 rounded-full"
              style={{ width: `${Math.max(5, activeJob.progress)}%` }}
            />
          </div>

          <div className="text-[11px] text-gray-600 truncate mb-1">
            {activeJob.statusMessage || 'Preparing local discovery environment...'}
          </div>

          <div className="flex items-center gap-3 pt-2 border-t border-gray-100 text-[11px]">
            <span className="font-bold text-[#27AE60]">Qualified: {activeJob.commercialCount || 0} / {activeJob.targetLimit || 10}</span>
            <span className="text-gray-300">·</span>
            <span className="text-gray-600">Total Scanned: {activeJob.totalDiscovered || 0}</span>
            <span className="text-gray-300">·</span>
            <span className="text-gray-500">Filtered Out: {activeJob.discardedCount || 0}</span>
          </div>
        </div>
      )}

      {/* 3. ROW 1: UNIFIED FILTER BAR (ONE DROPDOWN PER FILTER GROUP - ADMIN ONLY) */}
      {effectiveIsAdmin && (
      <div className="clt-filterbar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        {/* Left: Filter Group Dropdowns */}
        <div className="clt-filters" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {/* 1. Commercial Sector Dropdown */}
          <div className="clt-cp" ref={sectorRef} style={{ position: 'relative' }}>
            <div
              className={`segment-chip clt-cp-btn ${selectedSegment !== 'ALL' ? 'selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => { setSectorOpen(!sectorOpen); closeOtherPopovers('sector'); }}
            >
              {selectedSegment === 'COMM-WKSP' && <Building2 size={14} style={{ color: '#FFFFFF' }} />}
              {selectedSegment === 'COMM-EDUC' && <GraduationCap size={14} style={{ color: '#FFFFFF' }} />}
              {selectedSegment === 'COMM-HOSP' && <Stethoscope size={14} style={{ color: '#FFFFFF' }} />}
              {selectedSegment === 'COMM-IND' && <Factory size={14} style={{ color: '#FFFFFF' }} />}
              {selectedSegment === 'COMM-HOST' && <Bed size={14} style={{ color: '#FFFFFF' }} />}
              {selectedSegment === 'HOSP-FURN' && <Hotel size={14} style={{ color: '#FFFFFF' }} />}
              {selectedSegment === 'ALL' && <Building2 size={14} style={{ color: '#8B8778' }} />}
              <span style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedSegment === 'ALL' ? 'All Commercial Sectors' : (SEGMENT_DEFINITIONS[selectedSegment]?.name || selectedSegment)}
              </span>
              <span className="count">
                {selectedSegment === 'ALL' ? kpiStats.totalLeads : leads.filter(l => l.segment === selectedSegment).length}
              </span>
              <ChevronDown size={14} style={{ color: selectedSegment !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
            </div>

            {sectorOpen && (
              <div
                className="clt-cp-pop"
                style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 300, maxHeight: 320, overflowY: 'auto', zIndex: 100 }}
              >
                <div className="clt-cp-list">
                  <button
                    type="button"
                    className={`clt-cp-opt ${selectedSegment === 'ALL' ? 'on' : ''}`}
                    onClick={() => { setSelectedSegment('ALL'); setSelectedCategory('ALL'); setSectorOpen(false); }}
                  >
                    <Building2 size={14} />
                    <span>All Accounts</span>
                    <span className="count">{kpiStats.totalLeads}</span>
                    {selectedSegment === 'ALL' && <Check size={14} />}
                  </button>
                  {Object.entries(SEGMENT_DEFINITIONS).map(([segKey, seg]) => {
                    const count = leads.filter(l => l.segment === segKey).length;
                    return (
                      <button
                        key={segKey}
                        type="button"
                        className={`clt-cp-opt ${selectedSegment === segKey ? 'on' : ''}`}
                        onClick={() => { setSelectedSegment(segKey); setSelectedCategory('ALL'); setSectorOpen(false); }}
                      >
                        {segKey === 'COMM-WKSP' && <Building2 size={14} />}
                        {segKey === 'COMM-EDUC' && <GraduationCap size={14} />}
                        {segKey === 'COMM-HOSP' && <Stethoscope size={14} />}
                        {segKey === 'COMM-IND' && <Factory size={14} />}
                        {segKey === 'COMM-HOST' && <Bed size={14} />}
                        {segKey === 'HOSP-FURN' && <Hotel size={14} />}
                        <span>{seg.name}</span>
                        <span className="count">{count}</span>
                        {selectedSegment === segKey && <Check size={14} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Lead Status Dropdown */}
          <div className="clt-cp" ref={statusRef} style={{ position: 'relative' }}>
            <div
              className={`segment-chip clt-cp-btn ${selectedStatusTab !== 'ALL' ? 'selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => { setStatusOpen(!statusOpen); closeOtherPopovers('status'); }}
            >
              <Clock size={14} style={{ color: selectedStatusTab !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
              <span>
                {selectedStatusTab === 'ALL'
                  ? 'All Lead Statuses'
                  : LEAD_STATUS_TABS.find(t => t.key === selectedStatusTab)?.label || selectedStatusTab}
              </span>
              <span className="count">
                {statusTallies[selectedStatusTab] || 0}
              </span>
              <ChevronDown size={14} style={{ color: selectedStatusTab !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
            </div>

            {statusOpen && (
              <div
                className="clt-cp-pop"
                style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 230, maxHeight: 320, overflowY: 'auto', zIndex: 100 }}
              >
                <div className="clt-cp-list">
                  {LEAD_STATUS_TABS.map(tab => {
                    const count = statusTallies[tab.key] || 0;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        className={`clt-cp-opt ${selectedStatusTab === tab.key ? 'on' : ''}`}
                        onClick={() => { setSelectedStatusTab(tab.key); setStatusOpen(false); }}
                      >
                        <span>{tab.label}</span>
                        <span className="count">{count}</span>
                        {selectedStatusTab === tab.key && <Check size={14} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 3. Quality Tier Dropdown */}
          <div className="clt-cp" ref={tierRef} style={{ position: 'relative' }}>
            <div
              className={`segment-chip clt-cp-btn ${selectedTier !== 'ALL' ? 'selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => { setTierOpen(!tierOpen); closeOtherPopovers('tier'); }}
            >
              <Filter size={14} style={{ color: selectedTier !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
              <span>{selectedTier === 'ALL' ? 'All Quality Tiers' : `Tier ${selectedTier}`}</span>
              <ChevronDown size={14} style={{ color: selectedTier !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
            </div>

            {tierOpen && (
              <div
                className="clt-cp-pop"
                style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 220, maxHeight: 280, overflowY: 'auto', zIndex: 100 }}
              >
                <div className="clt-cp-list">
                  {[
                    { key: 'ALL', label: 'All Quality Tiers', count: leads.length },
                    { key: 'A+', label: 'Tier A+ (Strategic)', count: leads.filter(l => l.leadTier === 'A+').length },
                    { key: 'A', label: 'Tier A (High-Fit)', count: leads.filter(l => l.leadTier === 'A').length },
                    { key: 'B', label: 'Tier B (Standard)', count: leads.filter(l => l.leadTier === 'B').length },
                    { key: 'C', label: 'Tier C (Entry / Micro)', count: leads.filter(l => l.leadTier === 'C').length },
                  ].map(t => (
                    <button
                      key={t.key}
                      type="button"
                      className={`clt-cp-opt ${selectedTier === t.key ? 'on' : ''}`}
                      onClick={() => { setSelectedTier(t.key); setTierOpen(false); }}
                    >
                      <span>{t.label}</span>
                      <span className="count">{t.count}</span>
                      {selectedTier === t.key && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. Zone Popover */}
          <div className="clt-cp" ref={zoneRef} style={{ position: 'relative' }}>
            <div
              className={`segment-chip clt-cp-btn ${selectedZone !== 'ALL' ? 'selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => { setZoneOpen(!zoneOpen); closeOtherPopovers('zone'); }}
            >
              <MapPin size={14} style={{ color: selectedZone !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
              <span>{selectedZone === 'ALL' ? 'All Zones' : selectedZone}</span>
              <ChevronDown size={14} style={{ color: selectedZone !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
            </div>

            {zoneOpen && (
              <div
                className="clt-cp-pop"
                style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 220, maxHeight: 280, overflowY: 'auto', zIndex: 100 }}
              >
                <div className="clt-cp-list">
                  <button
                    type="button"
                    className={`clt-cp-opt ${selectedZone === 'ALL' ? 'on' : ''}`}
                    onClick={() => { setSelectedZone('ALL'); setZoneOpen(false); }}
                  >
                    <span>All Ahmedabad Zones</span>
                    {selectedZone === 'ALL' && <Check size={14} />}
                  </button>
                  {ZONES.map(z => (
                    <button
                      key={z}
                      type="button"
                      className={`clt-cp-opt ${selectedZone === z ? 'on' : ''}`}
                      onClick={() => { setSelectedZone(z); setZoneOpen(false); }}
                    >
                      <span>{z}</span>
                      {selectedZone === z && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 5. Salesperson Assignment Popover */}
          <div className="clt-cp" ref={spRef} style={{ position: 'relative' }}>
            <div
              className={`segment-chip clt-cp-btn ${selectedSalesperson ? 'selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => { setSpOpen(!spOpen); closeOtherPopovers('sp'); }}
            >
              <Briefcase size={14} style={{ color: selectedSalesperson ? '#FFFFFF' : '#8B8778' }} />
              <span>
                {selectedSalesperson
                  ? salespersons.find(s => s.id === selectedSalesperson)?.name || 'Assigned Rep'
                  : 'All Sales Team'}
              </span>
              <ChevronDown size={14} style={{ color: selectedSalesperson ? '#FFFFFF' : '#8B8778' }} />
            </div>

            {spOpen && (
              <div
                className="clt-cp-pop"
                style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 220, maxHeight: 280, overflowY: 'auto', zIndex: 100 }}
              >
                <div className="clt-cp-list">
                  <button
                    type="button"
                    className={`clt-cp-opt ${!selectedSalesperson ? 'on' : ''}`}
                    onClick={() => { setSelectedSalesperson(''); setSpOpen(false); }}
                  >
                    <span>All Sales Team</span>
                    {!selectedSalesperson && <Check size={14} />}
                  </button>
                  {salespersons.map(sp => (
                    <button
                      key={sp.id}
                      type="button"
                      className={`clt-cp-opt ${selectedSalesperson === sp.id ? 'on' : ''}`}
                      onClick={() => { setSelectedSalesperson(sp.id); setSpOpen(false); }}
                    >
                      <span>{sp.name}</span>
                      {selectedSalesperson === sp.id && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Clear Filters Button */}
          {filterDirty && (
            <button
              type="button"
              className="clt-clear"
              onClick={handleClearFilters}
              style={{ background: 'none', border: 'none', color: '#8B8778', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: '6px 10px' }}
            >
              Clear
            </button>
          )}
        </div>
      </div>
      )}

      {/* 4. ROW 2: INSTANT SEARCH, PRIORITY TOGGLES & PRIMARY ACTIONS */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        {/* Left: Instant Search Bar & Priority Toggles */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', width: 280 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: 12, color: '#A39B8B' }} />
            <input
              type="text"
              className="field-input"
              placeholder="Search company, phone, projects..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                paddingLeft: 34,
                height: 38,
                borderRadius: 8,
                fontSize: 13,
                background: '#FFFFFF',
                border: '1px solid #DCD5C4',
                width: '100%',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                style={{ position: 'absolute', right: 10, top: 11, background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer' }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Admin Priority Queue Toggle */}
          {effectiveIsAdmin && (
            <button
              type="button"
              onClick={() => setAdminPriorityOnly(prev => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 38,
                padding: '0 14px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                background: adminPriorityOnly ? '#000000' : '#FFFFFF',
                color: adminPriorityOnly ? '#FFFFFF' : '#333333',
                border: adminPriorityOnly ? '1.5px solid #000000' : '1px solid #DCD5C4',
                transition: 'all 0.15s ease',
              }}
            >
              <Star size={13} className={adminPriorityOnly ? 'fill-amber-400 text-amber-400' : 'text-amber-500'} />
              <span>{adminPriorityOnly ? 'Priority Queue: ON' : 'Priority Queue'}</span>
            </button>
          )}

          {/* Calling Queue Status Filter (Non-Admin View) */}
          {!effectiveIsAdmin && (
            <div className="clt-cp" ref={dialerQueueRef} style={{ position: 'relative' }}>
              <div
                className={`segment-chip clt-cp-btn ${dialerFilterQueue !== 'ALL' ? 'selected' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => { setDialerQueueOpen(!dialerQueueOpen); closeOtherPopovers('dialerQueue'); }}
              >
                <Clock size={14} style={{ color: dialerFilterQueue !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
                <span>
                  {dialerFilterQueue === 'ALL'
                    ? `All (${leads.length})`
                    : dialerFilterQueue === 'TO_CALL'
                    ? `To Call (${leads.filter(l => !l.convertedEnquiry).length})`
                    : `Converted (${leads.filter(l => !!l.convertedEnquiry).length})`}
                </span>
                <ChevronDown size={14} style={{ color: dialerFilterQueue !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
              </div>

              {dialerQueueOpen && (
                <div
                  className="clt-cp-pop"
                  style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 220, maxHeight: 280, overflowY: 'auto', zIndex: 100 }}
                >
                  <div className="clt-cp-list">
                    {[
                      { key: 'ALL', label: `All (${leads.length})` },
                      { key: 'TO_CALL', label: `To Call (${leads.filter(l => !l.convertedEnquiry).length})` },
                      { key: 'WON', label: `Converted (${leads.filter(l => !!l.convertedEnquiry).length})` },
                    ].map(tab => (
                      <button
                        key={tab.key}
                        type="button"
                        className={`clt-cp-opt ${dialerFilterQueue === tab.key ? 'on' : ''}`}
                        onClick={() => { setDialerFilterQueue(tab.key as any); setDialerQueueOpen(false); }}
                      >
                        <span>{tab.label}</span>
                        {dialerFilterQueue === tab.key && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quality Tier Filter (Non-Admin View) */}
          {!effectiveIsAdmin && (
            <div className="clt-cp" ref={tierRef} style={{ position: 'relative' }}>
              <div
                className={`segment-chip clt-cp-btn ${selectedTier !== 'ALL' ? 'selected' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => { setTierOpen(!tierOpen); closeOtherPopovers('tier'); }}
              >
                <Filter size={14} style={{ color: selectedTier !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
                <span>{selectedTier === 'ALL' ? 'All Quality Tiers' : `Tier ${selectedTier}`}</span>
                <ChevronDown size={14} style={{ color: selectedTier !== 'ALL' ? '#FFFFFF' : '#8B8778' }} />
              </div>

              {tierOpen && (
                <div
                  className="clt-cp-pop"
                  style={{ position: 'absolute', top: 'calc(100% + 8px)', left: 0, width: 200, maxHeight: 260, overflowY: 'auto', zIndex: 100 }}
                >
                  <div className="clt-cp-list">
                    {['ALL', 'A+', 'A', 'B', 'C'].map(tier => (
                      <button
                        key={tier}
                        type="button"
                        className={`clt-cp-opt ${selectedTier === tier ? 'on' : ''}`}
                        onClick={() => { setSelectedTier(tier); setTierOpen(false); }}
                      >
                        <span>{tier === 'ALL' ? 'All Quality Tiers' : `Tier ${tier}`}</span>
                        {selectedTier === tier && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Corporate & IT Priority Pill */}
          {effectiveIsAdmin && (
            <button
              type="button"
              onClick={() => setCorpItOnly(prev => !prev)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 38,
                padding: '0 14px',
                borderRadius: 8,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                background: corpItOnly ? '#000000' : '#FFFFFF',
                color: corpItOnly ? '#FFFFFF' : '#333333',
                border: corpItOnly ? '1.5px solid #000000' : '1px solid #DCD5C4',
                transition: 'all 0.15s ease',
              }}
            >
              <span>{corpItOnly ? 'Corp & IT: ON' : 'Corp & IT Priority'}</span>
            </button>
          )}
        </div>

        {/* Right: Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {/* Export CSV */}
          {leads.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 38,
                padding: '0 14px',
                borderRadius: 8,
                background: '#FFFFFF',
                border: '1px solid #DCD5C4',
                color: '#333333',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Download size={13} />
              <span>CSV ({leads.length})</span>
            </button>
          )}

          {/* Field CRM App Download Pill */}
          <a
            href="/download-app"
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              height: 38,
              padding: '0 14px',
              borderRadius: 8,
              background: '#000000',
              border: '1px solid #000000',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 600,
              textDecoration: 'none',
            }}
            title="Download standalone D'furn Field CRM Android App (.apk)"
          >
            <Smartphone size={13} color="#FF7700" />
            <span>Field App (.apk)</span>
          </a>

          {/* AI Qualifier Button */}
          {effectiveIsAdmin && (
            <button
              type="button"
              onClick={() => setIsAiModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 38,
                padding: '0 14px',
                borderRadius: 8,
                background: '#F3E8FF',
                border: '1px solid #E9D5FF',
                color: '#6B21A8',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={13} />
              <span>AI Qualifier</span>
              {kpiStats.pendingAiAuditCount > 0 && (
                <span style={{ background: '#E9D5FF', color: '#6B21A8', padding: '1px 6px', borderRadius: 8, fontSize: 10.5 }}>
                  {kpiStats.pendingAiAuditCount}
                </span>
              )}
            </button>
          )}

          {/* Lead Analyst Performance & Activity Logs (Admin Only) */}
          {effectiveIsAdmin && (
            <button
              type="button"
              onClick={handleOpenAnalystModal}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 38,
                padding: '0 14px',
                borderRadius: 8,
                background: '#FFFFFF',
                border: '1px solid #DCD5C4',
                color: '#333333',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
              title="View telecaller analyst calling volume, talk time, and live call logs"
            >
              <Headphones size={13} style={{ color: '#FF7700' }} />
              <span>Analyst Activity</span>
            </button>
          )}

          {/* Primary CTA: Generate Leads (Brand Orange) */}
          {effectiveIsAdmin && (
            <button
              type="button"
              className="le-btn-primary"
              onClick={() => setIsGeneratorOpen(true)}
              disabled={!!activeJob && activeJob.status === 'PROCESSING'}
            >
              <Sparkles size={14} />
              <span>+ Generate Leads</span>
            </button>
          )}
        </div>
      </div>



      {/* 6. STANDARDIZED FLOATING ISLAND TABLE */}
      <div className="le-table-wrap">
        {isLoading ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: '#8B8778', fontSize: 13 }}>
            <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 8px', color: '#FF7700' }} />
            Loading commercial lead pipeline...
          </div>
        ) : leads.length === 0 ? (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: '#8B8778', fontSize: 13 }}>
            <Briefcase size={28} style={{ margin: '0 auto 8px', color: '#DCD5C4' }} />
            No commercial leads match this filter.
            {isAdmin && (
              <div style={{ marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => setIsGeneratorOpen(true)}
                  style={{ background: 'none', border: 'none', color: '#FF7700', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}
                >
                  + Launch a new discovery sweep
                </button>
              </div>
            )}
          </div>
        ) : (
          <table className="le-table">
            {effectiveIsAdmin ? (
              <colgroup>
                <col style={{ width: '4%' }} />
                <col style={{ width: '25%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '10%' }} />
              </colgroup>
            ) : (
              <colgroup>
                <col style={{ width: '4%' }} />
                <col style={{ width: '28%' }} />
                <col style={{ width: '36%' }} />
                <col style={{ width: '20%' }} />
                <col style={{ width: '12%' }} />
              </colgroup>
            )}
            <thead>
              {effectiveIsAdmin ? (
                <tr>
                  <th style={{ paddingLeft: 12 }}>
                    <input
                      type="checkbox"
                      checked={selectedLeadIds.size === leads.length && leads.length > 0}
                      onChange={handleSelectAll}
                      style={{ cursor: 'pointer' }}
                      title="Select All"
                    />
                  </th>
                  <th>Company &amp; Account</th>
                  <th>Facility &amp; Scale</th>
                  <th>Scope</th>
                  <th>Contact &amp; Outreach</th>
                  <th>Tier &amp; Score</th>
                  <th style={{ textAlign: 'right', paddingRight: 14 }}>Actions</th>
                </tr>
              ) : (
                <tr>
                  <th style={{ paddingLeft: 12 }}>#</th>
                  <th>Company &amp; Prospect</th>
                  <th>Contact Hub &amp; Priority Actions</th>
                  <th>Facility &amp; Need</th>
                  <th style={{ textAlign: 'right', paddingRight: 14 }}>Enquiry</th>
                </tr>
              )}
            </thead>
            <tbody>
              {displayedLeads.map((lead, idx) => {
                const isExpanded = expandedId === lead.id;
                const isClosing = isExpanded && animPhase === 'closing';
                const isRowOpen = isExpanded && !isClosing;
                const isSelected = selectedLeadIds.has(lead.id);

                const tierClass =
                  lead.leadTier === 'A+' || lead.leadTier === 'A'
                    ? 'cd-st-done'
                    : lead.leadTier === 'B'
                    ? 'cd-st-active'
                    : 'cd-st-neutral';

                return (
                  <React.Fragment key={lead.id}>
                    {/* Primary Row with State-Based Color Tint */}
                    <tr
                      className={`le-row ${getLeadStatusClass(lead.status)} ${isRowOpen ? 'open' : ''} ${isSelected ? 'selected' : ''}`}
                      onClick={() => { if (effectiveIsAdmin) { toggleRow(lead.id); } else { setCallerCardLead(lead); } }}
                    >
                      {effectiveIsAdmin ? (
                    <>
{/* 1. Checkbox & Index */}
                      <td style={{ paddingLeft: 12 }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={e => handleToggleSelectRow(lead.id, e as any)}
                            style={{ cursor: 'pointer' }}
                          />
                          <span style={{ fontSize: 11, color: '#8B8778', fontVariantNumeric: 'tabular-nums' }}>
                            {idx + 1}
                          </span>
                        </div>
                      </td>

                      {/* 2. Company & Account (No Repeated Company Text) */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                          {/* 1-Click Priority Star */}
                          <button
                            type="button"
                            onClick={e => handleTogglePriorityStar(lead.id, lead.isStarredByBoss, e)}
                            disabled={togglingStarId === lead.id}
                            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', marginTop: 2, flexShrink: 0 }}
                            title={lead.isStarredByBoss ? 'Priority Account (Click to unstar)' : 'Star as Priority Account'}
                          >
                            <Star
                              size={15}
                              className={
                                lead.isStarredByBoss
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-gray-300 hover:text-amber-400'
                              }
                            />
                          </button>

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="le-company-name" style={{ fontWeight: 700, color: '#000000', fontSize: 13, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={lead.companyName}>
                              {lead.companyName}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3, flexWrap: 'nowrap', overflow: 'hidden' }}>
                              <span style={{ fontSize: 10.5, fontFamily: 'monospace', color: '#8B8778', flexShrink: 0 }}>
                                {lead.leadCode}
                              </span>
                              {lead.segment && SEGMENT_DEFINITIONS[lead.segment] && (
                                <span style={{ fontSize: 9.5, fontWeight: 700, background: '#F4F1EC', color: '#555555', padding: '1px 5px', borderRadius: 4, flexShrink: 0 }}>
                                  {SEGMENT_DEFINITIONS[lead.segment].shortLabel}
                                </span>
                              )}
                              {lead.aiStatus === 'OPTIMIZED' ? (
                                <span style={{ fontSize: 9.5, fontWeight: 700, background: '#E8F7EE', color: '#1E7E44', padding: '1px 5px', borderRadius: 4, display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                                  <Sparkles size={8} /> AI Verified
                                </span>
                              ) : (
                                <span style={{ fontSize: 9.5, fontWeight: 700, background: '#FEF3C7', color: '#92400E', padding: '1px 5px', borderRadius: 4, display: 'inline-flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                                  <Clock size={8} /> Pending AI
                                </span>
                              )}
                            </div>
                            {(lead.city || lead.assignedTo) && (
                              <div style={{ fontSize: 10.5, color: '#8B8778', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                {lead.city && <span>{lead.city}</span>}
                                {lead.assignedTo && (
                                  <span style={{ fontSize: 9.5, fontWeight: 600, background: '#FAF8F5', border: '1px solid #E5DFD3', color: '#333333', padding: '0.5px 5px', borderRadius: 4 }}>
                                    Assigned: {lead.assignedTo.name}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 3. Facility & Scale */}
                      <td>
                        {lead.scaleSummary ? (
                          <div style={{ lineHeight: 1.35 }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5, fontSize: 12, color: '#222222', fontWeight: 600 }}>
                              <Building2 size={13} style={{ color: '#FF7700', flexShrink: 0, marginTop: 2 }} />
                              <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={lead.scaleSummary}>
                                {lead.scaleSummary}
                              </span>
                            </div>
                            {lead.employeeCount && (
                              <div style={{ fontSize: 11, color: '#666666', marginTop: 3, display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 18 }}>
                                <Users size={11} style={{ color: '#8B8778' }} />
                                <span>{lead.employeeCount}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: '#A39B8B', fontStyle: 'italic' }}>
                            No scale data available
                          </span>
                        )}
                      </td>

                      {/* 4. Notable Scope & Projects (Decluttered - No Giant Paragraphs) */}
                      <td>
                        {lead.notableProjects && lead.notableProjects.length > 0 ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                background: '#F0F9FF',
                                color: '#0369A1',
                                border: '1px solid #BAE6FD',
                                padding: '2px 8px',
                                borderRadius: 6,
                                maxWidth: 170,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                                display: 'inline-block',
                              }}
                              title={lead.notableProjects[0]}
                            >
                              {lead.notableProjects[0]}
                            </span>
                            {lead.notableProjects.length > 1 && (
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  color: '#8B8778',
                                  background: '#FAF8F5',
                                  border: '1px solid #E5DFD3',
                                  padding: '1px 5px',
                                  borderRadius: 4,
                                }}
                                title={`${lead.notableProjects.length - 1} more project(s)`}
                              >
                                +{lead.notableProjects.length - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: '#A39B8B', fontStyle: 'italic' }}>
                            No project verified
                          </span>
                        )}
                      </td>

                      {/* 5. Contact Hub & Outreach (Strictly Non-Bold, Zero Phone Wrapping) */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          {/* Line 1: Phone + Call + WhatsApp + Multi-Line Dropdown */}
                          {lead.phone ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                              <span style={{ fontFamily: 'monospace', fontSize: 11.5, fontWeight: 700, color: '#000000', whiteSpace: 'nowrap' }}>
                                {formatPhoneForDisplay(lead.phone)}
                              </span>
                              {!lead.doNotCall && (
                                <button
                                  type="button"
                                  className="le-table-btn-call"
                                  onClick={e => {
                                    e.stopPropagation();
                                    dispatchMobileCall(lead, lead.phone);
                                  }}
                                  disabled={dispatchingLeadId === lead.id}
                                  title="Wake Android mobile to dial via SIM"
                                >
                                  <PhoneCall size={13} />
                                </button>
                              )}
                              {!lead.doNotCall && (
                                <button
                                  type="button"
                                  className="le-table-btn-wa"
                                  onClick={e => {
                                    e.stopPropagation();
                                    openWhatsAppPitch(lead);
                                  }}
                                  title="Send commercial catalog pitch on WhatsApp"
                                >
                                  <MessageCircle size={13} />
                                </button>
                              )}
                              {/* Extra Discovered Department Lines Pill */}
                              {lead.socialLinks?.allLabeledPhones &&
                                lead.socialLinks.allLabeledPhones.filter(p => p.number && p.number !== lead.phone).length > 0 && (
                                <div style={{ position: 'relative', display: 'inline-block' }}>
                                  <button
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      setOpenPhoneMenuId(openPhoneMenuId === lead.id ? null : lead.id);
                                    }}
                                    style={{
                                      background: openPhoneMenuId === lead.id ? '#000000' : '#FAF8F5',
                                      color: openPhoneMenuId === lead.id ? '#FFFFFF' : '#333333',
                                      border: '1px solid #DCD5C4',
                                      fontSize: 9.5,
                                      fontWeight: 700,
                                      borderRadius: 4,
                                      padding: '2px 5px',
                                      cursor: 'pointer',
                                      whiteSpace: 'nowrap',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 2,
                                    }}
                                    title={`View all ${lead.socialLinks.allLabeledPhones.length} verified department lines`}
                                  >
                                    <span>+{lead.socialLinks.allLabeledPhones.filter(p => p.number && p.number !== lead.phone).length}</span>
                                    <ChevronDown size={8} />
                                  </button>
                                  {openPhoneMenuId === lead.id && (
                                    <div
                                      onClick={e => e.stopPropagation()}
                                      style={{
                                        position: 'absolute',
                                        top: 'calc(100% + 4px)',
                                        left: 0,
                                        zIndex: 100,
                                        background: '#FFFFFF',
                                        border: '1px solid #E5DFD3',
                                        borderRadius: 8,
                                        boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
                                        padding: '8px 10px',
                                        minWidth: 270,
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, paddingBottom: 4, borderBottom: '1px solid #F0ECE4' }}>
                                        <div style={{ fontSize: 10, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase' }}>
                                          All Verified Phone Lines ({lead.socialLinks.allLabeledPhones.length})
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => setOpenPhoneMenuId(null)}
                                          style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer', padding: 0 }}
                                        >
                                          <X size={11} />
                                        </button>
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                        {lead.socialLinks.allLabeledPhones.map((p, pIdx) => {
                                          const isMain = p.number === lead.phone;
                                          return (
                                            <div
                                              key={pIdx}
                                              style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 6,
                                                padding: '4px 6px',
                                                borderRadius: 5,
                                                background: isMain ? '#FAF8F5' : '#FFFFFF',
                                                border: isMain ? '1px solid #E5DFD3' : '1px dashed #F0ECE4',
                                              }}
                                            >
                                              <div style={{ minWidth: 0, flex: 1 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                                  <span style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 11, color: '#111111' }}>
                                                    {formatPhoneForDisplay(p.number)}
                                                  </span>
                                                  {isMain && (
                                                    <span style={{ fontSize: 8.5, fontWeight: 700, background: '#E8F7EE', color: '#1E7E44', padding: '0.5px 3px', borderRadius: 3 }}>
                                                      Primary
                                                    </span>
                                                  )}
                                                </div>
                                                <div style={{ fontSize: 9.5, color: '#8B8778', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                  {p.label || 'Direct Line'}
                                                </div>
                                              </div>
                                              <div className="le-table-phone-actions">
                                                {!lead.doNotCall && (
                                                  <button
                                                    type="button"
                                                    className="le-table-btn-call"
                                                    onClick={() => {
                                                      setOpenPhoneMenuId(null);
                                                      dispatchMobileCall(lead, p.number);
                                                    }}
                                                    title="Dial line via Mobile Phone"
                                                  >
                                                    <PhoneCall size={12} />
                                                  </button>
                                                )}
                                                {!lead.doNotCall && (
                                                  <button
                                                    type="button"
                                                    className="le-table-btn-wa"
                                                    onClick={() => {
                                                      setOpenPhoneMenuId(null);
                                                      openWhatsAppPitch(lead, p.number);
                                                    }}
                                                    title="Pitch line on WhatsApp"
                                                  >
                                                    <MessageCircle size={12} />
                                                  </button>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ fontSize: 11, color: '#A39B8B' }}>No contact phone</span>
                          )}

                          {/* Line 2: Decision Maker (Regular Font Weight, Strictly Non-Bold) */}
                          {(lead.primaryDecisionMaker?.name || lead.contactPerson) ? (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                maxWidth: '100%',
                              }}
                            >
                              <UserCheck size={11} style={{ color: '#16A34A', flexShrink: 0 }} />
                              <span style={{ fontWeight: 500, fontSize: 11, color: '#333333', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {lead.primaryDecisionMaker?.name || lead.contactPerson}
                              </span>
                              {lead.primaryDecisionMaker?.title && (
                                <span style={{ fontSize: 10, color: '#8B8778', flexShrink: 0 }}>
                                  · {lead.primaryDecisionMaker.title.replace(/\s*\(MCA21 Registered\)/i, '')}
                                </span>
                              )}
                            </div>
                          ) : lead.email ? (
                            <div style={{ fontSize: 10.5, color: '#666666', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                              {lead.email}
                            </div>
                          ) : null}
                        </div>
                      </td>

                      {/* 6. Tier & Score */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}>
                            <span className={`cd-st ${tierClass}`}>
                              <i /> Tier {lead.leadTier}
                            </span>
                            <span style={{ fontSize: 10.5, fontWeight: 700, fontFamily: 'monospace', color: '#555555' }}>
                              {lead.qualityScore} pts
                            </span>
                          </div>

                          {/* Admin Directive Note */}
                          {lead.bossNotes ? (
                            <button
                              type="button"
                              onClick={e => handleOpenNoteModal(lead, e)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                padding: '1px 6px',
                                borderRadius: 4,
                                background: '#FEF3C7',
                                border: '1px solid #FCD34D',
                                color: '#78350F',
                                fontSize: 9.5,
                                fontWeight: 600,
                                cursor: 'pointer',
                                maxWidth: '100%',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                              title={lead.bossNotes}
                            >
                              <MessageSquare size={8} style={{ color: '#D97706', flexShrink: 0 }} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{lead.bossNotes}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={e => handleOpenNoteModal(lead, e)}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: '#8B8778',
                                fontSize: 10,
                                cursor: 'pointer',
                                padding: 0,
                                textAlign: 'left',
                                textDecoration: 'underline',
                                width: 'fit-content',
                              }}
                            >
                              + Note
                            </button>
                          )}
                        </div>
                      </td>

                      {/* 7. Action & Chevron (Dedicated Width, No Collisions) */}
                      <td style={{ textAlign: 'right', paddingRight: 14 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, whiteSpace: 'nowrap' }}>
                          {lead.convertedEnquiry ? (
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                background: '#F1F5F9',
                                color: '#1E293B',
                                border: '1px solid #CBD5E1',
                                padding: '2.5px 6px',
                                borderRadius: 5,
                                whiteSpace: 'nowrap',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                              title={`Converted to Enquiry #${lead.convertedEnquiry.enquiryNumber}`}
                            >
                              <CheckCircle size={10} style={{ color: '#0284C7' }} />
                              #{lead.convertedEnquiry.enquiryNumber.replace(/^DF_ENQ_0*/i, '') || lead.convertedEnquiry.enquiryNumber}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                convertToEnquiry(lead.id);
                              }}
                              disabled={convertingId === lead.id}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                padding: '3px 8px',
                                borderRadius: 5,
                                background: '#FF7700',
                                color: '#FFFFFF',
                                border: 'none',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'pointer',
                                whiteSpace: 'nowrap',
                              }}
                              title="Convert lead to Enquiry"
                            >
                              <Plus size={11} />
                              <span>{convertingId === lead.id ? '...' : 'Enquiry'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    
                    </>
                  ) : (
                    <>
{/* NON-ADMIN STREAMLINED CALLING STATION ROW */}
                      {/* 1. Checkbox & Index */}
                      <td style={{ paddingLeft: 12 }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span style={{ fontSize: 11, color: '#8B8778', fontVariantNumeric: 'tabular-nums' }}>
                            {idx + 1}
                          </span>
                        </div>
                      </td>

                      {/* 2. Company & Prospect (Strictly Non-Bold Decision Maker) */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                          <div style={{ fontWeight: 700, color: '#000000', fontSize: 13, lineHeight: 1.25, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={lead.companyName}>
                            {lead.companyName}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'nowrap', overflow: 'hidden' }}>
                            <span style={{ fontSize: 10.5, fontFamily: 'monospace', color: '#8B8778', flexShrink: 0 }}>
                              {lead.leadCode}
                            </span>
                            {lead.city && (
                              <span style={{ fontSize: 10.5, color: '#666666', flexShrink: 0 }}>
                                - {lead.city}
                              </span>
                            )}
                            <span className={`cd-st ${tierClass}`} style={{ flexShrink: 0 }}>
                              Tier {lead.leadTier}
                            </span>
                            {lead.assignedTo && (
                              <span style={{ fontSize: 9.5, fontWeight: 600, background: '#FAF8F5', border: '1px solid #E5DFD3', color: '#333333', padding: '0.5px 5px', borderRadius: 4, flexShrink: 0 }}>
                                Assigned: {lead.assignedTo.name}
                              </span>
                            )}
                          </div>
                          {(lead.primaryDecisionMaker?.name || lead.contactPerson) && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              <UserCheck size={11} style={{ color: '#16A34A', flexShrink: 0 }} />
                              <span style={{ fontWeight: 500, fontSize: 11, color: '#333333', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {lead.primaryDecisionMaker?.name || lead.contactPerson}
                              </span>
                              {lead.primaryDecisionMaker?.title && (
                                <span style={{ fontSize: 10, color: '#8B8778', flexShrink: 0 }}>
                                  - {lead.primaryDecisionMaker.title.replace(/\s*\(MCA21 Registered\)/i, '')}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 3. Contact Hub & Priority Actions (Mobile Phone Caller Stack) */}
                      <td>
                        <div className="le-table-phone-stack">
                          {getAllNumbersForLead(lead).slice(0, 2).map((p, pIdx) => (
                            <div key={pIdx} className="le-table-phone-row">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, overflow: 'hidden' }}>
                                <span style={{ fontFamily: 'monospace', fontSize: 11.5, fontWeight: 700, color: '#111111', whiteSpace: 'nowrap' }}>
                                  {formatPhoneForDisplay(p.number)}
                                </span>
                                {p.label && (
                                  <span style={{ fontSize: 9, fontWeight: 700, color: '#666666', background: '#F4F1EC', padding: '1px 5px', borderRadius: 4, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                                    {p.label}
                                  </span>
                                )}
                              </div>
                              <div className="le-table-phone-actions">
                                {!lead.doNotCall && (
                                  <button
                                    type="button"
                                    className="le-table-btn-call"
                                    onClick={e => {
                                      e.stopPropagation();
                                      dispatchMobileCall(lead, p.number);
                                    }}
                                    title={`Call ${p.number} via Mobile Phone Dialer`}
                                  >
                                    <PhoneCall size={13} />
                                  </button>
                                )}
                                {!lead.doNotCall && (
                                  <button
                                    type="button"
                                    className="le-table-btn-wa"
                                    onClick={e => {
                                      e.stopPropagation();
                                      openWhatsAppPitch(lead, p.number);
                                    }}
                                    title={`Send WhatsApp pitch to ${p.number}`}
                                  >
                                    <MessageCircle size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                          {getAllNumbersForLead(lead).length > 2 && (
                            <div style={{ fontSize: 9.5, color: '#8B8778', fontWeight: 600 }}>
                              +{getAllNumbersForLead(lead).length - 2} more verified lines in Card
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 4. Facility & Need */}
                      <td>
                        {lead.scaleSummary ? (
                          <div style={{ lineHeight: 1.35 }}>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5, fontSize: 12, color: '#222222', fontWeight: 600 }}>
                              <Building2 size={13} style={{ color: '#FF7700', flexShrink: 0, marginTop: 2 }} />
                              <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={lead.scaleSummary}>
                                {lead.scaleSummary}
                              </span>
                            </div>
                            {lead.employeeCount && (
                              <div style={{ fontSize: 11, color: '#666666', marginTop: 3, display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 18 }}>
                                <Users size={11} style={{ color: '#8B8778' }} />
                                <span>{lead.employeeCount}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: '#A39B8B', fontStyle: 'italic' }}>
                            Commercial Office
                          </span>
                        )}
                      </td>

                      {/* 5. Enquiry & Chevron */}
                      <td style={{ textAlign: 'right', paddingRight: 14 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, whiteSpace: 'nowrap' }}>
                          {lead.convertedEnquiry ? (
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                background: '#F1F5F9',
                                color: '#1E293B',
                                border: '1px solid #CBD5E1',
                                padding: '2.5px 6px',
                                borderRadius: 5,
                                whiteSpace: 'nowrap',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                              title={`Converted to Enquiry #${lead.convertedEnquiry.enquiryNumber}`}
                            >
                              <CheckCircle size={10} style={{ color: '#0284C7' }} />
                              #{lead.convertedEnquiry.enquiryNumber.replace(/^DF_ENQ_0*/i, '') || lead.convertedEnquiry.enquiryNumber}
                            </span>
                          ) : lead.status === 'QUALIFIED' ? (
                            // Once state is qualified, remove the convert to enquiry button for caller
                            null
                          ) : (
                            <button
                              type="button"
                              disabled
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                padding: '3px 8px',
                                borderRadius: 5,
                                background: '#E2E8F0',
                                color: '#94A3B8',
                                border: 'none',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: 'not-allowed',
                                whiteSpace: 'nowrap',
                              }}
                              title="Lead must be qualified before conversion"
                            >
                              <Plus size={11} />
                              <span>Enquiry</span>
                            </button>
                          )}

                          <ChevronDown
                            size={16}
                            style={{
                              transform: isRowOpen ? 'rotate(180deg)' : 'none',
                              transition: 'transform 0.2s ease',
                              color: '#8B8778',
                              flexShrink: 0,
                            }}
                          />
                        </div>
                      </td>
                    </>
                  )}</tr>

                    {/* Accordion Row Expansion (.clt-x-row) */}
                    {isExpanded && (
                      <tr className={`clt-x-row ${animPhase || ''}`} style={{ background: '#F4F1EC', boxShadow: 'inset 3px 0 0 #000000' }}>
                        <td style={{ padding: 0 }} />
                        {effectiveIsAdmin ? (
                          <td colSpan={6} style={{ padding: '12px 14px 16px', verticalAlign: 'top' }}>
                            
                          <div className="clt-x-in">
                            <div className="clt-x-inner">
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
                                
                                {/* Card 1: Decision Makers & MCA Statutory */}
                                <div style={{ background: '#FFFFFF', padding: 12, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, borderBottom: '1px solid #F0ECE4', paddingBottom: 4 }}>
                                      <div style={{ fontSize: 10, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        LEADERSHIP &amp; MCA21 STATUTORY
                                      </div>
                                      {lead.socialLinks?.mcaIntel?.sourceUrl && (
                                        <a
                                          href={lead.socialLinks.mcaIntel.sourceUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{ fontSize: 9.5, fontWeight: 600, color: '#0284C7', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 2 }}
                                          title="View verified corporate registry record"
                                        >
                                          MCA Record <ExternalLink size={9} />
                                        </a>
                                      )}
                                    </div>

                                    {/* Legal Entity Name */}
                                    <div style={{ fontSize: 12, fontWeight: 700, color: '#111111', lineHeight: 1.25, marginBottom: 4 }}>
                                      {lead.socialLinks?.legalEntityName || lead.companyName}
                                    </div>

                                    {/* Directors List */}
                                    <div style={{ fontSize: 11, color: '#222222', display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
                                      {lead.socialLinks?.decisionMakers && lead.socialLinks.decisionMakers.length > 0 ? (
                                        lead.socialLinks.decisionMakers.slice(0, 3).map((dm, i) => (
                                          <div key={i} style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 5, padding: '4px 6px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                              <span style={{ fontWeight: 500, color: '#111111' }}>{dm.name}</span>
                                              {dm.din && (
                                                <span style={{ fontSize: 9, fontFamily: 'monospace', background: '#F1F5F9', color: '#475569', padding: '0.5px 4px', borderRadius: 3 }}>
                                                  DIN {dm.din}
                                                </span>
                                              )}
                                            </div>
                                            <div style={{ fontSize: 9.5, color: '#8B8778', marginTop: 1 }}>
                                              {dm.title || 'Director'} · MCA21 Registered
                                            </div>
                                          </div>
                                        ))
                                      ) : (
                                        <div style={{ color: '#8B8778', fontStyle: 'italic', fontSize: 11 }}>
                                          {lead.primaryDecisionMaker?.name || lead.contactPerson || 'Directors pending MCA verification'}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Statutory Metrics Footer */}
                                  <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid #F0ECE4', fontSize: 10, color: '#555555', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    {lead.socialLinks?.mcaIntel?.cin && (
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#8B8778' }}>CIN:</span>
                                        <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{lead.socialLinks.mcaIntel.cin}</span>
                                      </div>
                                    )}
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                      <span style={{ color: '#8B8778' }}>RoC &amp; Age:</span>
                                      <span>{lead.socialLinks?.mcaIntel?.rocOffice || 'RoC Ahmedabad'} {lead.socialLinks?.mcaIntel?.companyAgeYears ? `· ${lead.socialLinks.mcaIntel.companyAgeYears} yrs active` : ''}</span>
                                    </div>
                                    {lead.socialLinks?.mcaIntel?.paidUpCapital && (
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <span style={{ color: '#8B8778' }}>Paid Capital:</span>
                                        <span style={{ fontWeight: 600 }}>{lead.socialLinks.mcaIntel.paidUpCapital}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Card 2: Facility Scale, Workplace Architecture & Projects */}
                                <div style={{ background: '#FFFFFF', padding: 12, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ fontSize: 10, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, borderBottom: '1px solid #F0ECE4', paddingBottom: 4 }}>
                                      FACILITY INFRASTRUCTURE &amp; SCALE
                                    </div>
                                    <div style={{ fontSize: 11.5, color: '#111111', lineHeight: 1.35 }}>
                                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4, fontWeight: 600 }}>
                                        <Building2 size={12} style={{ color: '#FF7700', flexShrink: 0, marginTop: 2 }} />
                                        <span>{lead.scaleSummary || 'Scale specifications pending on-demand audit.'}</span>
                                      </div>
                                    </div>
                                    {lead.employeeCount && (
                                      <div style={{ fontSize: 10.5, color: '#444444', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 16 }}>
                                        <Users size={11} style={{ color: '#8B8778' }} />
                                        <span>Workforce: <strong>{lead.employeeCount}</strong></span>
                                      </div>
                                    )}
                                    {lead.address && (
                                      <div style={{ fontSize: 10.5, color: '#666666', marginTop: 4, display: 'flex', alignItems: 'flex-start', gap: 4, paddingLeft: 16 }}>
                                        <MapPin size={11} style={{ color: '#8B8778', flexShrink: 0, marginTop: 2 }} />
                                        <span style={{ lineHeight: 1.25 }}>{lead.address}</span>
                                      </div>
                                    )}

                                    {/* Verified Projects & Portfolio */}
                                    {lead.notableProjects && lead.notableProjects.length > 0 && (
                                      <div style={{ marginTop: 8 }}>
                                        <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 4 }}>
                                          Verified Case Studies &amp; Scope ({lead.notableProjects.length}):
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                          {lead.notableProjects.slice(0, 3).map((proj, pI) => (
                                            <div
                                              key={pI}
                                              style={{
                                                fontSize: 10,
                                                fontWeight: 600,
                                                background: '#F0F9FF',
                                                border: '1px solid #BAE6FD',
                                                color: '#0369A1',
                                                padding: '2px 6px',
                                                borderRadius: 4,
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                              }}
                                              title={proj}
                                            >
                                              • {proj}
                                            </div>
                                          ))}
                                          {lead.notableProjects.length > 3 && (
                                            <span style={{ fontSize: 9.5, color: '#8B8778', fontStyle: 'italic' }}>
                                              +{lead.notableProjects.length - 3} more case studies in full dossier
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  {lead.businessOverview && (
                                    <div style={{ marginTop: 6, paddingTop: 4, borderTop: '1px solid #F0ECE4', fontSize: 10, color: '#666666', lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={lead.businessOverview}>
                                      {lead.businessOverview}
                                    </div>
                                  )}
                                </div>

                                {/* Card 3: Multi-Line Telephony & Contact Directory */}
                                <div style={{ background: '#FFFFFF', padding: 12, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ fontSize: 10, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, borderBottom: '1px solid #F0ECE4', paddingBottom: 4 }}>
                                      MULTI-LINE TELEPHONY &amp; CONTACT HUB
                                    </div>

                                    {/* All Discovered Phone Numbers */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                      {(lead.socialLinks?.allLabeledPhones && lead.socialLinks.allLabeledPhones.length > 0) ? (
                                        lead.socialLinks.allLabeledPhones.map((p, pI) => {
                                          const isMain = p.number === lead.phone;
                                          return (
                                            <div
                                              key={pI}
                                              className="le-table-phone-row"
                                              style={{
                                                padding: '5px 8px',
                                                background: isMain ? '#FAF8F5' : '#FFFFFF',
                                              }}
                                            >
                                              <div style={{ minWidth: 0, flex: 1 }}>
                                                <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 11.5, color: '#111111' }}>
                                                  {formatPhoneForDisplay(p.number)}
                                                </div>
                                                <div style={{ fontSize: 9.5, color: '#8B8778', marginTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                  {p.label || 'Direct Line'} {isMain ? '· (Primary)' : ''}
                                                </div>
                                              </div>
                                              <div className="le-table-phone-actions">
                                                {!lead.doNotCall && (
                                                  <button
                                                    type="button"
                                                    className="le-table-btn-call"
                                                    onClick={e => {
                                                      e.stopPropagation();
                                                      dispatchMobileCall(lead, p.number);
                                                    }}
                                                    title="Dial via Mobile Phone"
                                                  >
                                                    <PhoneCall size={12} />
                                                  </button>
                                                )}
                                                {!lead.doNotCall && (
                                                  <button
                                                    type="button"
                                                    className="le-table-btn-wa"
                                                    onClick={e => {
                                                      e.stopPropagation();
                                                      openWhatsAppPitch(lead, p.number);
                                                    }}
                                                    title="Send commercial pitch on WhatsApp"
                                                  >
                                                    <MessageCircle size={12} />
                                                  </button>
                                                )}
                                              </div>
                                            </div>
                                          );
                                        })
                                      ) : lead.phone ? (
                                        <div className="le-table-phone-row" style={{ padding: '5px 8px', background: '#FAF8F5' }}>
                                          <div>
                                            <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 11.5, color: '#111111' }}>
                                              {formatPhoneForDisplay(lead.phone)}
                                            </div>
                                            <div style={{ fontSize: 9.5, color: '#8B8778', marginTop: 1 }}>Primary Line</div>
                                          </div>
                                          <div className="le-table-phone-actions">
                                            <button
                                              type="button"
                                              className="le-table-btn-call"
                                              onClick={e => { e.stopPropagation(); dispatchMobileCall(lead, lead.phone); }}
                                              title="Dial via Mobile Phone"
                                            >
                                              <PhoneCall size={12} />
                                            </button>
                                            <button
                                              type="button"
                                              className="le-table-btn-wa"
                                              onClick={e => { e.stopPropagation(); openWhatsAppPitch(lead, lead.phone); }}
                                              title="Send commercial pitch on WhatsApp"
                                            >
                                              <MessageCircle size={12} />
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div style={{ fontSize: 10.5, color: '#8B8778', fontStyle: 'italic' }}>No phone lines discovered</div>
                                      )}
                                    </div>

                                    {/* All Discovered Emails */}
                                    <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid #F0ECE4' }}>
                                      <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 4 }}>
                                        Verified Correspondence Emails:
                                      </div>
                                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                                        {(lead.socialLinks?.allEmails && lead.socialLinks.allEmails.length > 0) ? (
                                          lead.socialLinks.allEmails.slice(0, 2).map((em, eI) => (
                                            <div key={eI} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 10, padding: '2px 4px', background: '#F8FAFC', borderRadius: 4, border: '1px solid #E2E8F0' }}>
                                              <span style={{ color: '#0369A1', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={em.email}>
                                                {em.email}
                                              </span>
                                              <span style={{ fontSize: 8.5, color: '#64748B', flexShrink: 0, paddingLeft: 4 }}>
                                                {em.label ? em.label.split('&')[0] : 'Desk'}
                                              </span>
                                            </div>
                                          ))
                                        ) : lead.email ? (
                                          <div style={{ fontSize: 10, color: '#0369A1', fontWeight: 600 }}>{lead.email}</div>
                                        ) : (
                                          <div style={{ fontSize: 10, color: '#8B8778', fontStyle: 'italic' }}>No emails discovered</div>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {lead.doNotCall && (
                                    <div style={{ marginTop: 6, fontSize: 9.5, fontWeight: 700, color: '#DC2626', background: '#FEF2F2', padding: '2px 6px', borderRadius: 4 }}>
                                      DNC Flagged - Do Not Call
                                    </div>
                                  )}
                                </div>

                                {/* Card 4: AI Commercial Pitch Hook & Data Provenance */}
                                <div style={{ background: '#FFFFFF', padding: 12, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ fontSize: 10, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, borderBottom: '1px solid #F0ECE4', paddingBottom: 4 }}>
                                      COMMERCIAL PITCH HOOK &amp; PROVENANCE
                                    </div>

                                    {/* Tailored Pitch Script Box */}
                                    <div style={{ background: '#FFF7ED', border: '1px solid #FDBA74', borderRadius: 6, padding: '6px 8px', marginBottom: 8 }}>
                                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                                        <span style={{ fontSize: 9, fontWeight: 700, color: '#C2410C', textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                          <Sparkles size={9} /> Commercial Pitch Script
                                        </span>
                                        <button
                                          type="button"
                                          onClick={e => {
                                            e.stopPropagation();
                                            const pitch = lead.socialLinks?.pitchHook || `Hello, sharing D'furn Modular Systems catalog for ${lead.companyName}.`;
                                            navigator.clipboard.writeText(pitch);
                                            setCopiedPitchId(lead.id);
                                            toast.success('Pitch script copied to clipboard');
                                            setTimeout(() => setCopiedPitchId(null), 2000);
                                          }}
                                          style={{ background: '#FFFFFF', border: '1px solid #FDBA74', borderRadius: 4, padding: '1px 5px', fontSize: 9, fontWeight: 700, color: '#C2410C', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                          title="Copy pitch script"
                                        >
                                          {copiedPitchId === lead.id ? <Check size={8} /> : <Copy size={8} />}
                                          <span>{copiedPitchId === lead.id ? 'Copied' : 'Copy'}</span>
                                        </button>
                                      </div>
                                      <div style={{ fontSize: 10, color: '#9A3412', lineHeight: 1.3, maxHeight: 60, overflowY: 'auto' }}>
                                        {lead.socialLinks?.pitchHook || (
                                          <span>Pitch factory-direct linear workstations, acoustic scrum pods, and executive modular cabins.</span>
                                        )}
                                      </div>
                                    </div>

                                    {/* Data Provenance Sources */}
                                    <div style={{ fontSize: 9.5, color: '#555555', display: 'flex', flexDirection: 'column', gap: 3 }}>
                                      <div style={{ fontSize: 9, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase' }}>
                                        Verification Sources:
                                      </div>
                                      {lead.socialLinks?.dataSources?.phone && (
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
                                          <span style={{ color: '#8B8778', fontWeight: 600, flexShrink: 0 }}>Phone:</span>
                                          <span style={{ color: '#222222', lineHeight: 1.2 }}>{lead.socialLinks.dataSources.phone}</span>
                                        </div>
                                      )}
                                      {lead.socialLinks?.dataSources?.decision_maker && (
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
                                          <span style={{ color: '#8B8778', fontWeight: 600, flexShrink: 0 }}>Director:</span>
                                          <span style={{ color: '#222222', lineHeight: 1.2 }}>{lead.socialLinks.dataSources.decision_maker}</span>
                                        </div>
                                      )}
                                      {lead.socialLinks?.dataSources?.employee_count && (
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
                                          <span style={{ color: '#8B8778', fontWeight: 600, flexShrink: 0 }}>Staff:</span>
                                          <span style={{ color: '#222222', lineHeight: 1.2 }}>{lead.socialLinks.dataSources.employee_count}</span>
                                        </div>
                                      )}
                                    </div>

                                    {/* Social Footprint Links */}
                                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
                                      {lead.website && (
                                        <a
                                          href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{ fontSize: 10, fontWeight: 600, color: '#333333', background: '#FAF8F5', border: '1px solid #DCD5C4', padding: '2px 6px', borderRadius: 4, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                        >
                                          <Globe size={9} /> Website
                                        </a>
                                      )}
                                      {lead.socialLinks?.linkedin && (
                                        <a
                                          href={lead.socialLinks.linkedin}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{ fontSize: 10, fontWeight: 600, color: '#0A66C2', background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '2px 6px', borderRadius: 4, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                        >
                                          <Globe size={9} /> LinkedIn
                                        </a>
                                      )}
                                      {lead.socialLinks?.socialProfiles?.instagram && (
                                        <a
                                          href={(lead.socialLinks.socialProfiles.instagram as any).url || (lead.socialLinks.socialProfiles.instagram as any)}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{ fontSize: 10, fontWeight: 600, color: '#BE185D', background: '#FDF2F8', border: '1px solid #FBCFE8', padding: '2px 6px', borderRadius: 4, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                        >
                                          <Globe size={9} /> Instagram
                                        </a>
                                      )}
                                      {lead.mapsUrl && (
                                        <a
                                          href={lead.mapsUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          style={{ fontSize: 10, fontWeight: 600, color: '#16A34A', background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '2px 6px', borderRadius: 4, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                        >
                                          <MapPin size={9} /> Maps
                                        </a>
                                      )}
                                    </div>
                                  </div>

                                  <div style={{ marginTop: 8 }}>
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        setInspectLead(lead);
                                      }}
                                      style={{
                                        width: '100%',
                                        padding: '7px 12px',
                                        borderRadius: 6,
                                        background: '#000000',
                                        color: '#FFFFFF',
                                        fontSize: 11,
                                        fontWeight: 700,
                                        border: 'none',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 5,
                                        transition: 'background 0.15s ease',
                                      }}
                                    >
                                      <Eye size={12} />
                                      <span>View Full Intel Dossier</span>
                                    </button>
                                  </div>
                                </div>

                              </div>
                            </div>
                          </div>
                        
                          </td>
                        ) : (
                          <td colSpan={4} style={{ padding: '12px 14px 16px', verticalAlign: 'top' }}>
                            
                          <div className="clt-x-in">
                            <div className="clt-x-inner">
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                                
                                {/* Card 1: Verified Multi-Line Contact Directory */}
                                <div style={{ background: '#FFFFFF', padding: 14, borderRadius: 8, border: '1px solid #E5DFD3' }}>
                                  <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                                    <Phone size={12} style={{ color: '#FF7700' }} /> VERIFIED CONTACT DIRECTORY
                                  </div>
                                  
                                  {(lead.primaryDecisionMaker?.name || lead.contactPerson) && (
                                    <div style={{ marginBottom: 10, padding: '6px 8px', background: '#FAF8F5', borderRadius: 6, border: '1px solid #E5DFD3' }}>
                                      <div style={{ fontSize: 12, fontWeight: 500, color: '#111111' }}>
                                        {lead.primaryDecisionMaker?.name || lead.contactPerson}
                                      </div>
                                      <div style={{ fontSize: 10, color: '#8B8778' }}>
                                        {lead.primaryDecisionMaker?.title || 'Management / Decision Maker'}
                                      </div>
                                    </div>
                                  )}

                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    {(lead.socialLinks?.allLabeledPhones && lead.socialLinks.allLabeledPhones.length > 0
                                      ? lead.socialLinks.allLabeledPhones
                                      : [{ number: lead.phone || '', label: 'Direct Line' }]
                                    ).filter(p => p.number).map((p, pIdx) => (
                                      <div key={pIdx} className="le-table-phone-row" style={{ padding: '6px 10px' }}>
                                        <div>
                                          <div style={{ fontSize: 12, fontWeight: 700, fontFamily: 'monospace', color: '#111111' }}>
                                            {formatPhoneForDisplay(p.number)}
                                          </div>
                                          <div style={{ fontSize: 9.5, color: '#8B8778' }}>{p.label || 'Direct Line'}</div>
                                        </div>
                                        <div className="le-table-phone-actions">
                                          {!lead.doNotCall && (
                                            <button
                                              type="button"
                                              className="le-table-btn-call"
                                              onClick={() => dispatchMobileCall(lead, p.number)}
                                              title="Dial on Mobile Phone"
                                            >
                                              <PhoneCall size={13} />
                                            </button>
                                          )}
                                          {!lead.doNotCall && (
                                            <button
                                              type="button"
                                              className="le-table-btn-wa"
                                              onClick={() => openWhatsAppPitch(lead, p.number)}
                                              title="Send WhatsApp Pitch"
                                            >
                                              <MessageCircle size={13} />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Card 2: Commercial Pitch Script */}
                                <div style={{ background: '#FFFFFF', padding: 14, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                                      <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 5 }}>
                                        <Sparkles size={12} style={{ color: '#FF7700' }} /> COMMERCIAL PITCH SCRIPT
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const pitch = lead.socialLinks?.pitchHook || `Hello, contacting you from D'furn Modular Systems Ahmedabad. We manufacture factory-direct commercial workstations.`;
                                          navigator.clipboard.writeText(pitch);
                                          setCopiedPitchId(lead.id);
                                          toast.success('Pitch script copied!');
                                          setTimeout(() => setCopiedPitchId(null), 2000);
                                        }}
                                        style={{ background: '#FAF8F5', border: '1px solid #DCD5C4', borderRadius: 5, padding: '2px 7px', fontSize: 10, fontWeight: 600, color: '#333333', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                                      >
                                        {copiedPitchId === lead.id ? <Check size={10} style={{ color: '#16A34A' }} /> : <Copy size={10} />}
                                        <span>{copiedPitchId === lead.id ? 'Copied' : 'Copy Pitch'}</span>
                                      </button>
                                    </div>
                                    <div style={{ fontSize: 11.5, color: '#333333', lineHeight: 1.45, background: '#FAF8F5', padding: '10px 12px', borderRadius: 6, border: '1px solid #E5DFD3', fontStyle: 'italic' }}>
                                      "{lead.socialLinks?.pitchHook || `Hello ${lead.primaryDecisionMaker?.name || 'Sir/Madam'}, I am contacting you from D'furn Modular Systems Ahmedabad. We manufacture factory-direct ergonomic linear workstations for commercial offices in Ahmedabad. Sharing our 2026 Commercial Catalog.`}"
                                    </div>
                                    {lead.scaleSummary && (
                                      <div style={{ marginTop: 10, fontSize: 11, color: '#666666', display: 'flex', alignItems: 'center', gap: 5 }}>
                                        <Building2 size={12} style={{ color: '#FF7700' }} />
                                        <span>{lead.scaleSummary}</span>
                                      </div>
                                    )}
                                  </div>
                                  <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #F0ECE4' }}>
                                    <button
                                      type="button"
                                      onClick={() => openWhatsAppPitch(lead)}
                                      style={{ width: '100%', padding: '6px 10px', borderRadius: 6, background: '#E8F7EE', border: '1px solid #C3E6D0', color: '#1E7E44', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                                    >
                                      <Send size={11} /> WhatsApp Pitch Script
                                    </button>
                                  </div>
                                </div>

                                {/* Card 3: Quick Conversion Action */}
                                <div style={{ background: '#FFFFFF', padding: 14, borderRadius: 8, border: '1px solid #E5DFD3', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                                  <div>
                                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 5 }}>
                                      <CheckCircle size={12} style={{ color: '#0284C7' }} /> CONVERT TO ENQUIRY
                                    </div>
                                    <p style={{ fontSize: 11.5, color: '#666666', lineHeight: 1.4, margin: 0 }}>
                                      When the prospect confirms interest or requests a quotation, convert immediately into an active ERP Enquiry in 1 click.
                                    </p>
                                    {lead.bossNotes && (
                                      <div style={{ marginTop: 10, background: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: 6, padding: '6px 10px', fontSize: 11, color: '#78350F' }}>
                                        <strong>Admin Note:</strong> {lead.bossNotes}
                                      </div>
                                    )}
                                  </div>
                                  <div style={{ marginTop: 12 }}>
                                    {lead.convertedEnquiry ? (
                                      <div style={{ padding: '8px 12px', borderRadius: 6, background: '#F1F5F9', border: '1px solid #CBD5E1', color: '#1E293B', fontSize: 12, fontWeight: 700, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                                        <CheckCircle size={13} style={{ color: '#0284C7' }} />
                                        <span>Active Enquiry #{lead.convertedEnquiry.enquiryNumber}</span>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => convertToEnquiry(lead.id)}
                                        disabled={convertingId === lead.id}
                                        style={{ width: '100%', padding: '9px 14px', borderRadius: 6, background: '#FF7700', color: '#FFFFFF', fontSize: 12, fontWeight: 800, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                                      >
                                        <Plus size={13} />
                                        <span>{convertingId === lead.id ? 'Converting...' : '+ Convert to Active Enquiry'}</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                          </td>
                        )}
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* 6. FLOATING MANAGER BULK ACTION BAR */}
      {effectiveIsAdmin && selectedLeadIds.size > 0 && (
        <div className="le-bulk-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
            <span style={{ background: '#FF7700', color: '#FFFFFF', padding: '2px 8px', borderRadius: 10, fontSize: 11 }}>
              {selectedLeadIds.size}
            </span>
            <span>Accounts Selected</span>
          </div>

          <div style={{ height: 18, width: 1, background: '#444444' }} />

          {/* Bulk Assign to Rep */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <select
              value={bulkAssignTarget}
              onChange={e => {
                setBulkAssignTarget(e.target.value);
                if (e.target.value) handleBulkAssign(e.target.value);
              }}
              style={{
                height: 32,
                borderRadius: 6,
                background: '#222222',
                color: '#FFFFFF',
                border: '1px solid #444444',
                fontSize: 12,
                padding: '0 8px',
                cursor: 'pointer',
              }}
              disabled={isBulkAssigning}
            >
              <option value="">Assign to Sales Rep...</option>
              {salespersons.map(sp => (
                <option key={sp.id} value={sp.id}>
                  {sp.name} ({sp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          {/* Bulk Priority Star */}
          <button
            type="button"
            onClick={handleBulkStarPriority}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 12px',
              borderRadius: 6,
              background: '#222222',
              color: '#FFFFFF',
              border: '1px solid #444444',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Star size={12} className="fill-amber-400 text-amber-400" />
            <span>Mark Priority</span>
          </button>

          {/* Bulk CSV Export */}
          <button
            type="button"
            onClick={handleExportCsv}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '6px 12px',
              borderRadius: 6,
              background: '#222222',
              color: '#FFFFFF',
              border: '1px solid #444444',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Download size={12} />
            <span>Export Batch</span>
          </button>

          {/* Deselect */}
          <button
            type="button"
            onClick={() => setSelectedLeadIds(new Set())}
            style={{
              background: 'none',
              border: 'none',
              color: '#A39B8B',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              marginLeft: 4,
            }}
          >
            Deselect
          </button>
        </div>
      )}

      {/* 7. ADMIN DIRECTIVE / NOTE MODAL (Replacing Boss Note) */}
      {noteModalLead && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 12, maxWidth: 480, width: '100%', border: '1px solid #E5DFD3', boxShadow: '0 12px 36px rgba(0,0,0,0.2)', padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 800, color: '#000000' }}>Admin Directive &amp; Notes</h3>
                <p style={{ fontSize: 11.5, color: '#8B8778', marginTop: 2 }}>
                  {noteModalLead.companyName} ({noteModalLead.leadCode})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalLead(null)}
                style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                Directive Priority Level
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                {(['HIGH', 'NORMAL', 'LOW'] as const).map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setAdminPriorityLevel(p)}
                    style={{
                      flex: 1,
                      padding: '6px 10px',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: adminPriorityLevel === p ? '1.5px solid #000000' : '1px solid #DCD5C4',
                      background: adminPriorityLevel === p ? '#000000' : '#FFFFFF',
                      color: adminPriorityLevel === p ? '#FFFFFF' : '#333333',
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                Instruction / Account Directives
              </label>
              <textarea
                value={adminNoteInput}
                onChange={e => setAdminNoteInput(e.target.value)}
                placeholder="e.g. Director Rajesh Patel is expanding to 4th floor next month. Pitch linear workstations with acoustic screen dividers..."
                rows={4}
                style={{
                  width: '100%',
                  padding: 10,
                  borderRadius: 8,
                  border: '1px solid #DCD5C4',
                  fontSize: 13,
                  outline: 'none',
                  resize: 'vertical',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                onClick={() => setNoteModalLead(null)}
                style={{ padding: '6px 14px', borderRadius: 6, background: '#FAF8F5', border: '1px solid #DCD5C4', color: '#555555', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAdminNote}
                disabled={isSavingNote}
                style={{ padding: '6px 16px', borderRadius: 6, background: '#000000', color: '#FFFFFF', fontSize: 12.5, fontWeight: 700, border: 'none', cursor: 'pointer' }}
              >
                {isSavingNote ? 'Saving...' : 'Save Directive'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. ACTIVE CALL FLOATING WIDGET (HANDSET DIALING VIA D'FURN DIALER & SYNC) */}
      {callPhase === 'IN_CALL' && activeCallSession && (
        <div style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 1200, width: 340, background: '#000000', color: '#FFFFFF', borderRadius: 14, border: '1px solid #333333', boxShadow: '0 12px 36px rgba(0,0,0,0.4)', padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #222222', paddingBottom: 8, marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22C55E' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: '#4ADE80', textTransform: 'uppercase' }}>
                Handset Dialing Active
              </span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, fontFamily: 'monospace', background: '#222222', padding: '2px 8px', borderRadius: 6 }}>
              {Math.floor(callTimerSeconds / 60).toString().padStart(2, '0')}:{(callTimerSeconds % 60).toString().padStart(2, '0')}
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#FFFFFF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {activeCallSession.companyName || 'Commercial Prospect'}
            </div>
            {activeCallSession.contactPerson && (
              <div style={{ fontSize: 12, color: '#A39B8B', marginTop: 2 }}>
                {activeCallSession.contactPerson}
              </div>
            )}
            <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#4ADE80', marginTop: 3 }}>
              {formatPhoneForDisplay(activeCallSession.phoneNumber)}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={endActiveCall}
              style={{ flex: 1, padding: '8px 12px', borderRadius: 8, background: '#DC2626', color: '#FFFFFF', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
            >
              <PhoneOff size={13} />
              <span>End Call</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeCallSession?.lead) openWhatsAppPitch(activeCallSession.lead, activeCallSession.phoneNumber);
              }}
              style={{ padding: '8px 12px', borderRadius: 8, background: '#15803D', color: '#FFFFFF', fontSize: 12, fontWeight: 700, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <Send size={13} />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      )}

      {/* 9. 3-SECOND POST-CALL OUTCOME HUD MODAL */}
      {callPhase === 'POST_CALL_HUD' && activeCallSession && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 14, maxWidth: 520, width: '100%', border: '1px solid #E5DFD3', boxShadow: '0 16px 48px rgba(0,0,0,0.3)', padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', borderBottom: '1px solid #F0ECE4', paddingBottom: 10, marginBottom: 14 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 800, color: '#000000' }}>
                  Call Completed: {activeCallSession.companyName || 'Prospect'}
                </h3>
                <div style={{ fontSize: 12, color: '#8B8778', marginTop: 2, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, color: '#111111' }}>{formatPhoneForDisplay(activeCallSession.phoneNumber)}</span>
                  <span>·</span>
                  <span style={{ fontWeight: 700, color: activeCallSession.durationSeconds ? '#15803D' : '#D97706' }}>
                    {activeCallSession.durationSeconds
                      ? `Duration: ${activeCallSession.durationFormatted || `${activeCallSession.durationSeconds}s`} (Mobile Synced)`
                      : 'Duration: Awaiting Mobile Sync...'}
                  </span>
                  {activeCallSession.connectedAt && (
                    <>
                      <span>·</span>
                      <span>Connected: {new Date(activeCallSession.connectedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                    </>
                  )}
                  {activeCallSession.endedAt && (
                    <>
                      <span>·</span>
                      <span>Ended: {new Date(activeCallSession.endedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCallPhase('IDLE')}
                style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* D'furn Dialer & Sync Audio AI Auto-Disposition Banner */}
              {activeCallSession.aiDispositionReady && (
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '8px 12px', marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 700, color: '#166534' }}>
                    <Sparkles size={13} style={{ color: '#16A34A' }} />
                    <span>D'furn Dialer & Sync AI Auto-Disposed</span>
                  </div>
                  <span style={{ fontSize: 10, color: '#15803D', fontWeight: 600 }}>0s typing required</span>
                </div>
              )}

              {/* Call Audio Player (Supabase Cloud Storage) */}
              {activeCallSession.recordingUrl && (
                <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '8px 10px', marginBottom: 12 }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>Cloud Call Recording</span>
                    <span style={{ fontSize: 9, color: '#16A34A', fontWeight: 600 }}>Supabase Storage</span>
                  </div>
                  <audio controls src={activeCallSession.recordingUrl} style={{ width: '100%', height: 32 }} />
                </div>
              )}

              {/* Call Transcription Dialogue Snippet */}
              {activeCallSession.transcription && (
                <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '7px 10px', marginBottom: 12, fontSize: 11, color: '#444444' }}>
                  <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 2 }}>Call Audio Transcription</div>
                  <div>{activeCallSession.transcription}</div>
                </div>
              )}

              {/* Trigger / Re-run AI Disposition Button */}
              <div style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => handleTriggerAiAutoDisposition()}
                  disabled={isAutoDisposing}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 10px',
                    borderRadius: 6,
                    background: activeCallSession.aiDispositionReady ? '#F4F1EC' : '#FFFBEB',
                    border: activeCallSession.aiDispositionReady ? '1px solid #DCD5C4' : '1px solid #FCD34D',
                    color: activeCallSession.aiDispositionReady ? '#444444' : '#92400E',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={12} style={{ color: '#FF7700' }} />
                  <span>{isAutoDisposing ? 'Transcribing & Analyzing Call Audio...' : activeCallSession.aiDispositionReady ? 'Re-analyze Audio with AI' : "Run D'furn AI Auto-Disposition"}</span>
                </button>
              </div>

              {/* 6 Quick Shortcut Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginBottom: 14 }}>
              {[
                { key: 'INTERESTED_CATALOG', num: '1', label: 'Interested · Send Catalog', bg: '#DCFCE7', text: '#166534', border: '#86EFAC' },
                { key: 'QUOTE_REQUESTED', num: '2', label: 'Quote Requested', bg: '#FFEDD5', text: '#9A3412', border: '#FDBA74' },
                { key: 'FOLLOW_UP', num: '3', label: 'Follow Up Needed', bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
                { key: 'GATEKEEPER', num: '4', label: 'Gatekeeper / Re-route', bg: '#F1F5F9', text: '#334155', border: '#CBD5E1' },
                { key: 'BUSY_CALLBACK', num: '5', label: 'Busy / Call Later', bg: '#F3F4F6', text: '#374151', border: '#E5E7EB' },
                { key: 'NOT_ICP', num: '6', label: 'Not ICP / Wrong #', bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' },
              ].map(item => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setHudOutcome(item.key)}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: hudOutcome === item.key ? `2px solid #000000` : `1px solid ${item.border}`,
                    background: hudOutcome === item.key ? item.bg : '#FAF8F5',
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
                  <span style={{ fontSize: 10, background: 'rgba(0,0,0,0.1)', padding: '1px 5px', borderRadius: 4 }}>
                    [{item.num}]
                  </span>
                </button>
              ))}
            </div>

            {/* Quick Note */}
            <div style={{ marginBottom: 14 }}>
              <input
                type="text"
                placeholder="Quick call notes (e.g. asked to call back at 4pm)..."
                value={hudNotes}
                onChange={e => setHudNotes(e.target.value)}
                style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 12.5 }}
              />
            </div>

            
              {/* Follow Up Date Picker if Outcome is FOLLOW_UP or suggested */}
              {(hudOutcome === 'FOLLOW_UP' || hudOutcome === 'BUSY_CALLBACK' || hudFollowUpDate) && (
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 4 }}>
                    Suggested Next Follow-Up Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    value={hudFollowUpDate}
                    onChange={e => setHudFollowUpDate(e.target.value)}
                    style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 12 }}
                  />
                </div>
              )}

              {/* Auto Advance Checkbox */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #F0ECE4', paddingTop: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#555555', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={hudAutoAdvance}
                  onChange={e => setHudAutoAdvance(e.target.checked)}
                />
                <span>Auto-Advance to Next Lead</span>
              </label>

              <button
                type="button"
                onClick={submitDisposition}
                disabled={isSubmittingHud}
                style={{ padding: '8px 18px', borderRadius: 8, background: '#000000', color: '#FFFFFF', fontSize: 12.5, fontWeight: 700, border: 'none', cursor: 'pointer' }}
              >
                {isSubmittingHud ? 'Recording...' : 'Save & Continue [Enter]'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. FULL 0MS DEEP INTEL DOSSIER (MODAL) */}
      {/* DIRECT CALLING CARD FOR CALLERS ONLY (CENTERED MODAL) */}
      {callerCardLead && (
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
          onClick={() => setCallerCardLead(null)}
        >
          <div
            className={getLeadCardStatusClass(callerCardLead.status)}
            style={{
              background: '#FFFFFF',
              borderRadius: 14,
              maxWidth: 720,
              width: '100%',
              maxHeight: '92vh',
              overflowY: 'auto',
              border: '1.5px solid #E5DFD3',
              boxShadow: '0 24px 64px rgba(0,0,0,0.3)',
              padding: 24,
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* 1. Header with Company & Decision Maker (State-Tinted Header) */}
            <div
              className={getLeadCardHeaderClass(callerCardLead.status)}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                border: '1px solid #F0ECE4',
                borderRadius: 10,
                padding: '12px 16px',
                marginBottom: 16,
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: 18, fontWeight: 800, color: '#000000', margin: 0 }}>
                    {callerCardLead.companyName}
                  </h2>
                  <span className="cd-st cd-st-done">Tier {callerCardLead.leadTier}</span>
                  {(() => {
                    const st = callerCardLead.status;
                    const badgeStyle =
                      st === 'INTERESTED'
                        ? { background: '#EFF6FF', color: '#0284C7', border: '1px solid #BAE6FD' }
                        : st === 'QUALIFIED'
                        ? { background: '#F0FDF4', color: '#16A34A', border: '1px solid #BBF7D0' }
                        : st === 'FOLLOW_UP'
                        ? { background: '#FFFBEB', color: '#D97706', border: '1px solid #FDE68A' }
                        : st === 'DISQUALIFIED'
                        ? { background: '#E2E8F0', color: '#475569', border: '1px solid #CBD5E1' }
                        : { background: '#FFF7ED', color: '#C2410C', border: '1px solid #FFEDD5' };
                    return (
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 4, ...badgeStyle }}>
                        {st || 'NEW'}
                      </span>
                    );
                  })()}
                </div>
                <div style={{ fontSize: 12, color: '#8B8778', marginTop: 4, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'monospace' }}>{callerCardLead.leadCode}</span>
                  <span>·</span>
                  <span>{callerCardLead.city}</span>
                  <span>·</span>
                  <span>{callerCardLead.category.replace(/_/g, ' ')}</span>
                  <span>·</span>
                  <span style={{ fontWeight: 600, color: callerCardLead.assignedTo ? '#000000' : '#8B8778', background: '#FAF8F5', border: '1px solid #E5DFD3', padding: '1px 7px', borderRadius: 4, fontSize: 11 }}>
                    {callerCardLead.assignedTo
                      ? `Assigned: ${callerCardLead.assignedTo.name} (${callerCardLead.assignedTo.employeeCode})`
                      : 'Unassigned'}
                  </span>
                </div>
                {(callerCardLead.primaryDecisionMaker?.name || callerCardLead.contactPerson) && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <UserCheck size={13} style={{ color: '#16A34A', flexShrink: 0 }} />
                    <span style={{ fontWeight: 500, fontSize: 12.5, color: '#111111' }}>
                      {callerCardLead.primaryDecisionMaker?.name || callerCardLead.contactPerson}
                    </span>
                    {callerCardLead.primaryDecisionMaker?.title && (
                      <span style={{ fontSize: 11, color: '#8B8778' }}>
                        · {callerCardLead.primaryDecisionMaker.title.replace(/\s*\(MCA21 Registered\)/i, '')}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setCallerCardLead(null)}
                style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer', padding: 4 }}
                title="Close Card"
              >
                <X size={20} />
              </button>
            </div>

            {/* 2. 5-Step Commercial Milestone Stepper */}
            <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: '12px 16px', marginBottom: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                LEAD COMMERCIAL JOURNEY
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
                {buildLeadJourneySteps(callerCardLead).map((step, sIdx) => {
                  const isDone = step.state === 'done';
                  const isActive = step.state === 'active';
                  const isBad = step.state === 'bad';
                  return (
                    <div
                      key={sIdx}
                      style={{
                        background: isDone ? '#F0FDF4' : isActive ? '#FFF7ED' : isBad ? '#FEF2F2' : '#FFFFFF',
                        border: isDone ? '1px solid #BBF7D0' : isActive ? '1.5px solid #FF7700' : isBad ? '1px solid #FECACA' : '1px solid #E5DFD3',
                        borderRadius: 6,
                        padding: '8px 10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {isDone ? (
                          <CheckCircle size={11} style={{ color: '#16A34A', flexShrink: 0 }} />
                        ) : isActive ? (
                          <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#FF7700', flexShrink: 0 }} />
                        ) : isBad ? (
                          <XCircle size={11} style={{ color: '#DC2626', flexShrink: 0 }} />
                        ) : (
                          <Clock size={11} style={{ color: '#9CA3AF', flexShrink: 0 }} />
                        )}
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: isDone ? '#166534' : isActive ? '#C2410C' : isBad ? '#991B1B' : '#4B5563', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {step.label}
                        </span>
                      </div>
                      <div style={{ fontSize: 9.5, color: '#8B8778', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {step.sub}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Commercial Facility, Scale & Business Overview (Full Unclamped Display) */}
            <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14, marginBottom: 16 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Building2 size={13} style={{ color: '#FF7700' }} />
                COMMERCIAL FACILITY, SCALE &amp; BUSINESS OVERVIEW
              </div>

              {/* What the Business Is / Profile */}
              <div style={{ marginBottom: 10, background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 3 }}>
                  Business Profile &amp; Nature:
                </div>
                <div style={{ fontSize: 12.5, color: '#222222', lineHeight: 1.45 }}>
                  {callerCardLead.businessOverview || callerCardLead.socialLinks?.companySummary || `${callerCardLead.category.replace(/_/g, ' ')} operations based in ${callerCardLead.city || 'Ahmedabad'}.`}
                </div>
              </div>

              {/* Full Unclamped Facility & Need */}
              <div style={{ marginBottom: callerCardLead.notableProjects && callerCardLead.notableProjects.length > 0 ? 10 : 0, background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 3 }}>
                  Facility Scale &amp; Commercial Requirement:
                </div>
                <div style={{ fontSize: 12.5, color: '#111111', lineHeight: 1.5, fontWeight: 500 }}>
                  {callerCardLead.scaleSummary || 'Commercial premises with modular workstation and executive setup requirements.'}
                </div>
                {callerCardLead.employeeCount && (
                  <div style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#666666', background: '#F4F1EC', padding: '2px 8px', borderRadius: 4 }}>
                    <Users size={12} style={{ color: '#8B8778' }} />
                    <span>Estimated Scale: <strong>{callerCardLead.employeeCount}</strong></span>
                  </div>
                )}
              </div>

              {/* Notable Projects / Scope */}
              {callerCardLead.notableProjects && callerCardLead.notableProjects.length > 0 && (
                <div style={{ background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: '10px 12px' }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 6 }}>
                    Scope &amp; Verified Projects:
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {callerCardLead.notableProjects.map((proj, pI) => (
                      <span
                        key={pI}
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          background: '#F0F9FF',
                          color: '#0369A1',
                          border: '1px solid #BAE6FD',
                          padding: '3px 9px',
                          borderRadius: 6,
                        }}
                      >
                        {proj}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 4. Verified Phone Lines (Mobile Phone Caller Layout with Big Tactile Icons & Locked Button Placements) */}
            <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#000000', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Smartphone size={14} style={{ color: '#16A34A' }} /> MOBILE CALLER DIRECTORY
                </div>
                <span style={{ fontSize: 10.5, color: '#8B8778' }}>
                  {getAllNumbersForLead(callerCardLead).length} {getAllNumbersForLead(callerCardLead).length === 1 ? 'Line' : 'Lines'} Verified
                </span>
              </div>

              <div className="le-phone-caller-pad">
                {getAllNumbersForLead(callerCardLead).map((p, pIdx) => {
                  const isPrimary = p.label?.toLowerCase().includes('primary');
                  const isMca = p.label?.toLowerCase().includes('mca') || p.label?.toLowerCase().includes('director');
                  return (
                    <div key={pIdx} className="le-phone-caller-row">
                      <div className="le-phone-caller-info">
                        <div className="le-phone-caller-meta">
                          <span className={`le-phone-caller-badge ${isPrimary ? 'le-phone-caller-badge-primary' : isMca ? 'le-phone-caller-badge-mca' : ''}`}>
                            {p.label || 'Direct'}
                          </span>
                          <span className="le-phone-caller-number">
                            {formatPhoneForDisplay(p.number)}
                          </span>
                        </div>
                        <div className="le-phone-caller-sub">
                          {isPrimary ? 'Primary Registered Business Line' : isMca ? 'Key Decision Maker / MCA Line' : 'Verified Commercial Line'}
                        </div>
                      </div>

                      <div className="le-phone-caller-actions">
                        {/* Big Tactile Call Button with Big Icon */}
                        <button
                          type="button"
                          className="le-phone-btn-call"
                          onClick={() => dispatchMobileCall(callerCardLead, p.number)}
                          title={`Call ${p.number} via Mobile Phone Dialer`}
                        >
                          <PhoneCall size={20} />
                        </button>

                        {/* Big Tactile WhatsApp Button with Big Icon */}
                        <button
                          type="button"
                          className="le-phone-btn-wa"
                          onClick={() => openWhatsAppPitch(callerCardLead, p.number)}
                          title={`Open WhatsApp Pitch for ${p.number}`}
                        >
                          <MessageCircle size={20} />
                        </button>

                        {/* Tactile Copy Button */}
                        <button
                          type="button"
                          className="le-phone-btn-copy"
                          onClick={() => {
                            navigator.clipboard.writeText(p.number);
                            toast.success(`Copied ${p.number}`);
                          }}
                          title="Copy number to clipboard"
                        >
                          <Copy size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. Telecalling Pitch Script Prompter */}
            <div style={{ background: '#FFF7ED', border: '1px solid #FDBA74', borderRadius: 10, padding: 14, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#C2410C', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Sparkles size={12} style={{ color: '#FF7700' }} /> TELECALLING PITCH SCRIPT
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const pitch = callerCardLead.socialLinks?.pitchHook || `Hello ${callerCardLead.primaryDecisionMaker?.name || 'Sir/Madam'}, I am contacting you from D'furn Modular Systems Ahmedabad. We manufacture factory-direct ergonomic linear workstations for commercial offices in Ahmedabad. Sharing our 2026 Commercial Catalog.`;
                    navigator.clipboard.writeText(pitch);
                    toast.success('Pitch script copied!');
                  }}
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid #FDBA74',
                    borderRadius: 5,
                    padding: '3px 8px',
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: '#C2410C',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Copy size={11} /> Copy Pitch
                </button>
              </div>
              <div style={{ fontSize: 12, color: '#431407', lineHeight: 1.5, background: '#FFFFFF', padding: '10px 12px', borderRadius: 6, border: '1px solid #FED7AA', fontStyle: 'italic' }}>
                "${callerCardLead.socialLinks?.pitchHook || `Hello ${callerCardLead.primaryDecisionMaker?.name || 'Sir/Madam'}, I am contacting you from D'furn Modular Systems Ahmedabad. We manufacture factory-direct ergonomic linear workstations for commercial offices in Ahmedabad. Sharing our 2026 Commercial Catalog.`}"
              </div>
            </div>

            {/* 5. 1-Tap Tactile Outcome Pad (Guarded: Only unlocks after calling) */}
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 10 }}>
                1-TAP CALL OUTCOME / DISPOSITION
              </div>

              {!calledLeadsInSession.has(callerCardLead.id) && activeCallSession?.leadId !== callerCardLead.id ? (
                /* Locked Outcome Pad Notice to prevent faking dispositions without calling */
                <div style={{ background: '#F8FAFC', border: '1.5px dashed #CBD5E1', borderRadius: 10, padding: '16px 20px', textAlign: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: '#475569', fontWeight: 700, fontSize: 13 }}>
                    <Lock size={15} style={{ color: '#64748B' }} />
                    <span>Call Outcome Selection Locked</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#8B8778', marginTop: 4 }}>
                    Dial the lead via the Mobile Caller Directory above to unlock call outcome options.
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalledLeadsInSession(prev => new Set(prev).add(callerCardLead.id))}
                    style={{
                      marginTop: 8,
                      background: 'none',
                      border: 'none',
                      color: '#64748B',
                      fontSize: 11,
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    Dialed manually on physical handset? Click to unlock
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                  {/* Option 1: Interested */}
                  <button
                    type="button"
                    onClick={() => handleUpdateLeadStatus(callerCardLead.id, 'INTERESTED', { note: 'Interested: Catalog requested' })}
                    disabled={isUpdatingStatus}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#F0FDF4',
                      border: '1.5px solid #86EFAC',
                      color: '#166534',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      textAlign: 'center',
                    }}
                  >
                    <CheckCircle size={13} style={{ color: '#16A34A' }} />
                    <span>Interested: Send Catalog</span>
                  </button>

                  {/* Option 2: Qualified */}
                  <button
                    type="button"
                    onClick={() => handleUpdateLeadStatus(callerCardLead.id, 'QUALIFIED', { note: 'Requirement qualified by caller' })}
                    disabled={isUpdatingStatus}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#FEF3C7',
                      border: '1.5px solid #FCD34D',
                      color: '#92400E',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      textAlign: 'center',
                    }}
                  >
                    <Sparkles size={13} style={{ color: '#D97706' }} />
                    <span>Qualified: Active Need</span>
                  </button>

                  {/* Option 3: Call Back Later */}
                  <button
                    type="button"
                    onClick={() => {
                      const nextTime = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
                      handleUpdateLeadStatus(callerCardLead.id, 'FOLLOW_UP', { note: 'Callback scheduled for tomorrow', nextFollowUpAt: nextTime });
                    }}
                    disabled={isUpdatingStatus}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#EFF6FF',
                      border: '1.5px solid #93C5FD',
                      color: '#1E40AF',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      textAlign: 'center',
                    }}
                  >
                    <Clock size={13} style={{ color: '#2563EB' }} />
                    <span>Call Back Later</span>
                  </button>

                  {/* Option 4: Gatekeeper / Desk */}
                  <button
                    type="button"
                    onClick={() => handleUpdateLeadStatus(callerCardLead.id, 'CONTACTED', { note: 'Spoke to reception / gatekeeper' })}
                    disabled={isUpdatingStatus}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#F8FAFC',
                      border: '1.5px solid #CBD5E1',
                      color: '#334155',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      textAlign: 'center',
                    }}
                  >
                    <Building2 size={13} style={{ color: '#64748B' }} />
                    <span>Gatekeeper / Desk</span>
                  </button>

                  {/* Option 5: Disqualified / Not ICP */}
                  <button
                    type="button"
                    onClick={() => handleUpdateLeadStatus(callerCardLead.id, 'DISQUALIFIED', { disqualifiedReason: 'NOT_ICP', disqualifiedNote: 'Residential or Non-ICP' })}
                    disabled={isUpdatingStatus}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#FEF2F2',
                      border: '1.5px solid #FCA5A5',
                      color: '#991B1B',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      textAlign: 'center',
                    }}
                  >
                    <XCircle size={13} style={{ color: '#DC2626' }} />
                    <span>Not ICP / Disqualified</span>
                  </button>

                  {/* Option 6: Convert to Enquiry */}
                  {callerCardLead.convertedEnquiry ? (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: '#F1F5F9',
                        border: '1.5px solid #94A3B8',
                        color: '#1E293B',
                        fontSize: 11.5,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        textAlign: 'center',
                      }}
                    >
                      <CheckCircle size={13} style={{ color: '#0284C7' }} />
                      <span>Active #{callerCardLead.convertedEnquiry.enquiryNumber}</span>
                    </div>
                  ) : !effectiveIsAdmin ? (
                    // For Caller: if qualified, remove the convert to enquiry button. Till then, grey it out.
                    callerCardLead.status === 'QUALIFIED' ? null : (
                      <button
                        type="button"
                        disabled
                        style={{
                          padding: '10px 12px',
                          borderRadius: 8,
                          background: '#F1F5F9',
                          border: '1.5px solid #CBD5E1',
                          color: '#94A3B8',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          textAlign: 'center',
                        }}
                        title="Lead must be qualified before conversion"
                      >
                        <Plus size={13} />
                        <span>Requires Qualification</span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => convertToEnquiry(callerCardLead.id)}
                      disabled={convertingId === callerCardLead.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: '#FF7700',
                        border: 'none',
                        color: '#FFFFFF',
                        fontSize: 11.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        textAlign: 'center',
                      }}
                    >
                      <Plus size={13} />
                      <span>{convertingId === callerCardLead.id ? 'Converting...' : 'Convert to Enquiry'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 5b. Call Details, Recordings & Transcripts (Only when calls exist) */}
            {renderCallHistorySection(callerCardLead.callSessions, callerCardLead.assignedTo?.name)}

            {/* 5c. Site Visits & Photos (Only when visits exist) */}
            {renderSiteVisitsSection(callerCardLead.siteVisits, callerCardLead.assignedTo?.name)}

            {/* 6. Navigation Footer (Cycle through Queue) */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #F0ECE4', paddingTop: 14 }}>
              <button
                type="button"
                onClick={() => {
                  const idx = displayedLeads.findIndex(l => l.id === callerCardLead.id);
                  if (idx > 0) setCallerCardLead(displayedLeads[idx - 1]);
                }}
                disabled={displayedLeads.findIndex(l => l.id === callerCardLead.id) <= 0}
                style={{
                  padding: '7px 14px',
                  borderRadius: 6,
                  background: '#FAF8F5',
                  border: '1px solid #DCD5C4',
                  color: '#333333',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <span>Previous Lead</span>
              </button>

              <span style={{ fontSize: 11, color: '#8B8778', fontWeight: 600 }}>
                Lead {displayedLeads.findIndex(l => l.id === callerCardLead.id) + 1} of {displayedLeads.length}
              </span>

              <button
                type="button"
                onClick={() => {
                  const idx = displayedLeads.findIndex(l => l.id === callerCardLead.id);
                  if (idx < displayedLeads.length - 1) setCallerCardLead(displayedLeads[idx + 1]);
                }}
                disabled={displayedLeads.findIndex(l => l.id === callerCardLead.id) >= displayedLeads.length - 1}
                style={{
                  padding: '7px 14px',
                  borderRadius: 6,
                  background: '#000000',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <span>Next Lead</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {inspectLead && effectiveIsAdmin && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1200, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className={getLeadCardStatusClass(inspectLead.status)} style={{ background: '#FFFFFF', borderRadius: 14, maxWidth: 960, width: '100%', maxHeight: '92vh', overflowY: 'auto', border: '1.5px solid #E5DFD3', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', padding: 24 }}>
            {/* Header */}
            <div className={getLeadCardHeaderClass(inspectLead.status)} style={{ borderRadius: 10, padding: 14, marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h2 style={{ fontSize: 20, fontWeight: 800, color: '#000000', margin: 0 }}>{inspectLead.companyName}</h2>
                    <span className="cd-st cd-st-done">Tier {inspectLead.leadTier}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, background: '#F4F1EC', color: '#555555', padding: '2px 8px', borderRadius: 5 }}>
                      {inspectLead.qualityScore} pts
                    </span>
                    {inspectLead.segment && SEGMENT_DEFINITIONS[inspectLead.segment] && (
                      <span style={{ fontSize: 11, fontWeight: 700, background: '#EFF6FF', color: '#1E40AF', padding: '2px 8px', borderRadius: 5 }}>
                        {SEGMENT_DEFINITIONS[inspectLead.segment].shortLabel}
                      </span>
                    )}
                  </div>
                  {inspectLead.socialLinks?.legalEntityName && inspectLead.socialLinks.legalEntityName !== inspectLead.companyName && (
                    <div style={{ fontSize: 12, fontWeight: 600, color: '#666666', marginTop: 2 }}>
                      Legal Registered Name: {inspectLead.socialLinks.legalEntityName}
                    </div>
                  )}
                  <div style={{ fontSize: 11.5, color: '#8B8778', marginTop: 3, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'monospace' }}>{inspectLead.leadCode}</span>
                    <span>·</span>
                    <span>{inspectLead.category.replace(/_/g, ' ')}</span>
                    <span>·</span>
                    <span>{inspectLead.city}</span>
                    <span>·</span>
                    <span style={{ fontWeight: 600, color: inspectLead.assignedTo ? '#000000' : '#8B8778', background: '#FAF8F5', border: '1px solid #E5DFD3', padding: '1px 7px', borderRadius: 4, fontSize: 10.5 }}>
                      {inspectLead.assignedTo
                        ? `Assigned: ${inspectLead.assignedTo.name} (${inspectLead.assignedTo.employeeCode})`
                        : 'Unassigned'}
                    </span>
                    {inspectLead.icpVerdictReason && (
                      <>
                        <span>·</span>
                        <span style={{ color: '#059669', fontWeight: 600 }}>{inspectLead.icpVerdictReason}</span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectLead(null)}
                  style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer', padding: 4 }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Quick Cross-Channel Links Strip */}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                {inspectLead.website && (
                  <a
                    href={inspectLead.website.startsWith('http') ? inspectLead.website : `https://${inspectLead.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 11, fontWeight: 600, color: '#333333', background: '#FAF8F5', border: '1px solid #DCD5C4', padding: '3px 9px', borderRadius: 6, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Globe size={11} /> Website
                  </a>
                )}
                {inspectLead.socialLinks?.linkedin && (
                  <a
                    href={inspectLead.socialLinks.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 11, fontWeight: 600, color: '#0A66C2', background: '#EFF6FF', border: '1px solid #BFDBFE', padding: '3px 9px', borderRadius: 6, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Globe size={11} /> LinkedIn Company
                  </a>
                )}
                {inspectLead.socialLinks?.socialProfiles?.instagram && (
                  <a
                    href={(inspectLead.socialLinks.socialProfiles.instagram as any).url || (inspectLead.socialLinks.socialProfiles.instagram as any)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 11, fontWeight: 600, color: '#BE185D', background: '#FDF2F8', border: '1px solid #FBCFE8', padding: '3px 9px', borderRadius: 6, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Globe size={11} /> Instagram
                  </a>
                )}
                {inspectLead.mapsUrl && (
                  <a
                    href={inspectLead.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 11, fontWeight: 600, color: '#16A34A', background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '3px 9px', borderRadius: 6, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <MapPin size={11} /> Google Maps
                  </a>
                )}
                {inspectLead.socialLinks?.mcaIntel?.sourceUrl && (
                  <a
                    href={inspectLead.socialLinks.mcaIntel.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: 11, fontWeight: 600, color: '#0369A1', background: '#F0F9FF', border: '1px solid #BAE6FD', padding: '3px 9px', borderRadius: 6, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <ExternalLink size={11} /> QuickCompany / MCA Registry
                  </a>
                )}
              </div>
            </div>

            {/* Comprehensive Intel Sections */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* SECTION 1: Commercial Sales Blueprint & Tailored Pitch Script */}
              <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, borderBottom: '1px solid #E5DFD3', paddingBottom: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Sparkles size={13} style={{ color: '#FF7700' }} />
                    COMMERCIAL SALES BLUEPRINT &amp; PITCH SCRIPT
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const pitch = inspectLead.socialLinks?.pitchHook || `Hello, sharing D'furn Modular Systems catalog for ${inspectLead.companyName}.`;
                      navigator.clipboard.writeText(pitch);
                      setCopiedPitchId(inspectLead.id);
                      toast.success('Pitch script copied to clipboard');
                      setTimeout(() => setCopiedPitchId(null), 2000);
                    }}
                    style={{ background: '#FFFFFF', border: '1px solid #DCD5C4', borderRadius: 5, padding: '3px 8px', fontSize: 11, fontWeight: 600, color: '#333333', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    {copiedPitchId === inspectLead.id ? <Check size={11} style={{ color: '#16A34A' }} /> : <Copy size={11} />}
                    <span>{copiedPitchId === inspectLead.id ? 'Copied' : 'Copy Pitch Script'}</span>
                  </button>
                </div>

                <div style={{ background: '#FFF7ED', border: '1px solid #FDBA74', borderRadius: 8, padding: 12, marginBottom: 10 }}>
                  <div style={{ fontSize: 12.5, color: '#9A3412', lineHeight: 1.5 }}>
                    {inspectLead.socialLinks?.pitchHook || (
                      <span>Pitch factory-direct linear workstations, acoustic scrum pods, and executive modular cabins tailored for their commercial premises.</span>
                    )}
                  </div>
                </div>

                {inspectLead.businessOverview && (
                  <div style={{ fontSize: 12, color: '#333333', lineHeight: 1.45, background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: 10 }}>
                    <span style={{ fontWeight: 700, color: '#111111', display: 'block', marginBottom: 2 }}>Company Profile:</span>
                    {inspectLead.businessOverview}
                  </div>
                )}
              </div>

              {/* SECTION 2: Complete Multi-Line Telephony & Email Directory */}
              <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, borderBottom: '1px solid #E5DFD3', paddingBottom: 6 }}>
                  MULTI-LINE TELEPHONY &amp; CONTACT DIRECTORY
                </div>

                {/* Phones Grid */}
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 6 }}>
                    Discovered Phone Lines:
                  </div>
                  {(inspectLead.socialLinks?.allLabeledPhones && inspectLead.socialLinks.allLabeledPhones.length > 0) ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                      {(() => {
                        const seenDigits = new Set<string>();
                        const uniquePhones = (inspectLead.socialLinks.allLabeledPhones || []).filter(p => {
                          const digits = decodeHtmlEntities(p.number).replace(/\D/g, '');
                          const key = digits.length >= 10 ? digits.slice(-10) : digits;
                          if (!key || seenDigits.has(key)) return false;
                          seenDigits.add(key);
                          return true;
                        });
                        return uniquePhones.map((p, idx) => {
                          const cleanP = decodeHtmlEntities(p.number).replace(/\D/g, '');
                          const cleanMain = decodeHtmlEntities(inspectLead.phone).replace(/\D/g, '');
                          const isMain = cleanP.length >= 10 && cleanMain.length >= 10
                            ? cleanP.slice(-10) === cleanMain.slice(-10)
                            : cleanP === cleanMain;
                          return (
                            <div
                              key={idx}
                              style={{
                                background: '#FFFFFF',
                                border: isMain ? '1.5px solid #FF7700' : '1px solid #E5DFD3',
                                borderRadius: 8,
                                padding: '8px 10px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                              }}
                            >
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <span style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 12.5, color: '#111111' }}>
                                    {formatPhoneForDisplay(p.number)}
                                  </span>
                                  {isMain && (
                                    <span style={{ fontSize: 9, fontWeight: 700, background: '#FF7700', color: '#FFFFFF', padding: '1px 5px', borderRadius: 3 }}>
                                      Primary
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 10.5, color: '#8B8778', marginTop: 2 }}>
                                  {p.label || 'Direct Commercial Line'}
                                </div>
                                <div style={{ fontSize: 9.5, color: '#0369A1', marginTop: 1 }}>
                                  Source: {p.source || 'Website Contact Section'}
                                </div>
                              </div>
                              <div className="le-table-phone-actions">
                                {!inspectLead.doNotCall && (
                                  <button
                                    type="button"
                                    className="le-table-btn-call"
                                    onClick={() => dispatchMobileCall(inspectLead, p.number)}
                                    title="Dial line via Mobile Phone"
                                  >
                                    <PhoneCall size={13} />
                                  </button>
                                )}
                                {!inspectLead.doNotCall && (
                                  <button
                                    type="button"
                                    className="le-table-btn-wa"
                                    onClick={() => openWhatsAppPitch(inspectLead, p.number)}
                                    title="Pitch line on WhatsApp"
                                  >
                                    <MessageCircle size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  ) : inspectLead.phone ? (
                    <div style={{ background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 13 }}>{formatPhoneForDisplay(inspectLead.phone)}</div>
                        <div style={{ fontSize: 10.5, color: '#8B8778' }}>Primary Line</div>
                      </div>
                      <div className="le-table-phone-actions">
                        <button type="button" className="le-table-btn-call" onClick={() => dispatchMobileCall(inspectLead, inspectLead.phone)} title="Dial line via Mobile Phone">
                          <PhoneCall size={13} />
                        </button>
                        <button type="button" className="le-table-btn-wa" onClick={() => openWhatsAppPitch(inspectLead, inspectLead.phone)} title="Pitch line on WhatsApp">
                          <MessageCircle size={13} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: '#8B8778', fontStyle: 'italic' }}>No phone numbers listed</div>
                  )}
                </div>

                {/* Emails Grid */}
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 6 }}>
                    Discovered Email Addresses:
                  </div>
                  {(inspectLead.socialLinks?.allEmails && inspectLead.socialLinks.allEmails.length > 0) ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                      {inspectLead.socialLinks.allEmails.map((em, idx) => (
                        <div key={idx} style={{ background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontWeight: 700, color: '#0369A1', fontSize: 12 }}>{em.email}</div>
                            <div style={{ fontSize: 10.5, color: '#8B8778', marginTop: 1 }}>{em.label || 'Corporate Correspondence'}</div>
                            <div style={{ fontSize: 9.5, color: '#64748B', marginTop: 1 }}>Source: {em.source || 'Website Contact Page'}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(em.email);
                              toast.success('Email copied to clipboard');
                            }}
                            style={{ background: '#FAF8F5', border: '1px solid #DCD5C4', borderRadius: 4, padding: '3px 8px', fontSize: 10, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                          >
                            <Copy size={9} /> Copy
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : inspectLead.email ? (
                    <div style={{ background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: 600, color: '#0369A1', fontSize: 12 }}>{inspectLead.email}</span>
                      <button type="button" onClick={() => { navigator.clipboard.writeText(inspectLead.email!); toast.success('Email copied'); }} style={{ background: '#FAF8F5', border: '1px solid #DCD5C4', borderRadius: 4, padding: '3px 8px', fontSize: 10, cursor: 'pointer' }}>
                        Copy
                      </button>
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: '#8B8778', fontStyle: 'italic' }}>No email addresses listed</div>
                  )}
                </div>
              </div>

              {/* SECTION 3: Corporate Governance & MCA21 / Zauba Statutory Intelligence */}
              <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, borderBottom: '1px solid #E5DFD3', paddingBottom: 6 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    CORPORATE GOVERNANCE &amp; MCA21 STATUTORY REGISTRY
                  </div>
                  {inspectLead.socialLinks?.mcaIntel?.sourceUrl && (
                    <a
                      href={inspectLead.socialLinks.mcaIntel.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 10.5, fontWeight: 600, color: '#0284C7', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                    >
                      View Zauba / MCA Record <ExternalLink size={10} />
                    </a>
                  )}
                </div>

                {/* Statutory 8-Metric Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, marginBottom: 12, fontSize: 11 }}>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>CIN</span>
                    <span style={{ fontWeight: 700, fontFamily: 'monospace', color: '#111111' }}>{inspectLead.socialLinks?.mcaIntel?.cin || 'Pending ROC'}</span>
                  </div>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>RoC Office</span>
                    <span style={{ fontWeight: 700, color: '#111111' }}>{inspectLead.socialLinks?.mcaIntel?.rocOffice || 'Ahmedabad'}</span>
                  </div>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>Company Age</span>
                    <span style={{ fontWeight: 700, color: '#111111' }}>{inspectLead.socialLinks?.mcaIntel?.companyAgeYears ? `${inspectLead.socialLinks.mcaIntel.companyAgeYears} Years Active` : 'Active'}</span>
                  </div>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>Incorporation Date</span>
                    <span style={{ fontWeight: 700, color: '#111111' }}>{inspectLead.socialLinks?.mcaIntel?.incorporationDate || 'Verified'}</span>
                  </div>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>Paid-Up Capital</span>
                    <span style={{ fontWeight: 700, color: '#111111' }}>{inspectLead.socialLinks?.mcaIntel?.paidUpCapital || 'N/A'}</span>
                  </div>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>Authorized Capital</span>
                    <span style={{ fontWeight: 700, color: '#111111' }}>{inspectLead.socialLinks?.mcaIntel?.authorizedCapital || 'N/A'}</span>
                  </div>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>Company Class</span>
                    <span style={{ fontWeight: 700, color: '#111111' }}>{inspectLead.socialLinks?.mcaIntel?.classOfCompany || 'Private Limited'}</span>
                  </div>
                  <div style={{ background: '#FFFFFF', padding: 8, borderRadius: 6, border: '1px solid #E5DFD3' }}>
                    <span style={{ color: '#8B8778', display: 'block', fontSize: 10 }}>Status</span>
                    <span style={{ fontWeight: 700, color: '#16A34A' }}>{inspectLead.socialLinks?.mcaIntel?.status || 'Active'}</span>
                  </div>
                </div>

                {/* Directors Roster Table */}
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 6 }}>
                    Board of Directors &amp; Key Personnel:
                  </div>
                  {inspectLead.socialLinks?.decisionMakers && inspectLead.socialLinks.decisionMakers.length > 0 ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                      {inspectLead.socialLinks.decisionMakers.map((dm, idx) => (
                        <div key={idx} style={{ background: '#FFFFFF', padding: 10, borderRadius: 8, border: '1px solid #E5DFD3' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontWeight: 500, color: '#111111', fontSize: 12.5 }}>{dm.name}</span>
                            {dm.din && (
                              <span style={{ fontSize: 9.5, fontFamily: 'monospace', background: '#F1F5F9', color: '#475569', padding: '1px 5px', borderRadius: 4 }}>
                                DIN {dm.din}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: '#8B8778', marginTop: 2 }}>
                            {dm.title || 'Director'} · MCA21 Registered
                          </div>
                          {dm.email && (
                            <div style={{ fontSize: 11, color: '#0369A1', marginTop: 3 }}>
                              {dm.email}
                            </div>
                          )}
                          <div style={{ fontSize: 9.5, color: '#16A34A', marginTop: 3, display: 'flex', alignItems: 'center', gap: 3 }}>
                            <CheckCircle size={9} /> Verified via MCA21 Director Master Data
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ background: '#FFFFFF', padding: 10, borderRadius: 8, border: '1px solid #E5DFD3', fontSize: 12 }}>
                      <span style={{ fontWeight: 500 }}>{inspectLead.primaryDecisionMaker?.name || inspectLead.contactPerson || 'Directors pending MCA verification'}</span>
                      {inspectLead.primaryDecisionMaker?.din && <span style={{ marginLeft: 8, fontFamily: 'monospace', color: '#8B8778' }}>DIN: {inspectLead.primaryDecisionMaker.din}</span>}
                    </div>
                  )}
                </div>
              </div>

              {/* SECTION 4: Facility Scale, Architecture & Notable Projects */}
              <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, borderBottom: '1px solid #E5DFD3', paddingBottom: 6 }}>
                  FACILITY SCALE &amp; VERIFIED CASE STUDIES
                </div>

                <div style={{ background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 8, padding: 12, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 13, color: '#111111', fontWeight: 600, lineHeight: 1.4 }}>
                    <Building2 size={15} style={{ color: '#FF7700', flexShrink: 0, marginTop: 2 }} />
                    <span>{inspectLead.scaleSummary || 'Scale specifications pending on-demand audit.'}</span>
                  </div>
                  {inspectLead.employeeCount && (
                    <div style={{ fontSize: 11.5, color: '#444444', marginTop: 6, display: 'flex', alignItems: 'center', gap: 5, paddingLeft: 21 }}>
                      <Users size={12} style={{ color: '#8B8778' }} />
                      <span>Workforce Scale: <strong>{inspectLead.employeeCount}</strong></span>
                    </div>
                  )}
                  {inspectLead.address && (
                    <div style={{ fontSize: 11.5, color: '#666666', marginTop: 4, display: 'flex', alignItems: 'flex-start', gap: 5, paddingLeft: 21 }}>
                      <MapPin size={12} style={{ color: '#8B8778', flexShrink: 0, marginTop: 2 }} />
                      <span>{inspectLead.address}</span>
                    </div>
                  )}
                </div>

                {/* All Notable Projects / Case Studies */}
                {inspectLead.notableProjects && inspectLead.notableProjects.length > 0 && (
                  <div>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 6 }}>
                      Verified Case Studies &amp; Scope ({inspectLead.notableProjects.length}):
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {inspectLead.notableProjects.map((p, i) => (
                        <div key={i} style={{ background: '#FFFFFF', border: '1px solid #BAE6FD', borderRadius: 6, padding: '6px 10px', fontSize: 11.5, color: '#0369A1' }}>
                          <span style={{ fontWeight: 700 }}>•</span> {p}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 5: Data Provenance & Verification Sources */}
              <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 10, borderBottom: '1px solid #E5DFD3', paddingBottom: 6 }}>
                  DATA PROVENANCE &amp; MULTI-TOUCH VERIFICATION SOURCES
                </div>

                {inspectLead.socialLinks?.dataSources ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, fontSize: 11 }}>
                    {Object.entries(inspectLead.socialLinks.dataSources).map(([key, val]) => (
                      <div key={key} style={{ background: '#FFFFFF', padding: '8px 10px', borderRadius: 6, border: '1px solid #E5DFD3' }}>
                        <span style={{ color: '#8B8778', fontWeight: 700, textTransform: 'uppercase', fontSize: 9.5, display: 'block' }}>
                          {key.replace(/_/g, ' ')} Source:
                        </span>
                        <span style={{ color: '#111111', fontWeight: 500, marginTop: 2, display: 'block' }}>
                          {val}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: '#8B8778', fontStyle: 'italic' }}>
                    Multi-touch verification completed across Google Maps, domain website crawl, and MCA21 director master data.
                  </div>
                )}

                {/* Audit Execution Steps */}
                {inspectLead.auditLog && inspectLead.auditLog.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 6 }}>
                      Execution Audit Trail:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {inspectLead.auditLog.map((log: any, lI: number) => {
                        const stepTitle = String(log?.step || log?.action || 'AUDIT_LOG').replace(/_/g, ' ');
                        let timeStr = '';
                        if (log?.timestamp) {
                          try {
                            timeStr = new Date(log.timestamp).toLocaleString('en-IN');
                          } catch {}
                        }
                        const detailsStr =
                          log?.details ||
                          log?.note ||
                          (log?.newStatus ? `Status transition: ${log.previousStatus || 'NEW'} -> ${log.newStatus}${log.changedBy ? ` (by ${log.changedBy})` : ''}` : '') ||
                          (typeof log === 'string' ? log : '');

                        return (
                          <div key={lI} style={{ background: '#FFFFFF', padding: '8px 10px', borderRadius: 6, border: '1px solid #E5DFD3', fontSize: 11 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3 }}>
                              <span style={{ fontWeight: 700, color: '#111111' }}>{stepTitle}</span>
                              {timeStr && <span style={{ fontSize: 9.5, color: '#8B8778' }}>{timeStr}</span>}
                            </div>
                            {detailsStr && (
                              <div style={{ color: '#444444', lineHeight: 1.4, whiteSpace: 'pre-wrap' }}>
                                {detailsStr}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 6: Call Details, Recordings & Transcripts (Only when calls exist) */}
              {renderCallHistorySection(inspectLead.callSessions, inspectLead.assignedTo?.name)}

              {/* SECTION 7: Site Visits & Field Photos (Only when visits exist) */}
              {renderSiteVisitsSection(inspectLead.siteVisits, inspectLead.assignedTo?.name)}

            </div>

            {/* Modal Footer */}
            <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid #F0ECE4', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 11, color: '#8B8778' }}>
                Account ID: <span style={{ fontFamily: 'monospace' }}>{inspectLead.id}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {inspectLead.phone && !inspectLead.doNotCall && (
                  <button
                    type="button"
                    className="le-dial-btn"
                    onClick={() => dispatchMobileCall(inspectLead, inspectLead.phone)}
                    style={{ height: 36, padding: '0 16px', fontSize: 12.5 }}
                  >
                    <PhoneCall size={12} style={{ color: '#4ADE80' }} />
                    <span>Call Primary Handset</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectLead(null)}
                  style={{ padding: '8px 18px', borderRadius: 8, background: '#FAF8F5', border: '1px solid #DCD5C4', color: '#333333', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                >
                  Close Dossier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 11. LEAD GENERATION DRAWER (MODAL) */}
      {isGeneratorOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 14, maxWidth: 500, width: '100%', border: '1px solid #E5DFD3', boxShadow: '0 16px 48px rgba(0,0,0,0.25)', padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #F0ECE4', paddingBottom: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={16} style={{ color: '#FF7700' }} />
                <h3 style={{ fontSize: 16, fontWeight: 800, color: '#000000' }}>Launch Autonomous Lead Discovery</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsGeneratorOpen(false)}
                style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleStartDiscoveryJob}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                  Target Archetype / Category
                </label>
                <select
                  value={genCategory}
                  onChange={e => setGenCategory(e.target.value)}
                  style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 13, background: '#FFFFFF' }}
                >
                  {Object.entries(LEAD_CATEGORIES).map(([key, cat]) => (
                    <option key={key} value={key}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                  Target Ahmedabad Zone
                </label>
                <select
                  value={genZone}
                  onChange={e => setGenZone(e.target.value)}
                  style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 13, background: '#FFFFFF' }}
                >
                  {ZONES.map(z => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                  Batch Target Limit (10 - 300)
                </label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={genTargetLimit}
                  onChange={e => setGenTargetLimit(Number(e.target.value))}
                  style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 13 }}
                />
              </div>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                  Assign Leads Directly to Rep
                </label>
                <select
                  value={genAssignedToId}
                  onChange={e => setGenAssignedToId(e.target.value)}
                  style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 13, background: '#FFFFFF' }}
                >
                  <option value="">Unassigned (General Queue)</option>
                  {salespersons.map(sp => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} ({sp.employeeCode})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setIsGeneratorOpen(false)}
                  style={{ padding: '8px 14px', borderRadius: 8, background: '#FAF8F5', border: '1px solid #DCD5C4', color: '#555555', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isStartingJob}
                  className="le-btn-primary"
                >
                  <Play size={13} />
                  <span>{isStartingJob ? 'Launching...' : 'Start Sweep'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 12. TELEPHONY HANDSET CONFIG MODAL */}
      {isHandsetModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 14, maxWidth: 480, width: '100%', border: '1px solid #E5DFD3', boxShadow: '0 16px 48px rgba(0,0,0,0.25)', padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #F0ECE4', paddingBottom: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Smartphone size={16} style={{ color: '#16A34A' }} />
                <h3 style={{ fontSize: 16, fontWeight: 800, color: '#000000' }}>Pair Company Mobile Handset</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsHandsetModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ fontSize: 12, color: '#555555', lineHeight: 1.4, marginBottom: 14 }}>
              Configure your Android handset via <strong>D'furn Dialer & Sync Webhook</strong>. 1-click calls from your browser trigger your phone to dial automatically via SIM.
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                Device Display Name
              </label>
              <input
                type="text"
                value={handsetFormDevice}
                onChange={e => setHandsetFormDevice(e.target.value)}
                placeholder="e.g. Samsung Galaxy A15 (SIM 1)"
                style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 13 }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#555555', textTransform: 'uppercase', marginBottom: 4 }}>
                D'furn Dialer & Sync Webhook URL
              </label>
              <input
                type="url"
                value={handsetFormUrl}
                onChange={e => setHandsetFormUrl(e.target.value)}
                placeholder="http://192.168.1.125:8080/dial or webhook URL"
                style={{ width: '100%', height: 36, padding: '0 10px', borderRadius: 8, border: '1px solid #DCD5C4', fontSize: 12, fontFamily: 'monospace' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button
                type="button"
                onClick={async () => {
                  if (!handsetFormUrl) return toast.error('Enter a webhook URL first');
                  toast.info('Sending test signal to handset...');
                  try {
                    const res = await fetch('/api/telephony/rep-config', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'test-ring', telephonyWebhookUrl: handsetFormUrl.trim() }),
                    });
                    if (res.ok) toast.success('Test signal sent to phone!');
                    else toast.error('Could not reach phone');
                  } catch {
                    toast.error('Test error');
                  }
                }}
                style={{ padding: '6px 12px', borderRadius: 6, background: '#FAF8F5', border: '1px solid #DCD5C4', color: '#555555', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                Test Ring
              </button>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setIsHandsetModalOpen(false)}
                  style={{ padding: '6px 14px', borderRadius: 6, background: '#FAF8F5', border: '1px solid #DCD5C4', color: '#555555', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setIsSavingHandset(true);
                    try {
                      const res = await fetch('/api/telephony/rep-config', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          telephonyEnabled: true,
                          telephonyWebhookUrl: handsetFormUrl.trim(),
                          telephonyDeviceName: handsetFormDevice.trim() || 'Company Mobile',
                        }),
                      });
                      if (res.ok) {
                        toast.success('Handset configuration saved.');
                        fetchTelephonyConfig();
                        setIsHandsetModalOpen(false);
                      }
                    } catch {
                      toast.error('Save error');
                    } finally {
                      setIsSavingHandset(false);
                    }
                  }}
                  disabled={isSavingHandset}
                  style={{ padding: '6px 16px', borderRadius: 6, background: '#000000', color: '#FFFFFF', fontSize: 12.5, fontWeight: 700, border: 'none', cursor: 'pointer' }}
                >
                  {isSavingHandset ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 13. AI QUALIFIER MODAL */}
      {isAiModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 14, maxWidth: 520, width: '100%', border: '1px solid #E5DFD3', boxShadow: '0 16px 48px rgba(0,0,0,0.25)', padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #F0ECE4', paddingBottom: 10, marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sparkles size={16} style={{ color: '#7C3AED' }} />
                <h3 style={{ fontSize: 16, fontWeight: 800, color: '#000000' }}>Antigravity AI Lead Qualification</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAiModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ fontSize: 12.5, color: '#333333', lineHeight: 1.5, marginBottom: 14 }}>
              Execute autonomous cognitive analysis on pending accounts. Antigravity AI inspects websites, verified social channels, Zauba/MCA statutory records, and extracts decision maker rosters.
            </div>

            <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: 12, marginBottom: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#7C3AED', textTransform: 'uppercase', marginBottom: 4 }}>
                Ready to optimize
              </div>
              <div style={{ fontSize: 12, color: '#555555' }}>
                {kpiStats.pendingAiAuditCount} unverified leads awaiting cognitive analysis in the database.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                onClick={() => {
                  const prompt = `Antigravity, execute autonomous AI lead qualification on all pending leads in the database using dfurn-lead-scout. Inspect their corporate websites, extract decision makers, check MCA statutory records, and update their scale and notable projects.`;
                  navigator.clipboard.writeText(prompt);
                  setCopiedAiPrompt(true);
                  toast.success('Prompt copied to clipboard!');
                  setTimeout(() => setCopiedAiPrompt(false), 2000);
                }}
                style={{ padding: '8px 16px', borderRadius: 8, background: '#7C3AED', color: '#FFFFFF', fontSize: 12.5, fontWeight: 700, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {copiedAiPrompt ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedAiPrompt ? 'Copied Prompt!' : 'Copy AI Prompt'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAiModalOpen(false)}
                style={{ padding: '8px 14px', borderRadius: 8, background: '#FAF8F5', border: '1px solid #DCD5C4', color: '#555555', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 14. LEAD ANALYST PERFORMANCE & CALLING LOGS MODAL (ADMIN ONLY) */}
      {isAnalystModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#FFFFFF', borderRadius: 14, maxWidth: 940, width: '100%', maxHeight: '90vh', overflowY: 'auto', border: '1px solid #E5DFD3', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', padding: 24 }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #F0ECE4', paddingBottom: 14, marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: '#FFF7ED', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Headphones size={20} style={{ color: '#FF7700' }} />
                </div>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 800, color: '#000000', margin: 0 }}>
                    Lead Analyst Calling Activity &amp; Performance
                  </h3>
                  <div style={{ fontSize: 12, color: '#8B8778', marginTop: 2 }}>
                    Comprehensive telecaller metrics, talk time volume, and live call session audit
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  onClick={fetchAnalystMetrics}
                  disabled={isLoadingAnalystMetrics}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 12px',
                    borderRadius: 6,
                    background: '#FAF8F5',
                    border: '1px solid #DCD5C4',
                    color: '#333333',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                  title="Refresh telephony metrics"
                >
                  <RefreshCw size={12} className={isLoadingAnalystMetrics ? 'animate-spin' : ''} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAnalystModalOpen(false)}
                  style={{ background: 'none', border: 'none', color: '#8B8778', cursor: 'pointer', padding: 4 }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {isLoadingAnalystMetrics && !analystMetrics ? (
              <div style={{ padding: '60px 20px', textAlign: 'center', color: '#8B8778', fontSize: 13 }}>
                <RefreshCw size={24} className="animate-spin text-[#FF7700]" style={{ margin: '0 auto 10px' }} />
                Loading analyst calling records and telephony sessions...
              </div>
            ) : (
              <div>
                {/* 4 Summary Stat Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, marginBottom: 20 }}>
                  <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: '12px 16px' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      TOTAL CALLS LOGGED
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#000000', marginTop: 4 }}>
                      {analystMetrics?.summary?.totalCalls || 0}
                    </div>
                    <div style={{ fontSize: 11, color: '#8B8778', marginTop: 2 }}>
                      {analystMetrics?.summary?.connectedCalls || 0} connected · {analystMetrics?.summary?.missedCalls || 0} missed
                    </div>
                  </div>

                  <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: '12px 16px' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#16A34A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      TOTAL TALK TIME
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#16A34A', marginTop: 4 }}>
                      {analystMetrics?.summary?.formattedTotalDuration || '0s'}
                    </div>
                    <div style={{ fontSize: 11, color: '#8B8778', marginTop: 2 }}>
                      {analystMetrics?.summary?.recordingsCount || 0} audio · {analystMetrics?.summary?.transcribedCount || 0} transcripts
                    </div>
                  </div>

                  <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: '12px 16px' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#FF7700', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      CALLS DIALED TODAY
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#FF7700', marginTop: 4 }}>
                      {analystMetrics?.summary?.callsToday || 0}
                    </div>
                    <div style={{ fontSize: 11, color: '#8B8778', marginTop: 2 }}>
                      Active daily outreach
                    </div>
                  </div>

                  <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: '12px 16px' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#0284C7', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      ACTIVE ANALYSTS
                    </div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: '#0284C7', marginTop: 4 }}>
                      {analystMetrics?.analysts?.length || 0}
                    </div>
                    <div style={{ fontSize: 11, color: '#8B8778', marginTop: 2 }}>
                      {analystMetrics?.summary?.totalAssignedLeads || 0} assigned leads
                    </div>
                  </div>
                </div>

                {/* Toggle Filter Bar (Full Card Space for Selected Option) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid #E5DFD3' }}>
                  {[
                    { key: 'calls' as const, label: 'Calls & Recordings', count: analystMetrics?.recentCalls?.length || 0, icon: <PhoneCall size={13} /> },
                    { key: 'siteVisits' as const, label: 'Site Visits & Photos', count: analystMetrics?.siteVisits?.length || 0, icon: <Eye size={13} /> },
                    { key: 'analysts' as const, label: 'Analyst Performance', count: analystMetrics?.analysts?.length || 0, icon: <Users size={13} /> },
                    { key: 'locations' as const, label: 'Location & Zones', count: analystMetrics?.locationBreakdown?.length || 0, icon: <MapPin size={13} /> },
                    { key: 'outcomes' as const, label: 'Outcomes & Pipeline', count: analystMetrics?.outcomeBreakdown?.length || 0, icon: <CheckCircle size={13} /> },
                    { key: 'categories' as const, label: 'Categories', count: analystMetrics?.categoryBreakdown?.length || 0, icon: <Building2 size={13} /> },
                  ].map(tab => {
                    const isActive = analystActiveTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setAnalystActiveTab(tab.key)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '7px 13px',
                          borderRadius: 20,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          border: isActive ? '1.5px solid #000000' : '1px solid #DCD5C4',
                          background: isActive ? '#000000' : '#FAF8F5',
                          color: isActive ? '#FFFFFF' : '#333333',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <span style={{ color: isActive ? '#FF7700' : '#8B8778', display: 'inline-flex', alignItems: 'center' }}>{tab.icon}</span>
                        <span>{tab.label}</span>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 800,
                            padding: '1px 6px',
                            borderRadius: 10,
                            background: isActive ? '#FF7700' : '#FFFFFF',
                            color: isActive ? '#FFFFFF' : '#555555',
                            border: isActive ? 'none' : '1px solid #E5DFD3',
                          }}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Full-Width Content for Selected Toggle Option */}
                {analystActiveTab === 'analysts' && (
                  <div>
                    {(!analystMetrics?.analysts || analystMetrics.analysts.length === 0) ? (
                      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '28px 16px', textAlign: 'center', color: '#8B8778', fontSize: 12 }}>
                        No analyst calling sessions or assigned leads yet.
                      </div>
                    ) : (
                      <div style={{ border: '1px solid #E5DFD3', borderRadius: 10, overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead>
                            <tr style={{ background: '#FAF8F5', borderBottom: '1px solid #E5DFD3', textAlign: 'left', color: '#8B8778', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                              <th style={{ padding: '10px 12px' }}>Analyst</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Assigned Leads</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Today / Total Calls</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Connect Rate</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Audio / Transcripts</th>
                              <th style={{ padding: '10px 12px', textAlign: 'right' }}>Talk Time / Avg</th>
                              <th style={{ padding: '10px 12px' }}>Top Zones</th>
                            </tr>
                          </thead>
                          <tbody>
                            {analystMetrics.analysts.map((a: any) => (
                              <tr key={a.userId} style={{ borderBottom: '1px solid #F0ECE4' }}>
                                <td style={{ padding: '10px 12px', fontWeight: 700, color: '#000000' }}>
                                  <div>{a.name}</div>
                                  <div style={{ fontSize: 10.5, color: '#8B8778', fontWeight: 500 }}>
                                    @{a.username} · {String(a.role || '').replace(/_/g, ' ')}
                                  </div>
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                                  <div style={{ fontWeight: 800, color: '#000000' }}>{a.assignedLeadsCount || 0}</div>
                                  <div style={{ fontSize: 10, color: '#16A34A', fontWeight: 600 }}>
                                    {a.qualifiedCount || 0} qual · {a.convertedCount || 0} conv
                                  </div>
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700 }}>
                                  <span style={{ color: a.callsToday > 0 ? '#FF7700' : '#8B8778' }}>{a.callsToday}</span>
                                  <span style={{ color: '#8B8778' }}> / </span>
                                  <span style={{ color: '#000000' }}>{a.totalCalls}</span>
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center', fontFamily: 'monospace', fontWeight: 700, color: '#333333' }}>
                                  {a.connectRate || 0}%
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center', fontFamily: 'monospace', fontSize: 11.5, color: '#333333' }}>
                                  {a.recordingsCount || 0} / {a.transcribedCount || 0}
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'monospace' }}>
                                  <div style={{ fontWeight: 700, color: '#16A34A' }}>{a.formattedTotalTime}</div>
                                  <div style={{ fontSize: 10, color: '#8B8778' }}>avg {a.avgDuration}</div>
                                </td>
                                <td style={{ padding: '10px 12px' }}>
                                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                    {(a.topZones || []).length > 0 ? (
                                      a.topZones.slice(0, 3).map((z: any) => (
                                        <span key={z.zone} style={{ fontSize: 10, background: '#FAF8F5', border: '1px solid #E5DFD3', color: '#333333', padding: '1px 6px', borderRadius: 4 }}>
                                          {z.zone} ({z.count})
                                        </span>
                                      ))
                                    ) : (
                                      <span style={{ fontSize: 10.5, color: '#8B8778' }}>-</span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {analystActiveTab === 'locations' && (
                  <div>
                    {(!analystMetrics?.locationBreakdown || analystMetrics.locationBreakdown.length === 0) ? (
                      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '28px 16px', textAlign: 'center', color: '#8B8778', fontSize: 12 }}>
                        No location or zone records found.
                      </div>
                    ) : (
                      <div style={{ border: '1px solid #E5DFD3', borderRadius: 10, overflowX: 'auto', maxHeight: 420, overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead>
                            <tr style={{ background: '#FAF8F5', borderBottom: '1px solid #E5DFD3', textAlign: 'left', color: '#8B8778', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.04em', position: 'sticky', top: 0 }}>
                              <th style={{ padding: '10px 12px' }}>Zone / City</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Leads</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Calls Dialed</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Connected</th>
                              <th style={{ padding: '10px 12px', textAlign: 'right' }}>Talk Time</th>
                              <th style={{ padding: '10px 12px' }}>Sample Addresses</th>
                            </tr>
                          </thead>
                          <tbody>
                            {analystMetrics.locationBreakdown.map((loc: any, idx: number) => (
                              <tr key={idx} style={{ borderBottom: '1px solid #F0ECE4' }}>
                                <td style={{ padding: '10px 12px' }}>
                                  <div style={{ fontWeight: 700, color: '#000000' }}>{loc.zone}</div>
                                  <div style={{ fontSize: 10.5, color: '#8B8778' }}>{loc.city}</div>
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#000000' }}>
                                  {loc.leadsCount}
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#FF7700' }}>
                                  {loc.callsCount}
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#16A34A' }}>
                                  {loc.connectedCalls}
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 600, color: '#333333' }}>
                                  {loc.formattedTalkTime}
                                </td>
                                <td style={{ padding: '10px 12px', fontSize: 11, color: '#555555', maxWidth: 280 }}>
                                  {(loc.sampleAddresses || []).length > 0 ? loc.sampleAddresses[0] : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {analystActiveTab === 'calls' && (
                  <div>
                    {(!analystMetrics?.recentCalls || analystMetrics.recentCalls.length === 0) ? (
                      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '28px 16px', textAlign: 'center', color: '#8B8778', fontSize: 12 }}>
                        No calls logged yet in the system.
                      </div>
                    ) : (
                      <div style={{ border: '1px solid #E5DFD3', borderRadius: 10, overflow: 'hidden', maxHeight: 430, overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                          <thead>
                            <tr style={{ background: '#FAF8F5', borderBottom: '1px solid #E5DFD3', textAlign: 'left', color: '#8B8778', fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.04em', position: 'sticky', top: 0, zIndex: 1 }}>
                              <th style={{ padding: '10px 12px' }}>Date &amp; Time</th>
                              <th style={{ padding: '10px 12px' }}>Analyst</th>
                              <th style={{ padding: '10px 12px' }}>Company &amp; Location</th>
                              <th style={{ padding: '10px 12px' }}>Phone</th>
                              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Recorded</th>
                              <th style={{ padding: '10px 12px' }}>Duration</th>
                              <th style={{ padding: '10px 12px', textAlign: 'right' }}>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {analystMetrics.recentCalls.map((c: any) => {
                              const isCompleted = c.status === 'ENDED' || c.status === 'COMPLETED';
                              const isFailed = c.status === 'FAILED';
                              const isCallExpanded = expandedAnalystCallId === c.id;
                              const hasDetails = Boolean(c.recordingUrl || c.transcription || c.aiSummary || c.quickNotes);
                              const latestDur = c.latestLeadDurationFormatted || c.durationFormatted || '0s';
                              const latestSec = typeof c.latestLeadDurationSeconds === 'number' ? c.latestLeadDurationSeconds : (c.durationSeconds || 0);
                              return (
                                <React.Fragment key={c.id}>
                                  <tr
                                    onClick={() => hasDetails && setExpandedAnalystCallId(isCallExpanded ? null : c.id)}
                                    style={{ borderBottom: '1px solid #F0ECE4', cursor: hasDetails ? 'pointer' : 'default', background: isCallExpanded ? '#FAF8F5' : '#FFFFFF' }}
                                  >
                                    <td style={{ padding: '9px 12px', color: '#8B8778', fontSize: 11, whiteSpace: 'nowrap' }}>
                                      {new Date(c.connectedAt || c.createdAt).toLocaleString('en-IN', {
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}
                                    </td>
                                    <td style={{ padding: '9px 12px', fontWeight: 600, color: '#222222' }}>
                                      {c.callerName}
                                    </td>
                                    <td style={{ padding: '9px 12px' }}>
                                      <div style={{ fontWeight: 600, color: '#111111' }}>{c.companyName}</div>
                                      <div style={{ fontSize: 10, color: '#8B8778' }}>
                                        {c.leadCode ? `${c.leadCode} ` : ''}
                                        {(c.zone || c.city) ? `· ${[c.zone, c.city].filter(Boolean).join(', ')}` : ''}
                                        {c.assignedToName ? ` · Assigned: ${c.assignedToName}` : ''}
                                      </div>
                                    </td>
                                    <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: 11.5, color: '#444444', whiteSpace: 'nowrap' }}>
                                      {formatPhoneForDisplay(c.phoneNumber)}
                                    </td>
                                    <td style={{ padding: '9px 12px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                                      {c.recordingUrl ? (
                                        <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: '#FFF7ED', color: '#FF7700', border: '1px solid #FDBA74' }}>
                                          Yes
                                        </span>
                                      ) : (
                                        <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 4, background: '#FAF8F5', color: '#8B8778', border: '1px solid #E5DFD3' }}>
                                          No
                                        </span>
                                      )}
                                    </td>
                                    <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontWeight: 700, color: latestSec > 0 ? '#16A34A' : '#8B8778', whiteSpace: 'nowrap' }}>
                                      {latestDur}
                                    </td>
                                    <td style={{ padding: '9px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                                      <span
                                        style={{
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          padding: '2px 8px',
                                          borderRadius: 4,
                                          background: isCompleted ? '#F0FDF4' : isFailed ? '#FEF2F2' : '#FFF7ED',
                                          color: isCompleted ? '#166534' : isFailed ? '#991B1B' : '#C2410C',
                                          border: isCompleted ? '1px solid #BBF7D0' : isFailed ? '1px solid #FECACA' : '1px solid #FFEDD5',
                                        }}
                                      >
                                        {String(c.outcome || c.status).replace(/_/g, ' ')}
                                      </span>
                                    </td>
                                  </tr>
                                  {isCallExpanded && hasDetails && (
                                    <tr style={{ background: '#FAF8F5', borderBottom: '1px solid #E5DFD3' }}>
                                      <td colSpan={7} style={{ padding: '10px 14px' }}>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                          {c.recordingUrl && (
                                            <div style={{ background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 6, padding: '6px 10px' }}>
                                              <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 4 }}>
                                                Call Recording
                                              </div>
                                              <audio controls preload="none" src={c.recordingUrl} style={{ width: '100%', height: 32 }} />
                                            </div>
                                          )}
                                          {c.transcription && (
                                            <div style={{ background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 6, padding: '8px 10px' }}>
                                              <div style={{ fontSize: 9.5, fontWeight: 700, color: '#8B8778', textTransform: 'uppercase', marginBottom: 2 }}>
                                                Call Audio Transcript
                                              </div>
                                              <div style={{ fontSize: 11.5, color: '#333333', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
                                                {c.transcription}
                                              </div>
                                            </div>
                                          )}
                                          {(c.aiSummary || c.quickNotes) && (
                                            <div style={{ fontSize: 11.5, color: '#333333' }}>
                                              {c.aiSummary && (
                                                <div>
                                                  <strong>AI Summary:</strong> {c.aiSummary}
                                                </div>
                                              )}
                                              {c.quickNotes && c.quickNotes !== c.aiSummary && (
                                                <div style={{ marginTop: 2 }}>
                                                  <strong>Notes:</strong> {c.quickNotes}
                                                </div>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {analystActiveTab === 'siteVisits' && (
                  <div>
                    {(!analystMetrics?.siteVisits || analystMetrics.siteVisits.length === 0) ? (
                      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '28px 16px', textAlign: 'center', color: '#8B8778', fontSize: 12 }}>
                        No site visits or field inspection photos logged yet.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 440, overflowY: 'auto' }}>
                        {analystMetrics.siteVisits.map((v: any) => (
                          <div key={v.id} style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 10, padding: '12px 14px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 800, fontSize: 13.5, color: '#000000' }}>{v.companyName}</span>
                                <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#8B8778' }}>{v.visitCode}</span>
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: '2px 7px',
                                    borderRadius: 4,
                                    background: v.status === 'COMPLETED' ? '#DCFCE7' : v.status === 'IN_PROGRESS' ? '#FFF7ED' : '#FFFFFF',
                                    color: v.status === 'COMPLETED' ? '#166534' : v.status === 'IN_PROGRESS' ? '#C2410C' : '#333333',
                                    border: '1px solid #E5DFD3',
                                  }}
                                >
                                  {v.status}
                                </span>
                                {v.isGeofenceVerified && (
                                  <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: '#E8F7EE', color: '#1E7E44' }}>
                                    GPS Verified
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: 11, color: '#555555' }}>
                                <strong>{v.repName}</strong> · {new Date(v.checkedInAt || v.scheduledAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>

                            <div style={{ fontSize: 11.5, color: '#555555', marginBottom: 6, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                              {v.checkInAddress && (
                                <span>
                                  <strong style={{ color: '#000000' }}>Address:</strong> {v.checkInAddress}
                                </span>
                              )}
                              <span>
                                <strong style={{ color: '#000000' }}>Readiness:</strong> {v.propertyType || 'Commercial'} ({v.siteReadiness || 'Pending'})
                              </span>
                              {v.metContactName && (
                                <span>
                                  <strong style={{ color: '#000000' }}>Met:</strong> {v.metContactName} {v.metContactRole ? `(${v.metContactRole})` : ''}
                                </span>
                              )}
                            </div>

                            {v.visitNotes && (
                              <div style={{ fontSize: 11.5, color: '#333333', background: '#FFFFFF', border: '1px solid #E5DFD3', borderRadius: 6, padding: '6px 10px', marginBottom: 8 }}>
                                {v.visitNotes}
                              </div>
                            )}

                            {v.photos && v.photos.length > 0 ? (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
                                {v.photos.map((p: any) => (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() =>
                                      setLightboxPhoto({
                                        url: p.url,
                                        caption: p.caption || p.originalName || 'Site Inspection Photo',
                                        meta: `${v.companyName} · ${v.visitCode} · ${v.repName}`,
                                      })
                                    }
                                    style={{
                                      border: '1px solid #E5DFD3',
                                      borderRadius: 6,
                                      overflow: 'hidden',
                                      background: '#FFFFFF',
                                      padding: 0,
                                      cursor: 'pointer',
                                      textAlign: 'left',
                                    }}
                                    title="Click to enlarge photo"
                                  >
                                    <img
                                      src={p.url}
                                      alt={p.caption || 'Site Photo'}
                                      style={{ width: '100%', height: 90, objectFit: 'cover', display: 'block' }}
                                    />
                                    <div style={{ padding: '4px 6px', fontSize: 10, color: '#333333', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                      {p.caption || p.category || 'Site Photo'}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <div style={{ fontSize: 11, color: '#8B8778', fontStyle: 'italic' }}>
                                No photos attached to this visit yet.
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {analystActiveTab === 'outcomes' && (
                  <div>
                    {(!analystMetrics?.outcomeBreakdown || analystMetrics.outcomeBreakdown.length === 0) ? (
                      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '28px 16px', textAlign: 'center', color: '#8B8778', fontSize: 12 }}>
                        No call outcomes recorded yet.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                        {analystMetrics.outcomeBreakdown.map((item: any) => (
                          <div key={item.outcome} style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '12px 14px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, fontSize: 12 }}>
                              <span style={{ fontWeight: 700, color: '#000000' }}>{String(item.outcome).replace(/_/g, ' ')}</span>
                              <span style={{ fontWeight: 700, fontFamily: 'monospace', color: '#333333' }}>
                                {item.count} ({item.percentage}%)
                              </span>
                            </div>
                            <div style={{ width: '100%', height: 6, background: '#E5DFD3', borderRadius: 4, overflow: 'hidden' }}>
                              <div style={{ width: `${Math.min(100, item.percentage)}%`, height: '100%', background: '#FF7700', borderRadius: 4 }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {analystActiveTab === 'categories' && (
                  <div>
                    {(!analystMetrics?.categoryBreakdown || analystMetrics.categoryBreakdown.length === 0) ? (
                      <div style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '28px 16px', textAlign: 'center', color: '#8B8778', fontSize: 12 }}>
                        No category data available.
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                        {analystMetrics.categoryBreakdown.map((cat: any) => (
                          <div key={cat.category} style={{ background: '#FAF8F5', border: '1px solid #E5DFD3', borderRadius: 8, padding: '12px 14px' }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#000000', marginBottom: 6 }}>
                              {String(cat.category).replace(/_/g, ' ')}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#555555' }}>
                              Leads: <strong>{cat.leadsCount}</strong> · Calls: <strong>{cat.callsCount}</strong> · Connected: <strong style={{ color: '#16A34A' }}>{cat.connectedCalls}</strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Footer */}
            <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid #F0ECE4', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setIsAnalystModalOpen(false)}
                style={{ padding: '8px 18px', borderRadius: 8, background: '#000000', color: '#FFFFFF', fontSize: 12.5, fontWeight: 700, border: 'none', cursor: 'pointer' }}
              >
                Close Activity Log
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Site Photo Lightbox Modal */}
      {lightboxPhoto && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1500,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 12,
              maxWidth: 900,
              width: '100%',
              maxHeight: '92vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid #E5DFD3', background: '#FAF8F5' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#000000' }}>
                  {lightboxPhoto.caption || 'Site Inspection Photo'}
                </div>
                {lightboxPhoto.meta && (
                  <div style={{ fontSize: 11.5, color: '#8B8778', marginTop: 2 }}>
                    {lightboxPhoto.meta}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <a
                  href={lightboxPhoto.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 11.5, fontWeight: 700, color: '#FF7700', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <span>Open Original</span>
                  <ExternalLink size={12} />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(null)}
                  style={{ background: 'none', border: 'none', color: '#333333', cursor: 'pointer', padding: 4 }}
                >
                  <X size={20} />
                </button>
              </div>
            </div>
            <div style={{ background: '#000000', display: 'flex', alignItems: 'center', justifyContent: 'center', maxHeight: '78vh', overflow: 'auto' }}>
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.caption || 'Site Inspection Photo'}
                style={{ maxWidth: '100%', maxHeight: '76vh', objectFit: 'contain' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
