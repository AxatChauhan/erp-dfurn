'use client';

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  Filter,
  Globe,
  Headphones,
  Layers,
  List,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { LEAD_CATEGORIES, SEGMENT_DEFINITIONS, ZONES } from '@/lib/lead-engine/config';
import './lead-engine.css';
import '../clients/clients.css';
import '../enquiries/enquiries.css';
import LeadCallHistory from './components/LeadCallHistory';
import LeadSiteVisitsSection from './components/LeadSiteVisitsSection';
import {
  ActiveJob,
  LEAD_STATUS_TABS,
  LeadBatchSummary,
  LeadBatchViewState,
  LeadItem,
  LeadKpiSummary,
  LeadPaginationState,
  LeadSiteVisitPhoto,
  SalespersonOption,
  canConvertToEnquiry,
  formatPhoneForDisplay,
  formatOfficeSqFt,
  getAllNumbersForLead,
  getLeadContactChannels,
  getStatusBadge,
  getWhatsAppHref,
  isLeadAnalystRole,
  isManagerOrAdminRole,
} from './components/leadHelpers';
import {
  buildEffectivePermissionMap,
  hasPermission,
  type PermissionMap,
} from '@/lib/rbac/permissions';

const CallerCardModal = dynamic(() => import('./components/CallerCardModal'), { ssr: false });
const LeadIntelDossierModal = dynamic(() => import('./components/LeadIntelDossierModal'), { ssr: false });
const AnalystActivityModal = dynamic(() => import('./components/AnalystActivityModal'), { ssr: false });
const SalesTodayActivityModal = dynamic(() => import('./components/SalesTodayActivityModal'), { ssr: false });
const LeadGeneratorModal = dynamic(() => import('./components/LeadGeneratorModal'), { ssr: false });
const AdminNoteModal = dynamic(() => import('./components/AdminNoteModal'), { ssr: false });
const AiQualifierModal = dynamic(() => import('./components/AiQualifierModal'), { ssr: false });
const AddManualLeadModal = dynamic(() => import('./components/AddManualLeadModal'), { ssr: false });

interface LeadEngineClientProps {
  initialLeads: LeadItem[];
  initialPagination: LeadPaginationState;
  initialStatusTallies: Record<string, number>;
  initialKpis: LeadKpiSummary;
  initialActiveJob: ActiveJob | null;
  initialBatchView?: LeadBatchViewState | null;
  initialSalespersons: SalespersonOption[];
  initialUserRole: string;
  initialPermissions?: PermissionMap;
}

export default function LeadEngineClient({
  initialLeads,
  initialPagination,
  initialStatusTallies,
  initialKpis,
  initialActiveJob,
  initialBatchView,
  initialSalespersons,
  initialUserRole,
  initialPermissions,
}: LeadEngineClientProps) {
  const [leads, setLeads] = useState<LeadItem[]>(initialLeads);
  const [pagination, setPagination] = useState<LeadPaginationState>(initialPagination);
  const [statusTallies, setStatusTallies] = useState<Record<string, number>>(initialStatusTallies);
  const [kpiStats, setKpiStats] = useState<LeadKpiSummary>(initialKpis);
  const [activeJob, setActiveJob] = useState<ActiveJob | null>(initialActiveJob);
  const [salespersons, setSalespersons] = useState<SalespersonOption[]>(initialSalespersons);
  const [userRole] = useState<string>(initialUserRole || 'SALES');
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const permMap = useMemo(
    () => initialPermissions || buildEffectivePermissionMap(userRole),
    [initialPermissions, userRole]
  );
  const canViewTeamActivity = hasPermission(permMap, 'leads.teamActivity');
  const canViewTodayActivity = hasPermission(permMap, 'leads.todayActivity');
  const canEditLead = hasPermission(permMap, 'leads.edit');
  const canAddManual = hasPermission(permMap, 'leads.addManual');
  const canDiscover = hasPermission(permMap, 'leads.discover');
  const canAiQualifier = hasPermission(permMap, 'leads.aiQualifier');
  const canManagePriority = hasPermission(permMap, 'leads.managePriority');
  const canConvert = hasPermission(permMap, 'leads.convert');
  const canDeleteLead = hasPermission(permMap, 'leads.delete');

  const isSuperAdmin = userRole.toUpperCase() === 'SUPER_ADMIN';
  const isSalesRestricted = ['SALES', 'USER'].includes(userRole.toUpperCase());
  const canUseBatchView = !isSalesRestricted;
  const isManagerOrAdmin = isManagerOrAdminRole(userRole) || canManagePriority;
  const isAnalyst = isLeadAnalystRole(userRole);

  const handleOpenEnquiry = useCallback(
    (enquiryId: string) => {
      router.push(`/enquiries?open=${encodeURIComponent(enquiryId)}`);
    },
    [router]
  );

  // Active Filter & Pagination State
  const [selectedSegment, setSelectedSegment] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedTier, setSelectedTier] = useState<string>('ALL');
  const [selectedZone, setSelectedZone] = useState<string>('ALL');
  const [selectedSalesperson, setSelectedSalesperson] = useState<string>('');
  const [selectedStatusTab, setSelectedStatusTab] = useState<string>('ALL');
  const [corpItOnly, setCorpItOnly] = useState<boolean>(false);
  const [bossPriorityOnly, setBossPriorityOnly] = useState<boolean>(false);
  const [aiPendingOnly, setAiPendingOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'priority' | 'newest'>('priority');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [currentPage, setCurrentPage] = useState<number>(initialPagination.page || 1);

  // Batch View State (hidden for SALES / USER)
  const [viewMode, setViewMode] = useState<'list' | 'batch'>(
    canUseBatchView && initialBatchView ? 'batch' : 'list'
  );
  const [displayedViewMode, setDisplayedViewMode] = useState<'list' | 'batch'>(
    canUseBatchView && initialBatchView ? 'batch' : 'list'
  );
  const [batchView, setBatchView] = useState<LeadBatchViewState | null>(initialBatchView || null);
  const [batchPage, setBatchPage] = useState<number>(initialBatchView?.batchIndex || 1);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(
    initialBatchView?.currentBatch?.id || null
  );
  const [batchPickerOpen, setBatchPickerOpen] = useState(false);
  const [batchPickerSearch, setBatchPickerSearch] = useState('');
  const batchPickerRef = useRef<HTMLDivElement>(null);
  const [editingBatchName, setEditingBatchName] = useState(false);
  const [batchNameDraft, setBatchNameDraft] = useState('');
  const [batchAssignTarget, setBatchAssignTarget] = useState('');

  // Caller workspace sub-filter
  const [dialerFilterQueue, setDialerFilterQueue] = useState<'ALL' | 'TO_CALL' | 'WON'>('ALL');

  // Popovers
  const [openPopover, setOpenPopover] = useState<'zone' | 'sp' | 'sector' | 'category' | 'tier' | 'status' | null>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);

  // Row selection & expansion
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());
  const [bulkAssignTarget, setBulkAssignTarget] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hydratingLeadId, setHydratingLeadId] = useState<string | null>(null);
  const prefetchedDossiersRef = useRef<Set<string>>(new Set());
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Modals & Overlays
  const [callerCardLeadId, setCallerCardLeadId] = useState<string | null>(null);
  const [inspectLeadId, setInspectLeadId] = useState<string | null>(null);
  const [noteModalLead, setNoteModalLead] = useState<LeadItem | null>(null);
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [isStartingJob, setIsStartingJob] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isAnalystModalOpen, setIsAnalystModalOpen] = useState(false);
  const [isTodayActivityOpen, setIsTodayActivityOpen] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<LeadSiteVisitPhoto | null>(null);

  // Mutation blocking overlay state
  const [mutatingMessage, setMutatingMessage] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isFirstMountRef = useRef(true);

  const callerCardLead = useMemo(
    () => (callerCardLeadId ? leads.find((l) => l.id === callerCardLeadId) || null : null),
    [leads, callerCardLeadId]
  );

  const inspectLead = useMemo(
    () => (inspectLeadId ? leads.find((l) => l.id === inspectLeadId) || null : null),
    [leads, inspectLeadId]
  );

  const displayedLeads = useMemo(() => {
    if (isManagerOrAdmin) return leads;
    if (dialerFilterQueue === 'TO_CALL') {
      return leads.filter(
        (l) => !l.convertedEnquiry && l.status !== 'DISQUALIFIED' && l.status !== 'CONVERTED'
      );
    }
    if (dialerFilterQueue === 'WON') {
      return leads.filter((l) => Boolean(l.convertedEnquiry) || l.status === 'CONVERTED');
    }
    return leads;
  }, [leads, isManagerOrAdmin, dialerFilterQueue]);

  const toCallCount = useMemo(
    () =>
      leads.filter(
        (l) => !l.convertedEnquiry && l.status !== 'DISQUALIFIED' && l.status !== 'CONVERTED'
      ).length,
    [leads]
  );

  const wonCount = useMemo(
    () => leads.filter((l) => Boolean(l.convertedEnquiry) || l.status === 'CONVERTED').length,
    [leads]
  );

  const filterDirty =
    selectedSegment !== 'ALL' ||
    selectedCategory !== 'ALL' ||
    selectedTier !== 'ALL' ||
    selectedZone !== 'ALL' ||
    selectedStatusTab !== 'ALL' ||
    Boolean(selectedSalesperson) ||
    corpItOnly ||
    bossPriorityOnly ||
    aiPendingOnly ||
    Boolean(searchQuery.trim());

  // Close popovers on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Close topmost open overlay/popover on Escape
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (previewPhoto) {
        setPreviewPhoto(null);
      } else if (noteModalLead) {
        setNoteModalLead(null);
      } else if (isManualModalOpen) {
        setIsManualModalOpen(false);
      } else if (isGeneratorOpen) {
        setIsGeneratorOpen(false);
      } else if (isAiModalOpen) {
        setIsAiModalOpen(false);
      } else if (isAnalystModalOpen) {
        setIsAnalystModalOpen(false);
      } else if (isTodayActivityOpen) {
        setIsTodayActivityOpen(false);
      } else if (inspectLeadId) {
        setInspectLeadId(null);
      } else if (callerCardLeadId) {
        setCallerCardLeadId(null);
      } else if (batchPickerOpen) {
        setBatchPickerOpen(false);
      } else if (openPopover) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [
    previewPhoto,
    noteModalLead,
    isGeneratorOpen,
    isAiModalOpen,
    isAnalystModalOpen,
    isTodayActivityOpen,
    inspectLeadId,
    callerCardLeadId,
    batchPickerOpen,
    openPopover,
  ]);

  useEffect(() => {
    if (!batchPickerOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (batchPickerRef.current && !batchPickerRef.current.contains(e.target as Node)) {
        setBatchPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [batchPickerOpen]);

  const fetchLeads = useCallback(
    async (pageOverride?: number) => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedSegment !== 'ALL') params.set('segment', selectedSegment);
        if (selectedCategory !== 'ALL') params.set('category', selectedCategory);
        if (selectedTier !== 'ALL') params.set('tier', selectedTier);
        if (selectedZone !== 'ALL') params.set('zone', selectedZone);
        if (selectedSalesperson) params.set('assignedTo', selectedSalesperson);
        if (selectedStatusTab !== 'ALL') params.set('status', selectedStatusTab);
        if (corpItOnly) params.set('corpItOnly', 'true');
        if (bossPriorityOnly) params.set('bossPriorityOnly', 'true');
        if (aiPendingOnly) params.set('aiPendingOnly', 'true');
        if (sortBy === 'newest') params.set('sortBy', 'newest');
        if (deferredSearch.trim()) params.set('search', deferredSearch.trim());
        if (canUseBatchView && viewMode === 'batch') {
          params.set('viewMode', 'batch');
          if (selectedBatchId) {
            params.set('batchId', selectedBatchId);
          } else {
            params.set('batchPage', String(pageOverride ?? batchPage));
          }
        } else {
          params.set('page', String(pageOverride ?? currentPage));
        }

        const res = await fetch(`/api/lead-engine/leads?${params.toString()}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to fetch leads');
        }
        const data = await res.json();
        const nextLeads: LeadItem[] = data.leads || [];
        const nextViewMode: 'list' | 'batch' =
          canUseBatchView && viewMode === 'batch' ? 'batch' : 'list';
        setLeads(nextLeads);
        setDisplayedViewMode(nextViewMode);
        if (data.pagination) setPagination(data.pagination);
        if (data.statusTallies) setStatusTallies(data.statusTallies);
        if (data.kpis) setKpiStats(data.kpis);
        if (data.activeJob !== undefined) setActiveJob(data.activeJob);
        if (data.batchView !== undefined) {
          setBatchView(data.batchView);
          if (data.batchView?.batchIndex) {
            setBatchPage(data.batchView.batchIndex);
          }
          if (data.batchView?.currentBatch) {
            setBatchAssignTarget(data.batchView.currentBatch.assignedToId || '');
          }
        }
      } catch (err: any) {
        toast.error(err?.message || 'Error refreshing leads');
      } finally {
        setIsLoading(false);
      }
    },
    [
      selectedSegment,
      selectedCategory,
      selectedTier,
      selectedZone,
      selectedSalesperson,
      selectedStatusTab,
      corpItOnly,
      bossPriorityOnly,
      aiPendingOnly,
      sortBy,
      deferredSearch,
      currentPage,
      canUseBatchView,
      viewMode,
      batchPage,
      selectedBatchId,
    ]
  );

  // Skip initial mount fetch because SSR provided initial data
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    fetchLeads();
  }, [fetchLeads]);

  // Initial mount sidecar syncs (once only)
  useEffect(() => {
    if (isManagerOrAdmin && initialSalespersons.length === 0) {
      fetch('/api/salespersons')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.salespersons) setSalespersons(data.salespersons);
        })
        .catch(() => {});
    }
  }, [isManagerOrAdmin, initialSalespersons.length]);

  // Poll active discovery job if one is running
  const activeJobId = activeJob?.id;
  const activeJobStatus = activeJob?.status;
  useEffect(() => {
    if (!activeJobId || (activeJobStatus !== 'PENDING' && activeJobStatus !== 'PROCESSING')) {
      return;
    }
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/lead-engine/jobs/${activeJobId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.job) {
          setActiveJob(data.job);
          if (['COMPLETED', 'FAILED', 'ABORTED', 'INTERRUPTED'].includes(data.job.status)) {
            if (pollTimerRef.current) clearInterval(pollTimerRef.current);
            if (data.job.status === 'COMPLETED') {
              toast.success(
                `Sweep finished: ${data.job.commercialCount || 0} qualified leads added (${data.job.discardedCount || 0} filtered out).`
              );
            } else if (data.job.status === 'FAILED') {
              toast.error(data.job.errorMessage || 'Discovery sweep failed.');
            }
            fetchLeads(1);
          }
        }
      } catch {}
    }, 3000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [activeJobId, activeJobStatus, fetchLeads]);

  const hydrateLeadInState = useCallback((fullLead: LeadItem) => {
    setLeads((prev) =>
      prev.map((item) => (item.id === fullLead.id ? { ...item, ...fullLead } : item))
    );
  }, []);

  const fetchAndHydrateLead = useCallback(
    async (leadId: string, showRowLoader = false) => {
      if (prefetchedDossiersRef.current.has(leadId)) return;
      prefetchedDossiersRef.current.add(leadId);
      if (showRowLoader) setHydratingLeadId(leadId);
      try {
        const res = await fetch(`/api/lead-engine/leads/${leadId}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.lead) hydrateLeadInState(data.lead);
      } catch {
      } finally {
        if (showRowLoader) {
          setHydratingLeadId((prev) => (prev === leadId ? null : prev));
        }
      }
    },
    [hydrateLeadInState]
  );

  const ensureRowFitsInView = useCallback((leadId: string) => {
    const rowEl = rowRefs.current[leadId];
    if (!rowEl) return;

    let scrollContainer: HTMLElement | null = rowEl.parentElement;
    while (scrollContainer) {
      const style = window.getComputedStyle(scrollContainer);
      if (
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        scrollContainer.scrollHeight > scrollContainer.clientHeight
      ) {
        break;
      }
      scrollContainer = scrollContainer.parentElement;
    }

    if (scrollContainer) {
      const containerRect = scrollContainer.getBoundingClientRect();
      const rowRect = rowEl.getBoundingClientRect();
      const margin = 16;

      if (rowRect.height > containerRect.height - margin * 2) {
        const delta = rowRect.top - containerRect.top - margin;
        scrollContainer.scrollBy({ top: delta, behavior: 'smooth' });
      } else if (rowRect.bottom > containerRect.bottom - margin) {
        const delta = rowRect.bottom - (containerRect.bottom - margin);
        scrollContainer.scrollBy({ top: delta, behavior: 'smooth' });
      } else if (rowRect.top < containerRect.top + 8) {
        const delta = rowRect.top - (containerRect.top + 12);
        scrollContainer.scrollBy({ top: delta, behavior: 'smooth' });
      }
    } else {
      rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, []);

  useEffect(() => {
    if (!expandedId) return;
    const rowEl = rowRefs.current[expandedId];
    if (!rowEl) return;

    let rafId = 0;
    const scheduleScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => ensureRowFitsInView(expandedId));
    };

    const timer = setTimeout(scheduleScroll, 40);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      let lastHeight = rowEl.getBoundingClientRect().height;
      observer = new ResizeObserver((entries) => {
        const nextHeight = entries[0]?.contentRect?.height ?? rowEl.getBoundingClientRect().height;
        if (Math.abs(nextHeight - lastHeight) > 8) {
          lastHeight = nextHeight;
          scheduleScroll();
        }
      });
      observer.observe(rowEl);
    }

    return () => {
      clearTimeout(timer);
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [expandedId, hydratingLeadId, ensureRowFitsInView]);

  const handleToggleRow = (leadId: string) => {
    if (expandedId === leadId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(leadId);
    fetchAndHydrateLead(leadId, true);
  };

  const resetPagination = useCallback(() => {
    setCurrentPage(1);
    setBatchPage(1);
    setSelectedBatchId(null);
    setEditingBatchName(false);
    setBatchPickerOpen(false);
  }, []);

  const handleClearFilters = () => {
    setSelectedSegment('ALL');
    setSelectedCategory('ALL');
    setSelectedTier('ALL');
    setSelectedZone('ALL');
    setSelectedSalesperson('');
    setSelectedStatusTab('ALL');
    setCorpItOnly(false);
    setBossPriorityOnly(false);
    setAiPendingOnly(false);
    setSearchQuery('');
    resetPagination();
    setOpenPopover(null);
  };

  const handleSelectAll = () => {
    if (displayedLeads.length === 0) return;
    const allSelected = displayedLeads.every((l) => selectedLeadIds.has(l.id));
    if (allSelected) {
      setSelectedLeadIds(new Set());
    } else {
      setSelectedLeadIds(new Set(displayedLeads.map((l) => l.id)));
    }
  };

  const handleToggleSelectLead = (id: string) => {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Single or Bulk Assign / Unassign
  const handleAssignLeads = async (ids: string[], targetAssigneeId: string | null) => {
    if (ids.length === 0) return;
    setMutatingMessage(targetAssigneeId === null ? 'Unassigning lead(s)...' : 'Assigning lead(s)...');
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids,
          assignedToId: targetAssigneeId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update assignment');
        return;
      }
      const sp = targetAssigneeId ? salespersons.find((s) => s.id === targetAssigneeId) : null;
      setLeads((prev) =>
        prev.map((item) =>
          ids.includes(item.id)
            ? {
                ...item,
                assignedToId: targetAssigneeId,
                assignedTo: sp
                  ? {
                      id: sp.id,
                      name: sp.name,
                      employeeCode: sp.employeeCode,
                      designation: sp.designation || 'Sales',
                    }
                  : null,
              }
            : item
        )
      );
      setSelectedLeadIds(new Set());
      setBulkAssignTarget('');
      toast.success(
        targetAssigneeId === null
          ? 'Lead moved back to General Queue.'
          : `Assigned ${ids.length} lead(s) to ${sp?.name || 'caller'}.`
      );
    } catch (err: any) {
      toast.error(err?.message || 'Error updating assignment');
    } finally {
      setMutatingMessage(null);
    }
  };

  // Single or Bulk Admin Delete
  const handleDeleteLeads = async (ids: string[]) => {
    if (ids.length === 0) return;
    setMutatingMessage('Deleting lead(s)...');
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to delete lead(s)');
        return;
      }
      setLeads((prev) => prev.filter((item) => !ids.includes(item.id)));
      setSelectedLeadIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
      if (inspectLeadId && ids.includes(inspectLeadId)) setInspectLeadId(null);
      if (callerCardLeadId && ids.includes(callerCardLeadId)) setCallerCardLeadId(null);
      setConfirmBulkDelete(false);
      toast.success(`Deleted ${data.deletedCount ?? ids.length} lead(s).`);
      fetchLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Error deleting lead(s)');
    } finally {
      setMutatingMessage(null);
    }
  };

  // Priority Star Toggle
  const handleTogglePriorityStar = async (leadId: string, currentStarred?: boolean) => {
    setMutatingMessage('Updating priority flag...');
    try {
      const nextStarred = !currentStarred;
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: leadId,
          isStarredByBoss: nextStarred,
          bossPriority: nextStarred ? 'HIGH' : 'NORMAL',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update priority');
        return;
      }
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? { ...l, isStarredByBoss: nextStarred, bossPriority: nextStarred ? 'HIGH' : 'NORMAL' }
            : l
        )
      );
      toast.success(nextStarred ? 'Marked as priority.' : 'Priority flag removed.');
    } catch (err: any) {
      toast.error(err?.message || 'Error updating priority');
    } finally {
      setMutatingMessage(null);
    }
  };

  // DNC / Opt-Out Toggle (POST /api/lead-engine/toggle-dnc)
  const handleToggleDnc = async (leadId: string, nextDoNotCall: boolean) => {
    setMutatingMessage(nextDoNotCall ? 'Marking Do Not Call...' : 'Clearing Do Not Call...');
    try {
      const res = await fetch('/api/lead-engine/toggle-dnc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId,
          doNotCall: nextDoNotCall,
          reason: nextDoNotCall ? 'USER_OPT_OUT' : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update DNC status');
        return;
      }
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? {
                ...l,
                doNotCall: Boolean(data.doNotCall),
                doNotCallReason: data.doNotCallReason ?? null,
                doNotCallAt: data.doNotCallAt ?? null,
              }
            : l
        )
      );
      toast.success(nextDoNotCall ? 'Lead marked Do Not Call.' : 'Do Not Call cleared.');
    } catch (err: any) {
      toast.error(err?.message || 'Error updating DNC status');
    } finally {
      setMutatingMessage(null);
    }
  };

  // DPDP Sec. 12 PII Erasure (POST /api/lead-engine/leads/[id]/erase)
  const handleEraseLeadPii = async (leadId: string) => {
    setMutatingMessage('Erasing personal PII...');
    try {
      const res = await fetch(`/api/lead-engine/leads/${leadId}/erase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'DPDP_ERASURE' }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to erase PII');
        return;
      }
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? {
                ...l,
                contactPerson: null,
                phone: null,
                whatsappPhone: null,
                email: null,
                primaryDecisionMaker: null,
                doNotCall: true,
                doNotCallReason: 'DPDP_ERASURE',
                erasedAt: data.erasedAt || new Date().toISOString(),
                status: l.convertedEnquiryId ? l.status : 'DISQUALIFIED',
              }
            : l
        )
      );
      toast.success('Personal data erased and suppressed.');
      fetchLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Error erasing PII');
    } finally {
      setMutatingMessage(null);
    }
  };

  // Admin Directive Note
  const handleSaveAdminNote = async (
    leadId: string,
    payload: { bossNotes: string; bossPriority: 'HIGH' | 'NORMAL' | 'LOW' }
  ) => {
    setMutatingMessage('Saving manager directive...');
    try {
      const res = await fetch('/api/lead-engine/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: leadId,
          bossNotes: payload.bossNotes,
          bossPriority: payload.bossPriority,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save directive');
        return;
      }
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? { ...l, bossNotes: payload.bossNotes, bossPriority: payload.bossPriority }
            : l
        )
      );
      toast.success('Manager directive saved.');
    } catch (err: any) {
      toast.error(err?.message || 'Error saving directive');
    } finally {
      setMutatingMessage(null);
    }
  };

  // Persistent Caller / User Note (POST /api/lead-engine/notes)
  const handleAddPersistentNote = async (leadId: string, note: string) => {
    setMutatingMessage('Saving account note...');
    try {
      const res = await fetch('/api/lead-engine/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId, note }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to save account note');
        return;
      }
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? {
                ...l,
                auditLog: data.lead?.auditLog ?? l.auditLog,
                enrichmentLog: data.lead?.enrichmentLog ?? l.enrichmentLog,
              }
            : l
        )
      );
      toast.success('Note saved to account trail.');
    } catch (err: any) {
      toast.error(err?.message || 'Error saving note');
    } finally {
      setMutatingMessage(null);
    }
  };

  // Status Transition (POST /api/lead-engine/status)
  const handleUpdateLeadStatus = async (
    leadId: string,
    newStatus: string,
    options?: { note?: string; contactChannel?: 'CALL' | 'TEXT' }
  ) => {
    setIsUpdatingStatus(true);
    setMutatingMessage('Updating pipeline stage...');
    try {
      const res = await fetch('/api/lead-engine/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId,
          status: newStatus,
          note: options?.note,
          contactChannel: options?.contactChannel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to update lead status');
        return;
      }
      setLeads((prev) =>
        prev.map((l) => {
          if (l.id !== leadId) return l;
          const raw = (l.rawIntelligence as Record<string, any>) || {};
          return {
            ...l,
            status: newStatus,
            auditLog: data.lead?.auditLog ?? data.auditLog ?? l.auditLog,
            rawIntelligence: data.lead?.rawIntelligence ?? {
              ...raw,
              leadStageDates: data.leadStageDates ?? raw.leadStageDates,
            },
          };
        })
      );
      toast.success(`Stage updated to ${newStatus.replace('_', ' ')}.`);
      fetchLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Error updating status');
    } finally {
      setIsUpdatingStatus(false);
      setMutatingMessage(null);
    }
  };

  // Record WhatsApp / Text outreach when user clicks WhatsApp from Web ERP
  const handleLogOutreach = useCallback(
    async (lead: LeadItem, recipientPhone: string, channel = 'WHATSAPP') => {
      try {
        const res = await fetch('/api/telephony/message-log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            leadId: lead.id,
            channel,
            recipientPhone,
            messageContent: `Opened ${channel} outreach to ${lead.companyName} (${recipientPhone})`,
            templateType: 'WEB_QUICK_MESSAGE',
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id
              ? {
                  ...l,
                  status: data.leadStatus || l.status,
                  auditLog: data.auditLog ?? l.auditLog,
                  rawIntelligence: data.rawIntelligence ?? l.rawIntelligence,
                  _count: {
                    callSessions: l._count?.callSessions ?? 0,
                    outreachLogs: (l._count?.outreachLogs ?? 0) + 1,
                    siteVisits: l._count?.siteVisits ?? 0,
                  },
                  outreachLogs: data.log ? [data.log, ...(l.outreachLogs || [])] : l.outreachLogs,
                }
              : l
          )
        );
      } catch {
        // Non-blocking log
      }
    },
    []
  );

  // Contacted + Interested Conversion Gate (POST /api/lead-engine/convert)
  const handleConvertToEnquiry = async (lead: LeadItem) => {
    const gate = canConvertToEnquiry(lead);
    if (!gate.allowed) {
      toast.error(gate.reason || 'Lead must be contacted and marked Interested first.');
      return;
    }

    setConvertingId(lead.id);
    setMutatingMessage('Converting lead to ERP Enquiry...');
    try {
      const res = await fetch('/api/lead-engine/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leadId: lead.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to convert lead to Enquiry');
        return;
      }

      const enquiryPayload = data.enquiry || {
        id: data.enquiryId,
        enquiryNumber: data.enquiryNumber,
        stage: 'New',
      };

      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id
            ? {
                ...l,
                status: 'CONVERTED',
                convertedEnquiryId: enquiryPayload.id,
                convertedEnquiry: enquiryPayload,
              }
            : l
        )
      );
      toast.success(`Converted to Enquiry ${enquiryPayload.enquiryNumber}.`);
      fetchLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Conversion failed');
    } finally {
      setConvertingId(null);
      setMutatingMessage(null);
    }
  };

  // Copy Phone Number (Calls are logged natively by the D'furn Field CRM Android App directly to Cloud DB)
  const handleCopyPhone = (phone: string) => {
    navigator.clipboard?.writeText(phone).catch(() => {});
    toast.success(`Number copied: ${formatPhoneForDisplay(phone)}`);
  };

  const handleStepCallerLead = (direction: 'prev' | 'next') => {
    if (!callerCardLeadId) return;
    const idx = displayedLeads.findIndex((l) => l.id === callerCardLeadId);
    if (idx === -1) return;
    const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
    if (targetIdx >= 0 && targetIdx < displayedLeads.length) {
      setCallerCardLeadId(displayedLeads[targetIdx].id);
    }
  };

  // Start / Abort Lead Discovery Job
  const handleStartJob = async (payload: {
    batchName: string;
    category: string;
    zone: string;
    query: string;
    targetLimit: number;
    assignedToId: string;
  }) => {
    setIsStartingJob(true);
    try {
      const res = await fetch('/api/lead-engine/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchName: payload.batchName || undefined,
          category: payload.category,
          zone: payload.zone,
          query: payload.query || undefined,
          targetLimit: payload.targetLimit,
          assignedToId: payload.assignedToId || null,
        }),
      });
      const rawText = await res.text();
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        toast.error(`Server returned non-JSON response (HTTP ${res.status}).`);
        return;
      }
      if (!res.ok) {
        toast.error(data.error || 'Unable to start discovery job');
        return;
      }
      setActiveJob(
        data.job || {
          id: data.jobId,
          batchName: payload.batchName || null,
          category: payload.category,
          zone: payload.zone,
          query: data.query || `${payload.category} ${payload.zone}`,
          targetLimit: payload.targetLimit,
          status: 'PENDING',
          progress: 0,
          statusMessage: 'Discovery sweep queued...',
          commercialCount: 0,
          totalDiscovered: 0,
        }
      );
      setIsGeneratorOpen(false);
      toast.success('Lead discovery run started.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to launch discovery job');
    } finally {
      setIsStartingJob(false);
    }
  };

  const handleRenameBatch = async (batchId: string) => {
    const trimmed = batchNameDraft.trim();
    if (!trimmed) {
      toast.error('Batch name cannot be empty.');
      return;
    }
    setMutatingMessage('Renaming batch...');
    try {
      const res = await fetch(`/api/lead-engine/jobs/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchName: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Failed to rename batch');
        return;
      }
      setEditingBatchName(false);
      toast.success('Batch name updated.');
      await fetchLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to rename batch');
    } finally {
      setMutatingMessage(null);
    }
  };

  const handleAssignBatch = async (batchId: string, assignedToId: string) => {
    setMutatingMessage('Assigning batch to representative...');
    try {
      const res = await fetch(`/api/lead-engine/jobs/${batchId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignedToId: assignedToId || null,
          applyToLeads: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || 'Failed to assign batch');
        return;
      }
      toast.success(assignedToId ? 'Batch leads assigned.' : 'Batch leads unassigned.');
      await fetchLeads();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to assign batch');
    } finally {
      setMutatingMessage(null);
    }
  };

  const handleAbortJob = async () => {
    if (!activeJob) return;
    setMutatingMessage('Aborting discovery run...');
    try {
      const res = await fetch(`/api/lead-engine/jobs/${activeJob.id}/abort`, { method: 'POST' });
      if (res.ok) {
        toast.info('Discovery job aborted.');
        setActiveJob(null);
        fetchLeads();
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'Failed to abort job');
      }
    } finally {
      setMutatingMessage(null);
    }
  };

  const handleExportCsv = () => {
    if (leads.length === 0) return;
    const rows =
      selectedLeadIds.size > 0 ? leads.filter((l) => selectedLeadIds.has(l.id)) : leads;
    const csvCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Lead Code',
      'Company Name',
      'Category',
      'Segment',
      'Tier',
      'Score',
      'Status',
      'Phone',
      'Email',
      'City',
      'Assignee',
      'Enquiry Number',
    ];
    const lines = [
      headers.join(','),
      ...rows.map((l) =>
        [
          l.leadCode,
          l.companyName,
          l.category,
          l.segment || '',
          l.leadTier,
          l.qualityScore,
          l.status,
          l.phone || '',
          l.email || '',
          l.city,
          l.assignedTo?.name || 'Unassigned',
          l.convertedEnquiry?.enquiryNumber || '',
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    if (canUseBatchView && viewMode === 'batch' && batchView?.currentBatch) {
      const slug = batchView.currentBatch.displayName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);
      link.download = `dfurn-batch-${slug || 'leads'}.csv`;
    } else {
      link.download = `dfurn-leads-page-${pagination.page}.csv`;
    }
    link.click();
    URL.revokeObjectURL(url);
  };

  const callerIdx = callerCardLeadId
    ? displayedLeads.findIndex((l) => l.id === callerCardLeadId)
    : -1;

  return (
    <div
      className="le-container"
      style={isManagerOrAdmin && selectedLeadIds.size > 0 ? { paddingBottom: 92 } : undefined}
    >
      {/* Global Save / Mutation Blocking Overlay */}
      {mutatingMessage && (
        <div className="le-saving-overlay" role="status" aria-live="polite">
          <div className="le-saving-card">
            <Loader2 size={16} className="animate-spin text-[#FF7700]" />
            <span>{mutatingMessage}</span>
          </div>
        </div>
      )}

      {/* 1. Top 4-Card KPI Insight Strip */}
      <div className="le-insights-grid">
        <div
          className="insight-card clickable"
          style={!filterDirty ? { borderColor: '#000000', borderWidth: 1.5 } : undefined}
          onClick={handleClearFilters}
        >
          <div className="insight-label">Total Leads</div>
          <div className="insight-val">{kpiStats.totalLeads}</div>
          <div className="insight-sub">All B2B leads in pipeline</div>
        </div>

        <div
          className="insight-card clickable"
          style={selectedTier === 'A+' ? { borderColor: '#000000', borderWidth: 1.5 } : undefined}
          onClick={() => {
            setSelectedTier((prev) => (prev === 'A+' ? 'ALL' : 'A+'));
            resetPagination();
          }}
        >
          <div className="insight-label">Tier A+ / A Targets</div>
          <div className="insight-val">{kpiStats.highTierCount}</div>
          <div className="insight-sub">High-score commercial prospects</div>
        </div>

        <div
          className="insight-card clickable"
          style={corpItOnly ? { borderColor: '#000000', borderWidth: 1.5 } : undefined}
          onClick={() => {
            setCorpItOnly((prev) => !prev);
            resetPagination();
          }}
        >
          <div className="insight-label">Corp &amp; IT Targets</div>
          <div className="insight-val">{kpiStats.corpItCount}</div>
          <div className="insight-sub">Corporate offices &amp; tech parks</div>
        </div>

        <div
          className="insight-card clickable"
          style={bossPriorityOnly ? { borderColor: '#000000', borderWidth: 1.5 } : undefined}
          onClick={() => {
            setBossPriorityOnly((prev) => !prev);
            resetPagination();
          }}
        >
          <div className="insight-label">Priority Starred</div>
          <div className="insight-val">{kpiStats.bossPriorityCount}</div>
          <div className="insight-sub">Starred leads for priority follow-up</div>
        </div>
      </div>

      {/* 2. Active / Recent Discovery Progress Banner */}
      {isManagerOrAdmin && activeJob && (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 18px',
            borderRadius: 12,
            background: '#FFFFFF',
            border: '1px solid #E5DFD3',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
          }}
        >
          <div className="flex items-center justify-between gap-4 mb-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              {activeJob.status === 'PROCESSING' || activeJob.status === 'PENDING' ? (
                <RefreshCw size={15} className="animate-spin text-[#FF7700] shrink-0" />
              ) : activeJob.status === 'COMPLETED' ? (
                <CheckCircle size={15} className="text-[#27AE60] shrink-0" />
              ) : (
                <AlertCircle size={15} className="text-[#E74C3C] shrink-0" />
              )}
              <span className="text-[12.5px] font-bold text-[#000000]">
                {activeJob.status === 'PROCESSING' || activeJob.status === 'PENDING'
                  ? 'Finding Leads...'
                  : `Discovery ${activeJob.status}`}
              </span>
              <span className="text-[12px] text-[#666258] truncate">· {activeJob.query}</span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="text-[12px] font-bold text-[#111111]">{activeJob.progress}%</span>
              {(activeJob.status === 'PROCESSING' || activeJob.status === 'PENDING') ? (
                <button
                  type="button"
                  onClick={handleAbortJob}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#E74C3C] text-white text-[11.5px] font-bold cursor-pointer border-none"
                >
                  <Square size={11} />
                  <span>Stop Sweep</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveJob(null)}
                  className="p-1 text-[#8B8778] hover:text-[#000000] cursor-pointer bg-transparent border-none"
                  title="Dismiss discovery summary"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <div className="w-full bg-[#EFECE6] rounded-full h-1.5 overflow-hidden mb-2">
            <div
              className="bg-[#FF7700] h-1.5 transition-all duration-300 rounded-full"
              style={{ width: `${Math.max(5, activeJob.progress)}%` }}
            />
          </div>

          <div className="text-[11.5px] text-[#555555] truncate mb-1.5">
            {activeJob.statusMessage || 'Collecting & qualifying B2B leads...'}
          </div>

          <div className="flex items-center gap-3 pt-2 border-t border-[#F0ECE4] text-[11px] flex-wrap">
            <span className="font-bold text-[#27AE60]">
              Qualified: {activeJob.commercialCount || 0} / {activeJob.targetLimit || 10}
            </span>
            <span className="text-[#DCD5C4]">·</span>
            <span className="text-[#555555]">Total Scanned: {activeJob.totalDiscovered || 0}</span>
            <span className="text-[#DCD5C4]">·</span>
            <span className="text-[#8B8778]">Filtered Out: {activeJob.discardedCount || 0}</span>
          </div>
        </div>
      )}

      {/* 3. Filter & Action Toolbar */}
      <div className="clt-filterbar" ref={toolbarRef}>
        <div className="clt-filters" style={{ flexWrap: 'wrap' }}>
          {/* Search Input */}
          <div className="clt-search-wrapper">
            <Search className="clt-search-icon" size={14} />
            <input
              type="text"
              className="clt-search-input"
              placeholder={
                canUseBatchView && viewMode === 'batch'
                  ? 'Search batch name, company, phone...'
                  : 'Search company, phone, email...'
              }
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                resetPagination();
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="clt-search-clear"
                onClick={() => {
                  setSearchQuery('');
                  resetPagination();
                }}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Sector / Segment Popover */}
          <div className="clt-cp">
            <button
              type="button"
              className={`segment-chip clt-cp-btn ${selectedSegment !== 'ALL' ? 'selected' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'sector' ? null : 'sector'))}
            >
              <Building2 size={13} />
              <span>
                {selectedSegment === 'ALL'
                  ? 'All Sectors'
                  : SEGMENT_DEFINITIONS[selectedSegment]?.shortLabel || selectedSegment}
              </span>
              <ChevronDown size={13} />
            </button>
            {openPopover === 'sector' && (
              <div className="clt-cp-pop" style={{ zIndex: 100 }}>
                <div className="clt-cp-list">
                  <button
                    type="button"
                    className={`clt-cp-opt ${selectedSegment === 'ALL' ? 'on' : ''}`}
                    onClick={() => {
                      setSelectedSegment('ALL');
                      setSelectedCategory('ALL');
                      resetPagination();
                      setOpenPopover(null);
                    }}
                  >
                    <span>All Commercial Sectors</span>
                    <span className="count">{kpiStats.totalLeads}</span>
                    {selectedSegment === 'ALL' && <Check size={13} />}
                  </button>
                  {Object.entries(SEGMENT_DEFINITIONS).map(([code, seg]) => (
                    <button
                      key={code}
                      type="button"
                      className={`clt-cp-opt ${selectedSegment === code ? 'on' : ''}`}
                      onClick={() => {
                        setSelectedSegment(code);
                        setSelectedCategory('ALL');
                        resetPagination();
                        setOpenPopover(null);
                      }}
                    >
                      <span>{seg.name}</span>
                      {selectedSegment === code && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Category Popover */}
          <div className="clt-cp">
            <button
              type="button"
              className={`segment-chip clt-cp-btn ${selectedCategory !== 'ALL' ? 'selected' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'category' ? null : 'category'))}
            >
              <Filter size={13} />
              <span>
                {selectedCategory === 'ALL'
                  ? 'Category: All'
                  : LEAD_CATEGORIES[selectedCategory]?.label || selectedCategory}
              </span>
              <ChevronDown size={13} />
            </button>
            {openPopover === 'category' && (
              <div className="clt-cp-pop" style={{ zIndex: 100 }}>
                <div className="clt-cp-list">
                  <button
                    type="button"
                    className={`clt-cp-opt ${selectedCategory === 'ALL' ? 'on' : ''}`}
                    onClick={() => {
                      setSelectedCategory('ALL');
                      resetPagination();
                      setOpenPopover(null);
                    }}
                  >
                    <span>All Categories</span>
                    {selectedCategory === 'ALL' && <Check size={13} />}
                  </button>
                  {Object.entries(LEAD_CATEGORIES).map(([catKey, catCfg]) => (
                    <button
                      key={catKey}
                      type="button"
                      className={`clt-cp-opt ${selectedCategory === catKey ? 'on' : ''}`}
                      onClick={() => {
                        setSelectedCategory(catKey);
                        resetPagination();
                        setOpenPopover(null);
                      }}
                    >
                      <span>{catCfg.label}</span>
                      {selectedCategory === catKey && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Status Popover with Server-Scoped Tallies */}
          <div className="clt-cp">
            <button
              type="button"
              className={`segment-chip clt-cp-btn ${selectedStatusTab !== 'ALL' ? 'selected' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'status' ? null : 'status'))}
            >
              <Clock size={13} />
              <span>
                {selectedStatusTab === 'ALL'
                  ? 'Status: All'
                  : LEAD_STATUS_TABS.find((t) => t.key === selectedStatusTab)?.label ||
                    selectedStatusTab}
              </span>
              <span className="count">{statusTallies[selectedStatusTab] ?? 0}</span>
              <ChevronDown size={13} />
            </button>
            {openPopover === 'status' && (
              <div className="clt-cp-pop" style={{ width: 240, zIndex: 100 }}>
                <div className="clt-cp-list">
                  {LEAD_STATUS_TABS.map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      className={`clt-cp-opt ${selectedStatusTab === tab.key ? 'on' : ''}`}
                      onClick={() => {
                        setSelectedStatusTab(tab.key);
                        resetPagination();
                        setOpenPopover(null);
                      }}
                    >
                      <span>{tab.label}</span>
                      <span className="count">{statusTallies[tab.key] ?? 0}</span>
                      {selectedStatusTab === tab.key && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Tier Popover */}
          <div className="clt-cp">
            <button
              type="button"
              className={`segment-chip clt-cp-btn ${selectedTier !== 'ALL' ? 'selected' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'tier' ? null : 'tier'))}
            >
              <span>{selectedTier === 'ALL' ? 'Tier: All' : `Tier ${selectedTier}`}</span>
              <ChevronDown size={13} />
            </button>
            {openPopover === 'tier' && (
              <div className="clt-cp-pop" style={{ width: 210, zIndex: 100 }}>
                <div className="clt-cp-list">
                  {['ALL', 'A+', 'A', 'B', 'C'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`clt-cp-opt ${selectedTier === t ? 'on' : ''}`}
                      onClick={() => {
                        setSelectedTier(t);
                        resetPagination();
                        setOpenPopover(null);
                      }}
                    >
                      <span>{t === 'ALL' ? 'All Quality Tiers' : `Tier ${t}`}</span>
                      {selectedTier === t && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Zone Popover */}
          <div className="clt-cp">
            <button
              type="button"
              className={`segment-chip clt-cp-btn ${selectedZone !== 'ALL' ? 'selected' : ''}`}
              onClick={() => setOpenPopover((p) => (p === 'zone' ? null : 'zone'))}
            >
              <MapPin size={13} />
              <span>{selectedZone === 'ALL' ? 'Zone: All' : selectedZone}</span>
              <ChevronDown size={13} />
            </button>
            {openPopover === 'zone' && (
              <div className="clt-cp-pop" style={{ width: 250, zIndex: 100 }}>
                <div className="clt-cp-list">
                  <button
                    type="button"
                    className={`clt-cp-opt ${selectedZone === 'ALL' ? 'on' : ''}`}
                    onClick={() => {
                      setSelectedZone('ALL');
                      resetPagination();
                      setOpenPopover(null);
                    }}
                  >
                    <span>All Ahmedabad Zones</span>
                    {selectedZone === 'ALL' && <Check size={13} />}
                  </button>
                  {ZONES.map((z) => (
                    <button
                      key={z}
                      type="button"
                      className={`clt-cp-opt ${selectedZone === z ? 'on' : ''}`}
                      onClick={() => {
                        setSelectedZone(z);
                        resetPagination();
                        setOpenPopover(null);
                      }}
                    >
                      <span>{z}</span>
                      {selectedZone === z && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Assignee Filter (Manager / Super Admin / Analyst) */}
          {(isManagerOrAdmin || isAnalyst) && (
            <div className="clt-cp">
              <button
                type="button"
                className={`segment-chip clt-cp-btn ${selectedSalesperson ? 'selected' : ''}`}
                onClick={() => setOpenPopover((p) => (p === 'sp' ? null : 'sp'))}
              >
                <UserCheck size={13} />
                <span>
                  {selectedSalesperson === 'UNASSIGNED'
                    ? 'Assignee: Unassigned'
                    : selectedSalesperson
                    ? `Assignee: ${
                        salespersons.find((s) => s.id === selectedSalesperson)?.name || 'Selected'
                      }`
                    : 'Assignee: All'}
                </span>
                <ChevronDown size={13} />
              </button>
              {openPopover === 'sp' && (
                <div className="clt-cp-pop" style={{ width: 260, zIndex: 100 }}>
                  <div className="clt-cp-list">
                    <button
                      type="button"
                      className={`clt-cp-opt ${selectedSalesperson === '' ? 'on' : ''}`}
                      onClick={() => {
                        setSelectedSalesperson('');
                        resetPagination();
                        setOpenPopover(null);
                      }}
                    >
                      <span>All Callers</span>
                      {selectedSalesperson === '' && <Check size={13} />}
                    </button>
                    <button
                      type="button"
                      className={`clt-cp-opt ${
                        selectedSalesperson === 'UNASSIGNED' ? 'on' : ''
                      }`}
                      onClick={() => {
                        setSelectedSalesperson('UNASSIGNED');
                        resetPagination();
                        setOpenPopover(null);
                      }}
                    >
                      <span>Unassigned Queue</span>
                      {selectedSalesperson === 'UNASSIGNED' && <Check size={13} />}
                    </button>
                    {salespersons.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        className={`clt-cp-opt ${
                          selectedSalesperson === sp.id ? 'on' : ''
                        }`}
                        onClick={() => {
                          setSelectedSalesperson(sp.id);
                          resetPagination();
                          setOpenPopover(null);
                        }}
                      >
                        <span>
                          {sp.name} ({sp.employeeCode})
                        </span>
                        {selectedSalesperson === sp.id && <Check size={13} />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Priority Queue Toggle */}
          {isManagerOrAdmin && (
            <button
              type="button"
              className={`segment-chip ${bossPriorityOnly ? 'selected' : ''}`}
              onClick={() => {
                setBossPriorityOnly((prev) => !prev);
                resetPagination();
              }}
            >
              <Star
                size={13}
                className={bossPriorityOnly ? 'fill-[#FF7700] text-[#FF7700]' : 'text-[#F59E0B]'}
              />
              <span>Priority Queue</span>
            </button>
          )}

          {/* Corp & IT Priority Toggle */}
          {isManagerOrAdmin && (
            <button
              type="button"
              className={`segment-chip ${corpItOnly ? 'selected' : ''}`}
              onClick={() => {
                setCorpItOnly((prev) => !prev);
                resetPagination();
              }}
            >
              <span>Corp &amp; IT Priority</span>
            </button>
          )}

          {/* AI Pending Toggle */}
          {isManagerOrAdmin && (
            <button
              type="button"
              className={`segment-chip ${aiPendingOnly ? 'selected' : ''}`}
              onClick={() => {
                setAiPendingOnly((prev) => !prev);
                resetPagination();
              }}
            >
              <Sparkles size={13} />
              <span>AI Pending</span>
              <span className="count">{kpiStats.pendingAiAuditCount}</span>
            </button>
          )}

          {/* Sort Switch */}
          <button
            type="button"
            className={`segment-chip ${sortBy === 'newest' ? 'selected' : ''}`}
            onClick={() => {
              setSortBy((prev) => (prev === 'priority' ? 'newest' : 'priority'));
              resetPagination();
            }}
          >
            Sort: {sortBy === 'priority' ? 'Priority & Score' : 'Newest First'}
          </button>

          {!isManagerOrAdmin && (
            <div className="flex items-center gap-1 bg-white border border-[#DCD5C4] rounded-full p-0.5">
              {(
                [
                  { key: 'ALL', label: `All (${leads.length})` },
                  { key: 'TO_CALL', label: `To Call (${toCallCount})` },
                  { key: 'WON', label: `Converted (${wonCount})` },
                ] as const
              ).map((q) => {
                const active = dialerFilterQueue === q.key;
                return (
                  <button
                    key={q.key}
                    type="button"
                    onClick={() => setDialerFilterQueue(q.key)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 9999,
                      fontSize: 11.5,
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                      background: active ? '#000000' : 'transparent',
                      color: active ? '#FFFFFF' : '#444444',
                    }}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
          )}

          {filterDirty && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-[12px] font-bold text-[#DC2626] px-2 cursor-pointer bg-transparent border-none"
            >
              Clear All
            </button>
          )}
        </div>

        <div className="clt-actions le-toolbar-actions">
          {canAiQualifier && (
            <button
              type="button"
              onClick={() => setIsAiModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                height: 36,
                padding: '0 12px',
                borderRadius: 8,
                background: '#F3E8FF',
                border: '1px solid #E9D5FF',
                color: '#6B21A8',
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                flexShrink: 0,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={13} />
              <span>AI Qualifier</span>
              {kpiStats.pendingAiAuditCount > 0 && (
                <span
                  style={{
                    background: '#E9D5FF',
                    color: '#6B21A8',
                    padding: '1px 6px',
                    borderRadius: 8,
                    fontSize: 10.5,
                  }}
                >
                  {kpiStats.pendingAiAuditCount}
                </span>
              )}
            </button>
          )}

          {canViewTeamActivity ? (
            <button
              type="button"
              onClick={() => setIsAnalystModalOpen(true)}
              className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-lg bg-white border border-[#DCD5C4] text-[12px] font-bold text-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Headphones size={14} className="text-[#FF7700]" />
              <span>Activity</span>
            </button>
          ) : canViewTodayActivity ? (
            <button
              type="button"
              onClick={() => setIsTodayActivityOpen(true)}
              className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-lg bg-white border border-[#DCD5C4] text-[12px] font-bold text-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarCheck size={14} className="text-[#FF7700]" />
              <span>Today&apos;s Activity</span>
            </button>
          ) : null}

          {canUseBatchView && (
            <div className="le-view-toggle shrink-0" role="group" aria-label="Lead view mode">
              <button
                type="button"
                className={`le-view-toggle-btn ${viewMode === 'list' ? 'active' : ''}`}
                onClick={() => {
                  if (viewMode === 'list') return;
                  setExpandedId(null);
                  setViewMode('list');
                  setSelectedBatchId(null);
                  setEditingBatchName(false);
                  setBatchPickerOpen(false);
                  setCurrentPage(1);
                }}
              >
                <List size={13} />
                <span>List</span>
              </button>
              <button
                type="button"
                className={`le-view-toggle-btn ${viewMode === 'batch' ? 'active' : ''}`}
                onClick={() => {
                  if (viewMode === 'batch') return;
                  setExpandedId(null);
                  setViewMode('batch');
                  setSelectedBatchId(null);
                  setEditingBatchName(false);
                  setBatchPickerOpen(false);
                  setBatchPage(1);
                }}
              >
                <Layers size={13} />
                <span>Batch</span>
              </button>
            </div>
          )}

          {isManagerOrAdmin && (
          <button
            type="button"
            onClick={handleExportCsv}
            title={canUseBatchView && displayedViewMode === 'batch' ? 'Export current batch CSV' : 'Export current page CSV'}
            className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-lg bg-white border border-[#DCD5C4] text-[12px] font-bold text-[#111111] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download size={14} />
            <span>Export</span>
          </button>
          )}

          {(canAddManual || canDiscover) && (
            <>
              {canAddManual && (
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(true)}
                  className="inline-flex items-center gap-1.5 h-[36px] px-3 rounded-lg bg-white border border-[#000000] text-[12px] font-bold text-[#000000] hover:bg-[#FAF8F5] whitespace-nowrap shrink-0 cursor-pointer"
                  title="Manually add a new commercial lead"
                >
                  <Plus size={14} className="text-[#FF7700]" />
                  <span>Add Lead</span>
                </button>
              )}
              {canDiscover && (
                <button
                  type="button"
                  onClick={() => setIsGeneratorOpen(true)}
                  disabled={Boolean(activeJob && (activeJob.status === 'PENDING' || activeJob.status === 'PROCESSING'))}
                  className="le-btn-primary"
                >
                  <Sparkles size={14} />
                  <span>Discover Leads</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 4. Floating Island Lead Table */}
      <div className="le-table-wrap relative">
        {isLoading && (
          <div
            className="pointer-events-none absolute top-0 left-0 right-0 h-[2.5px] z-20 overflow-hidden rounded-t-[14px]"
            aria-label="Loading"
          >
            <div className="h-full w-full bg-[#FF7700] animate-pulse" />
          </div>
        )}

        <div
          key={`${displayedViewMode}-${displayedViewMode === 'batch' ? batchView?.currentBatch?.id || 'empty' : pagination.page}`}
          className={`le-view-enter le-table-content ${isLoading ? 'is-loading' : ''}`}
        >
        {canUseBatchView && displayedViewMode === 'batch' && batchView?.currentBatch && (() => {
          const batch: LeadBatchSummary = batchView.currentBatch;
          const bTallies = batchView.batchStatusTallies || {};
          const catLabel =
            batch.isVirtual
              ? 'Manual Entry'
              : LEAD_CATEGORIES[batch.category]?.label.replace(/\(.*?\)/g, '').trim() || batch.category;
          const dateStr = new Date(batch.createdAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Kolkata',
          });
          const statusColor =
            batch.status === 'COMPLETED'
              ? '#27AE60'
              : batch.status === 'PROCESSING' || batch.status === 'PENDING'
              ? '#FF7700'
              : '#E74C3C';
          const statusLabel =
            batch.status.charAt(0).toUpperCase() + batch.status.slice(1).toLowerCase();

          return (
            <div className="le-batch-header">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider text-white"
                      style={{ background: '#000000' }}
                    >
                      <Layers size={11} />
                      <span>
                        Batch {batchView.batchIndex} of {batchView.totalBatches}
                      </span>
                    </span>
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold"
                      style={{
                        color: statusColor,
                        background: '#FFFFFF',
                        border: `1px solid ${statusColor}`,
                      }}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {editingBatchName && !batch.isVirtual ? (
                    <div className="mt-2 flex items-center gap-2 max-w-md">
                      <input
                        type="text"
                        value={batchNameDraft}
                        onChange={(e) => setBatchNameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameBatch(batch.id);
                          if (e.key === 'Escape') setEditingBatchName(false);
                        }}
                        maxLength={80}
                        autoFocus
                        className="flex-1 h-8 px-2.5 rounded-lg border border-[#000000] bg-white text-[13px] font-bold text-[#000000]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameBatch(batch.id)}
                        className="h-8 px-3 rounded-lg bg-[#000000] text-white text-[11.5px] font-bold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBatchName(false)}
                        className="h-8 px-2.5 rounded-lg bg-white border border-[#DCD5C4] text-[11.5px] font-bold text-[#333333] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex items-center gap-2">
                      <h2 className="text-[16px] font-extrabold text-[#000000] truncate">
                        {batch.displayName}
                      </h2>
                      {isManagerOrAdmin && !batch.isVirtual && (
                        <button
                          type="button"
                          onClick={() => {
                            setBatchNameDraft(batch.batchName || batch.displayName);
                            setEditingBatchName(true);
                          }}
                          className="p-1 rounded-md text-[#666258] hover:text-[#000000] hover:bg-white cursor-pointer"
                          title="Rename batch"
                          aria-label="Rename batch"
                        >
                          <Pencil size={13} />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="mt-1 text-[12px] text-[#666258] flex flex-wrap items-center gap-1.5">
                    <span>{batch.zone}</span>
                    <span>·</span>
                    <span>{catLabel}</span>
                    <span>·</span>
                    <span>{dateStr}</span>
                    <span>·</span>
                    <span className="font-bold text-[#111111]">{displayedLeads.length} leads shown</span>
                  </div>
                </div>

                {isManagerOrAdmin && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {!batch.isVirtual && (
                      <div className="flex items-center gap-1.5">
                        <UserCheck size={14} className="text-[#666258]" />
                        <select
                          value={batchAssignTarget}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setBatchAssignTarget(nextVal);
                            handleAssignBatch(batch.id, nextVal);
                          }}
                          aria-label="Assign entire batch to representative"
                          className="h-8 px-2.5 rounded-lg border border-[#DCD5C4] bg-white text-[12px] font-semibold text-[#111111]"
                        >
                          <option value="">Unassigned Batch</option>
                          {salespersons.map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.name} ({sp.employeeCode})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-white border border-[#DCD5C4] text-[11.5px] font-bold text-[#111111] hover:bg-[#F4F1EC] cursor-pointer"
                    >
                      <Download size={13} />
                      <span>Export Batch</span>
                    </button>
                  </div>
                )}
              </div>

              {(batch.status === 'PROCESSING' || batch.status === 'PENDING') && (
                <div className="mt-2.5">
                  <div className="h-1.5 w-full rounded-full bg-[#EAE4D8] overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(4, batch.progress || 5))}%`, background: '#FF7700' }}
                    />
                  </div>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="le-batch-funnel-pill">
                  <span>Total</span>
                  <strong>{bTallies.ALL ?? displayedLeads.length}</strong>
                </span>
                <span className="le-batch-funnel-pill">
                  <span>New</span>
                  <strong>{bTallies.NEW ?? 0}</strong>
                </span>
                <span className="le-batch-funnel-pill">
                  <span>Contacted</span>
                  <strong>{bTallies.CONTACTED ?? 0}</strong>
                </span>
                <span className="le-batch-funnel-pill" style={{ borderColor: '#27AE60', color: '#27AE60' }}>
                  <span>Qualified</span>
                  <strong>{bTallies.QUALIFIED ?? 0}</strong>
                </span>
                <span className="le-batch-funnel-pill" style={{ borderColor: '#000000', color: '#000000' }}>
                  <span>Converted</span>
                  <strong>{bTallies.CONVERTED ?? 0}</strong>
                </span>
              </div>
            </div>
          );
        })()}

        {displayedLeads.length === 0 ? (
          <div className="py-16 text-center px-6">
            <div className="text-[15px] font-bold text-[#111111]">
              {canUseBatchView && displayedViewMode === 'batch'
                ? 'No batches match your current filters'
                : 'No leads match your current filters'}
            </div>
            <div className="text-[12.5px] text-[#8B8778] mt-1">
              Clear active filters or run a discovery sweep to populate this queue.
            </div>
            {filterDirty && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#000000] text-white text-[12px] font-bold cursor-pointer border-none"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#F0ECE4]">
            {/* Table Header */}
            <div
              className={`hidden md:grid bg-[#FAF8F5] text-[10.5px] font-bold uppercase tracking-wider text-[#8B8778] ${
                isManagerOrAdmin ? 'le-grid-row-admin' : 'le-grid-row-caller'
              }`}
              style={{ paddingTop: 10, paddingBottom: 10 }}
            >
              {isManagerOrAdmin && (
                <>
                  <input
                    type="checkbox"
                    checked={
                      displayedLeads.length > 0 &&
                      displayedLeads.every((l) => selectedLeadIds.has(l.id))
                    }
                    onChange={handleSelectAll}
                    aria-label="Select all displayed leads"
                  />
                  <span />
                </>
              )}
              <span>Account / Sector</span>
              <span>Decision Maker &amp; Phone</span>
              <span>Score</span>
              {isManagerOrAdmin && <span>Assignee</span>}
              <span>Stage</span>
              <span className="text-right">Actions</span>
            </div>

            {/* Rows */}
            {displayedLeads.map((lead, rowIndex) => {
              const serialNumber =
                ((pagination.page || 1) - 1) * (pagination.limit || 50) + rowIndex + 1;
              const badge = getStatusBadge(lead.status);
              const contactChannels = getLeadContactChannels(lead);
              const conversionGate = canConvertToEnquiry(lead);
              const numbers = getAllNumbersForLead(lead);
              const primaryNum = numbers[0]?.number || lead.phone;
              const waHref = getWhatsAppHref(lead.whatsappPhone || primaryNum);
              const isExpanded = expandedId === lead.id;
              const wasCalled = contactChannels.viaCall;

              return (
                <div
                  key={lead.id}
                  ref={(el) => {
                    rowRefs.current[lead.id] = el;
                  }}
                  className={`le-row-card ${isExpanded ? 'open' : ''}`}
                  onMouseEnter={() => fetchAndHydrateLead(lead.id)}
                >
                  <div
                    className={`le-row-trigger relative hover:bg-[#FAF8F5] transition cursor-pointer ${
                      isManagerOrAdmin ? 'le-grid-row-admin' : 'le-grid-row-caller'
                    }`}
                    onClick={() => {
                      if (isManagerOrAdmin) handleToggleRow(lead.id);
                      else setCallerCardLeadId(lead.id);
                    }}
                  >
                    {isManagerOrAdmin && (
                      <>
                        <div onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedLeadIds.has(lead.id)}
                            onChange={() => handleToggleSelectLead(lead.id)}
                            aria-label={`Select ${lead.companyName}`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTogglePriorityStar(lead.id, lead.isStarredByBoss);
                          }}
                          className="p-1 bg-transparent border-none cursor-pointer"
                          title={lead.isStarredByBoss ? 'Unstar priority' : 'Star priority'}
                        >
                          <Star
                            size={14}
                            className={
                              lead.isStarredByBoss
                                ? 'text-[#FF7700] fill-[#FF7700]'
                                : 'text-[#C5BFA8]'
                            }
                          />
                        </button>
                      </>
                    )}

                    {/* Account & Location */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[13px] text-[#000000] truncate">
                          {lead.companyName}
                        </span>
                        {lead.doNotCall && (
                          <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">
                            DNC
                          </span>
                        )}
                        {lead.aiStatus === 'OPTIMIZED' ? (
                          <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]">
                            AI Verified
                          </span>
                        ) : (
                          <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#FAF5FF] text-[#7C3AED] border border-[#E9D5FF]">
                            Pending AI
                          </span>
                        )}
                        {!isManagerOrAdmin && wasCalled && (
                          <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                            Called
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#8B8778] flex items-center gap-1.5 truncate mt-0.5">
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <MapPin size={10} />
                          {lead.city}
                        </span>
                        {lead.segment && (
                          <>
                            <span>·</span>
                            <span>{SEGMENT_DEFINITIONS[lead.segment]?.name || lead.segment}</span>
                          </>
                        )}
                        {formatOfficeSqFt(lead.officeSqFt) && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-[#555555]">
                              {formatOfficeSqFt(lead.officeSqFt)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Contact & Phone */}
                    <div className="min-w-0">
                      <div className="le-decision-maker-name truncate">
                        {lead.contactPerson || lead.primaryDecisionMaker?.name || '–'}
                      </div>
                      <div className="text-[11.5px] font-mono text-[#111111] truncate mt-0.5">
                        {primaryNum ? formatPhoneForDisplay(primaryNum) : 'No phone'}
                      </div>
                    </div>

                    {/* Tier / Score */}
                    <div>
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#000000] text-[#FFFFFF] text-[11px] font-bold">
                        {lead.leadTier} · {lead.qualityScore}
                      </span>
                    </div>

                    {/* Assignee (Admin/Manager) */}
                    {isManagerOrAdmin && (
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 text-[11.5px] font-semibold truncate ${
                            lead.assignedTo ? 'text-[#111111]' : 'text-[#8B8778]'
                          }`}
                        >
                          <UserCheck size={12} />
                          <span className="truncate">
                            {lead.assignedTo?.name || 'Unassigned'}
                          </span>
                        </span>
                      </div>
                    )}

                    {/* Stage & Contact Channel */}
                    <div className="min-w-0 flex flex-col items-start gap-1">
                      <span
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap"
                        style={{
                          background: badge.bg,
                          color: badge.color,
                          borderColor: badge.border,
                        }}
                      >
                        {badge.label}
                      </span>
                      {contactChannels.mode !== 'NONE' && (
                        <div className="flex items-center gap-1 flex-wrap max-w-full">
                          {contactChannels.viaCall && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[9.5px] font-bold"
                              title="Contacted via Phone Call"
                            >
                              <PhoneCall size={9} />
                              {contactChannels.callCount > 1 ? `Call (${contactChannels.callCount})` : 'Call'}
                            </span>
                          )}
                          {contactChannels.viaText && (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] text-[9.5px] font-bold"
                              title="Contacted via WhatsApp / Text"
                            >
                              <MessageSquare size={9} />
                              {contactChannels.textCount > 1 ? `Text (${contactChannels.textCount})` : 'Text'}
                            </span>
                          )}
                          {contactChannels.mode === 'MANUAL' && (
                            <span
                              className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F4F1EC] text-[#666258] border border-[#DCD5C4] text-[9.5px] font-semibold"
                              title="Stage updated manually without call/text log"
                            >
                              Manual
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Row Actions */}
                    <div
                      className="min-w-0 flex items-center justify-end gap-1.5 whitespace-nowrap shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!isManagerOrAdmin && primaryNum && !lead.doNotCall && (
                        <button
                          type="button"
                          onClick={() => handleCopyPhone(primaryNum)}
                          className="p-1.5 rounded-lg bg-[#000000] text-white cursor-pointer inline-flex items-center justify-center border-none"
                          title={`Copy ${formatPhoneForDisplay(primaryNum)}`}
                        >
                          <PhoneCall size={13} />
                        </button>
                      )}

                      {!isManagerOrAdmin && canEditLead && waHref && primaryNum && !lead.doNotCall && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleLogOutreach(lead, primaryNum, 'WHATSAPP')}
                          className="p-1.5 rounded-lg bg-[#EAF7EF] text-[#15803D] border border-[#BBF7D0]"
                          title="Open WhatsApp"
                        >
                          <Send size={13} />
                        </a>
                      )}

                      {isManagerOrAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleRow(lead.id)}
                            className="p-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[#666258] cursor-pointer"
                            title={isExpanded ? 'Collapse details' : 'Expand details'}
                          >
                            <ChevronDown
                              size={13}
                              className={`le-chevron-rot ${isExpanded ? 'open' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setInspectLeadId(lead.id)}
                            className="p-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[#111111] cursor-pointer"
                            title="More Info"
                          >
                            <Eye size={13} />
                          </button>
                        </>
                      )}

                      {lead.convertedEnquiry ? (
                        isSuperAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleOpenEnquiry(lead.convertedEnquiry!.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#000000] hover:bg-[#222222] text-white text-[10.5px] font-bold whitespace-nowrap cursor-pointer border-none"
                            title="Open converted enquiry"
                          >
                            <span>Open Enquiry</span>
                            <ArrowRight size={11} />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#FFF7ED] border border-[#FDBA74] text-[#C2410C] text-[10px] font-bold whitespace-nowrap">
                            <ShieldCheck size={11} className="shrink-0" />
                            {lead.convertedEnquiry.enquiryNumber}
                          </span>
                        )
                      ) : canConvert ? (
                        <button
                          type="button"
                          disabled={!conversionGate.allowed || convertingId === lead.id}
                          onClick={() => handleConvertToEnquiry(lead)}
                          className={
                            conversionGate.allowed ? 'le-enq-btn' : 'le-enq-btn le-enq-btn-disabled'
                          }
                          title={
                            conversionGate.allowed
                              ? 'Convert Lead to Enquiry'
                              : conversionGate.reason
                          }
                        >
                          <span>{convertingId === lead.id ? '...' : 'Enquiry'}</span>
                          <ArrowRight size={11} />
                        </button>
                      ) : null}

                      {canDeleteLead && (
                        <button
                          type="button"
                          disabled={Boolean(lead.convertedEnquiry)}
                          onClick={() => handleDeleteLeads([lead.id])}
                          className="p-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          title={
                            lead.convertedEnquiry
                              ? 'Converted leads cannot be deleted'
                              : 'Delete lead permanently'
                          }
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>

                    <span
                      className="le-row-serial pointer-events-none select-none absolute bottom-1 right-1 text-[8.5px] leading-none font-mono tabular-nums text-[#ACA699]"
                      aria-label={`Serial ${serialNumber}`}
                    >
                      {serialNumber}
                    </span>
                  </div>

                  {/* Admin Inline Accordion Drawer */}
                  {isManagerOrAdmin && isExpanded && (
                    <div className="le-drawer-reveal px-6 py-4 bg-[#FAF8F5] border-t border-[#EAE4D8]">
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="lg:col-span-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778] mb-1">
                            Company Overview
                          </div>
                          <p className="text-[12.5px] text-[#222222] leading-relaxed">
                            {lead.businessOverview ||
                              lead.icpVerdictReason ||
                              'No overview captured yet.'}
                          </p>
                          {(lead.address || primaryNum || lead.website || lead.mapsUrl) && (
                            <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[11.5px]">
                              {primaryNum && !lead.doNotCall && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyPhone(primaryNum)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#000000] text-white font-bold cursor-pointer border-none"
                                  >
                                    <PhoneCall size={11} />
                                    <span>Call {formatPhoneForDisplay(primaryNum)}</span>
                                  </button>
                                  {waHref && (
                                    <a
                                      href={waHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => handleLogOutreach(lead, primaryNum, 'WHATSAPP')}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#EAF7EF] text-[#15803D] border border-[#BBF7D0] font-bold no-underline"
                                    >
                                      <Send size={11} />
                                      <span>WhatsApp</span>
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(primaryNum);
                                      toast.success(`Copied ${formatPhoneForDisplay(primaryNum)}`);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#DCD5C4] text-[#111111] font-semibold cursor-pointer"
                                  >
                                    <Copy size={11} />
                                    <span>Copy Phone</span>
                                  </button>
                                </>
                              )}
                              {lead.website && (
                                <a
                                  href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#DCD5C4] text-[#111111] font-semibold no-underline"
                                >
                                  <Globe size={11} />
                                  <span>Website</span>
                                </a>
                              )}
                              {lead.mapsUrl && (
                                <a
                                  href={lead.mapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#DCD5C4] text-[#111111] font-semibold no-underline"
                                >
                                  <MapPin size={11} />
                                  <span>Google Maps</span>
                                </a>
                              )}
                              {lead.address && (
                                <span className="text-[#666258] inline-flex items-center gap-1">
                                  <MapPin size={11} className="shrink-0" />
                                  {lead.address}
                                </span>
                              )}
                            </div>
                          )}
                          {lead.bossNotes && (
                            <div className="mt-2.5 p-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11.5px] text-[#78350F]">
                              <span className="font-bold">Manager Note: </span>
                              {lead.bossNotes}
                            </div>
                          )}
                          <div className="mt-3">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#8B8778]">
                                Contact Method:
                              </span>
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border"
                                style={
                                  contactChannels.mode === 'NONE'
                                    ? { background: '#F4F1EC', color: '#666258', borderColor: '#DCD5C4' }
                                    : contactChannels.viaText && !contactChannels.viaCall
                                    ? { background: '#ECFDF5', color: '#15803D', borderColor: '#BBF7D0' }
                                    : { background: '#EFF6FF', color: '#1D4ED8', borderColor: '#BFDBFE' }
                                }
                              >
                                {contactChannels.label}
                              </span>
                            </div>
                            <LeadCallHistory
                              callSessions={lead.callSessions}
                              outreachLogs={lead.outreachLogs}
                              isLoading={hydratingLeadId === lead.id}
                              compact
                            />
                          </div>
                          {lead.siteVisits && lead.siteVisits.length > 0 && (
                            <div className="mt-3">
                              <LeadSiteVisitsSection
                                siteVisits={lead.siteVisits}
                                onPreviewPhoto={setPreviewPhoto}
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col gap-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#8B8778]">
                            Quick Assignment
                          </div>
                          <select
                            value={lead.assignedTo?.id || '__UNASSIGN__'}
                            onChange={(e) => {
                              const nextVal =
                                e.target.value === '__UNASSIGN__' ? null : e.target.value;
                              handleAssignLeads([lead.id], nextVal);
                            }}
                            className="h-9 px-2.5 rounded-lg border border-[#DCD5C4] bg-white text-[12px] font-semibold text-[#111111]"
                          >
                            <option value="__UNASSIGN__">Unassign (General Queue)</option>
                            {salespersons.map((sp) => (
                              <option key={sp.id} value={sp.id}>
                                {sp.name} ({sp.employeeCode})
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setInspectLeadId(lead.id)}
                            className="mt-1 px-3 py-2 rounded-lg bg-[#000000] text-white text-[12px] font-bold cursor-pointer"
                          >
                            More Info
                          </button>

                          <button
                            type="button"
                            onClick={() => setNoteModalLead(lead)}
                            className="px-3 py-2 rounded-lg bg-white border border-[#DCD5C4] text-[#111111] text-[12px] font-bold cursor-pointer"
                          >
                            Edit Manager Note
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>

        {/* Pagination Footer */}
        <div className="le-pagination-bar">
          {canUseBatchView && displayedViewMode === 'batch' ? (
            <>
              <div className="relative flex flex-wrap items-center gap-2">
                <div>
                  Batch <strong>{batchView?.batchIndex || 1}</strong> of{' '}
                  <strong>{batchView?.totalBatches || 1}</strong>
                  {batchView?.currentBatch ? (
                    <>
                      {' · '}
                      <span className="font-semibold text-[#111111]">
                        {batchView.currentBatch.displayName}
                      </span>{' '}
                      ({displayedLeads.length} leads)
                    </>
                  ) : null}
                </div>

                {(batchView?.batches?.length || 0) > 1 && (
                  <div className="relative" ref={batchPickerRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setBatchPickerOpen((o) => !o);
                        setBatchPickerSearch('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCD5C4] text-[11.5px] font-bold text-[#111111] cursor-pointer"
                    >
                      <Layers size={12} />
                      <span>Jump to Batch</span>
                      <ChevronDown size={12} />
                    </button>

                    {batchPickerOpen && batchView && (
                      <div className="le-batch-picker-pop">
                        <div className="p-2 border-b border-[#F0ECE4] flex items-center gap-2 bg-[#FAF8F5]">
                          <Search size={13} className="text-[#8B8778]" />
                          <input
                            type="text"
                            value={batchPickerSearch}
                            onChange={(e) => setBatchPickerSearch(e.target.value)}
                            placeholder="Filter batches by name or zone..."
                            autoFocus
                            className="flex-1 bg-transparent text-[12px] text-[#111111] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setBatchPickerOpen(false)}
                            className="text-[#8B8778] cursor-pointer"
                            aria-label="Close batch picker"
                          >
                            <X size={13} />
                          </button>
                        </div>
                        <div className="overflow-y-auto divide-y divide-[#F0ECE4]">
                          {batchView.batches
                            .filter((b) => {
                              const q = batchPickerSearch.trim().toLowerCase();
                              if (!q) return true;
                              return `${b.displayName} ${b.zone} ${b.category} ${b.query}`
                                .toLowerCase()
                                .includes(q);
                            })
                            .map((b) => {
                              const isCurrent = batchView.currentBatch?.id === b.id;
                              return (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedBatchId(b.id);
                                    setEditingBatchName(false);
                                    setBatchPickerOpen(false);
                                    toolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                  }}
                                  className="w-full text-left px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#FAF8F5] cursor-pointer"
                                  style={isCurrent ? { background: '#000000', color: '#FFFFFF' } : undefined}
                                >
                                  <div className="min-w-0">
                                    <div className="text-[12px] font-bold truncate">{b.displayName}</div>
                                    <div
                                      className="text-[10.5px] truncate"
                                      style={{ color: isCurrent ? '#DCD5C4' : '#8B8778' }}
                                    >
                                      {b.zone} · {b.leadCount} leads
                                    </div>
                                  </div>
                                  {isCurrent && <Check size={13} />}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={(batchView?.batchIndex || 1) <= 1 || isLoading}
                  onClick={() => {
                    const nextIdx = Math.max(1, (batchView?.batchIndex || 1) - 1);
                    setSelectedBatchId(null);
                    setEditingBatchName(false);
                    setBatchPage(nextIdx);
                    toolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[12px] font-bold text-[#111111] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={13} />
                  <span>Prev Batch</span>
                </button>
                <button
                  type="button"
                  disabled={(batchView?.batchIndex || 1) >= (batchView?.totalBatches || 1) || isLoading}
                  onClick={() => {
                    const maxBatches = batchView?.totalBatches || 1;
                    const nextIdx = Math.min(maxBatches, (batchView?.batchIndex || 1) + 1);
                    setSelectedBatchId(null);
                    setEditingBatchName(false);
                    setBatchPage(nextIdx);
                    toolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[12px] font-bold text-[#111111] disabled:opacity-40 cursor-pointer"
                >
                  <span>Next Batch</span>
                  <ChevronRight size={13} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                Showing page <strong>{pagination.page}</strong> of{' '}
                <strong>{pagination.totalPages}</strong> ({pagination.totalCount} leads)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || isLoading}
                  onClick={() => {
                    setCurrentPage((p) => Math.max(1, p - 1));
                    toolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[12px] font-bold text-[#111111] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={13} />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages || isLoading}
                  onClick={() => {
                    setCurrentPage((p) => Math.min(pagination.totalPages, p + 1));
                    toolbarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#DCD5C4] text-[12px] font-bold text-[#111111] disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight size={13} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 5. Manager Bulk Action Bar (includes Unassign + Delete) */}
      {isManagerOrAdmin && selectedLeadIds.size > 0 && (
        <div className="le-bulk-bar">
          <span className="text-[12.5px] font-bold">
            {selectedLeadIds.size} selected
          </span>

          <select
            value={bulkAssignTarget}
            onChange={(e) => setBulkAssignTarget(e.target.value)}
            className="h-8 px-2.5 rounded-lg bg-[#1A1A1A] border border-[#444444] text-white text-[12px]"
          >
            <option value="">Choose caller or unassign...</option>
            <option value="__UNASSIGN__">Unassign (General Queue)</option>
            {salespersons.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name} ({sp.employeeCode})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!bulkAssignTarget}
            onClick={() =>
              handleAssignLeads(
                Array.from(selectedLeadIds),
                bulkAssignTarget === '__UNASSIGN__' ? null : bulkAssignTarget
              )
            }
            className="px-3 py-1.5 rounded-lg bg-[#FF7700] text-white text-[12px] font-bold cursor-pointer disabled:opacity-40"
          >
            Apply Assignment
          </button>

          {!confirmBulkDelete ? (
            <button
              type="button"
              onClick={() => setConfirmBulkDelete(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-[12px] font-bold cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Delete Selected</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDeleteLeads(Array.from(selectedLeadIds))}
                className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-[12px] font-bold cursor-pointer"
              >
                Confirm Delete ({selectedLeadIds.size})
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(false)}
                className="px-2.5 py-1.5 rounded-lg bg-[#333333] text-white text-[11.5px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setSelectedLeadIds(new Set());
              setConfirmBulkDelete(false);
            }}
            className="text-[#A39B8B] hover:text-white cursor-pointer"
            title="Clear selection"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* 6. Lazy Dynamic Modals */}
      {callerCardLead && (
        <CallerCardModal
          lead={callerCardLead}
          onClose={() => setCallerCardLeadId(null)}
          onCopyPhone={handleCopyPhone}
          onLogOutreach={handleLogOutreach}
          onUpdateStatus={handleUpdateLeadStatus}
          onAddNote={handleAddPersistentNote}
          onConvertLead={handleConvertToEnquiry}
          onStepLead={handleStepCallerLead}
          canStepPrev={callerIdx > 0}
          canStepNext={callerIdx >= 0 && callerIdx < displayedLeads.length - 1}
          canEditLead={canEditLead}
          canConvert={canConvert}
          isSuperAdmin={isSuperAdmin}
          onOpenEnquiry={handleOpenEnquiry}
          isUpdatingStatus={isUpdatingStatus}
          convertingId={convertingId}
          onHydrateLead={hydrateLeadInState}
          onPreviewPhoto={setPreviewPhoto}
          onToggleDnc={handleToggleDnc}
        />
      )}

      {inspectLead && (
        <LeadIntelDossierModal
          lead={inspectLead}
          isManagerOrAdmin={isManagerOrAdmin}
          isSuperAdmin={isSuperAdmin}
          onOpenEnquiry={handleOpenEnquiry}
          canEditLead={canEditLead || isManagerOrAdmin}
          canConvert={canConvert}
          canDeleteLead={canDeleteLead}
          salespersons={salespersons}
          onClose={() => setInspectLeadId(null)}
          onHydrateLead={hydrateLeadInState}
          onCopyPhone={handleCopyPhone}
          onLogOutreach={handleLogOutreach}
          onUpdateStatus={handleUpdateLeadStatus}
          onAssignLead={(id, target) => handleAssignLeads([id], target)}
          onToggleStar={handleTogglePriorityStar}
          onOpenAdminNote={(l) => setNoteModalLead(l)}
          onAddNote={handleAddPersistentNote}
          onConvertLead={handleConvertToEnquiry}
          onDeleteLead={(l) => handleDeleteLeads([l.id])}
          onToggleDnc={handleToggleDnc}
          onErasePii={handleEraseLeadPii}
          onPreviewPhoto={setPreviewPhoto}
          convertingId={convertingId}
        />
      )}

      {noteModalLead && (
        <AdminNoteModal
          lead={noteModalLead}
          onClose={() => setNoteModalLead(null)}
          onSave={handleSaveAdminNote}
        />
      )}

      {isManualModalOpen && (
        <AddManualLeadModal
          salespersons={salespersons}
          onClose={() => setIsManualModalOpen(false)}
          onCreated={(createdLead) => {
            setIsManualModalOpen(false);
            setLeads((prev) => [createdLead, ...prev.filter((l) => l.id !== createdLead.id)]);
            toast.success(`Lead ${createdLead.companyName} (${createdLead.leadCode}) added.`);
            fetchLeads();
          }}
        />
      )}

      {isGeneratorOpen && (
        <LeadGeneratorModal
          salespersons={salespersons}
          isStarting={isStartingJob}
          onClose={() => setIsGeneratorOpen(false)}
          onStartJob={handleStartJob}
        />
      )}

      {isAnalystModalOpen && (
        <AnalystActivityModal onClose={() => setIsAnalystModalOpen(false)} />
      )}

      {isTodayActivityOpen && (
        <SalesTodayActivityModal onClose={() => setIsTodayActivityOpen(false)} />
      )}

      {isAiModalOpen && (
        <AiQualifierModal
          pendingAiAuditCount={kpiStats.pendingAiAuditCount}
          aiOptimizedCount={kpiStats.aiOptimizedCount}
          onClose={() => setIsAiModalOpen(false)}
          onFilterPendingAi={() => {
            setAiPendingOnly(true);
            setCurrentPage(1);
          }}
        />
      )}

      {/* Site Photo Lightbox */}
      {previewPhoto && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1600,
            background: 'rgba(0,0,0,0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="relative max-w-3xl w-full text-center" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-[#000000] flex items-center justify-center shadow-lg cursor-pointer border border-[#DCD5C4]"
              aria-label="Close photo preview"
            >
              <X size={16} />
            </button>
            <img
              src={previewPhoto.url}
              alt={previewPhoto.caption || previewPhoto.originalName || 'Site photo'}
              className="max-h-[78vh] mx-auto rounded-xl object-contain"
            />
            {previewPhoto.caption && (
              <div className="text-white text-[13px] mt-3">{previewPhoto.caption}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
