'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  Sparkles, 
  Building2, 
  Phone, 
  MessageSquare, 
  Copy, 
  Check, 
  Search, 
  Download, 
  Table, 
  LayoutGrid, 
  UserCheck, 
  MapPin, 
  Briefcase, 
  ExternalLink, 
  RefreshCw, 
  Eye, 
  X,
  Layers,
  Armchair,
  CheckCircle2,
  Filter,
  Info,
  Globe
} from 'lucide-react';

interface LabeledPhone {
  number: string;
  type: string;
  source: string;
  label: string;
}

interface LabeledEmail {
  email: string;
  source: string;
  verified: boolean;
}

interface DecisionMakerEntry {
  name: string;
  title: string;
  department?: string;
  din?: string;
  appointedAt?: string;
  phone?: string;
  email?: string;
  emailVerified?: boolean;
  linkedinUrl?: string;
  source: string;
  confidence?: string;
}

interface ExtractedLead {
  id: string;
  leadCode: string;
  companyName: string;
  contactPerson: string | null;
  jobTitle: string;
  decisionMakers: DecisionMakerEntry[];
  decisionMakerSource: string | null;
  category: string;
  buildingName: string;
  estimatedDesks: string;
  phone: string;
  primaryPhoneLabel: string;
  primaryPhoneType: string;
  labeledPhones: LabeledPhone[];
  labeledEmails: LabeledEmail[];
  mcaIntel: {
    cin?: string;
    incorporationDate?: string;
    companyAgeYears?: number;
    paidUpCapital?: string;
    registeredEmail?: string;
    zaubaUrl?: string;
  } | null;
  indiamartIntel?: {
    proprietorName?: string;
    gstin?: string;
    establishedYear?: string;
    employeeBand?: string;
    annualTurnover?: string;
    profileUrl?: string;
  } | null;
  gstinIntel?: {
    gstin: string;
    stateCode: string;
    entityTypeCode: string;
    entityTypeLabel: string;
  } | null;
  smtpCatchAll?: boolean;
  productFit?: string[];
  buyerSignals?: { code: string; label: string; points: number }[];
  intentScore?: number;
  isPrimaryCorpItTarget?: boolean;
  companySummary: string | null;
  linkedinCompanyUrl: string | null;
  mapsUrl: string | null;
  rating: number | null;
  reviewCount: number | null;
  isDirectMobile: boolean;
  email: string | null;
  website: string | null;
  address: string | null;
  city: string;
  leadTier: string;
  totalScore: number;
  aiAudited: boolean;
  aiModel: string | null;
  promptSent: string | null;
  rawResponse: string | null;
  createdAt: string;
}

export default function LeadsExplorerPage() {
  const [leads, setLeads] = useState<ExtractedLead[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [scope, setScope] = useState<'gemini_new' | 'all'>('gemini_new');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedArea, setSelectedArea] = useState<string>('ALL');
  const [selectedArchetype, setSelectedArchetype] = useState<string>('ALL');
  const [selectedBuilding, setSelectedBuilding] = useState<string>('ALL');
  const [selectedProductFit, setSelectedProductFit] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'CORP_IT_PRIORITY' | 'INTENT_SCORE' | 'QUALITY_SCORE' | 'NEWEST'>('CORP_IT_PRIORITY');
  const [corpItOnly, setCorpItOnly] = useState<boolean>(false);
  const [directMobileOnly, setDirectMobileOnly] = useState<boolean>(false);
  const [highIntentOnly, setHighIntentOnly] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeModalLead, setActiveModalLead] = useState<ExtractedLead | null>(null);
  const [hygiene, setHygiene] = useState<{
    status: string;
    metrics?: {
      totalLabeledPhones: number;
      totalEmailsExtracted: number;
      totalDecisionMakers: number;
      mcaEnrichedCount: number;
      gstinCount: number;
      activeHiringCount: number;
    };
    hygiene?: {
      duplicatePhoneGroups: number;
      brokenAclkUrls: number;
      placeholderNamesCount: number;
      outreachScriptLeftovers: number;
    };
  } | null>(null);
  const [stats, setStats] = useState({
    geminiNewCount: 0,
    historicCount: 0,
    totalAllCount: 0,
    directMobileCount: 0,
    directMobilePct: '0',
    namedFoundersCount: 0,
    highIntentCount: 0
  });

  useEffect(() => {
    fetchLeads(scope);
  }, [scope]);

  const fetchLeads = async (currentScope: 'gemini_new' | 'all') => {
    setLoading(true);
    try {
      const res = await fetch(`/api/leads-explorer?scope=${currentScope}`);
      const data = await res.json();
      if (data.hygieneSummary) {
        setHygiene(data.hygieneSummary);
      }
      if (data.leads) {
        setLeads(data.leads);
        setStats({
          geminiNewCount: data.geminiNewCount ?? 0,
          historicCount: data.historicCount ?? 0,
          totalAllCount: data.totalAllCount ?? 0,
          directMobileCount: data.directMobileCount ?? 0,
          directMobilePct: data.directMobilePct ?? '0',
          namedFoundersCount: data.namedFoundersCount ?? 0,
          highIntentCount: data.highIntentCount ?? 0
        });
      }
    } catch (err) {
      console.error('Failed to fetch explorer leads:', err);
    } finally {
      setLoading(false);
    }
  };

  const AREAS = [
    { id: 'ALL', label: 'All Micro-Markets' },
    { id: 'Prahlad Nagar', label: 'Prahlad Nagar' },
    { id: 'SG Highway', label: 'SG Highway' },
    { id: 'Sindhu Bhavan', label: 'Sindhu Bhavan Road' },
    { id: 'Bodakdev', label: 'Bodakdev & Thaltej' },
    { id: 'Makarba', label: 'Makarba' },
    { id: 'GIFT City', label: 'GIFT City' },
    { id: 'InfoCity', label: 'InfoCity Gandhinagar' },
    { id: 'CG Road', label: 'C.G. Road & Navrangpura' },
    { id: 'GIDC', label: 'GIDC & Industrial Estates' },
  ];

  const ARCHETYPES = [
    { id: 'ALL', label: 'All B2B Verticals' },
    { id: 'TECH_HUB', label: 'Tech & SaaS Hubs' },
    { id: 'CORPORATE_HQ', label: 'Corporate HQ' },
    { id: 'INDUSTRIAL_FACTORY', label: 'Factories & GIDC' },
    { id: 'EDU_INSTITUTE', label: 'Edu & Hostels' },
    { id: 'HEALTHCARE_LAB', label: 'Hospitals & Labs' },
    { id: 'PROFESSIONAL_PRACTICE', label: 'CA & Legal Practices' },
    { id: 'CLIENT_CONSULTANCY', label: 'Consultancies' },
    { id: 'ARCHITECT_PMC', label: 'Commercial Architects' },
    { id: 'COWORKING', label: 'Shared & Coworking' },
  ];

  const topBuildings = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of leads) {
      const b = l.buildingName?.trim();
      if (!b || /standalone|unspecified|commercial office suite/i.test(b)) continue;
      counts.set(b, (counts.get(b) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  }, [leads]);

  const PRODUCT_FIT_OPTIONS = [
    'ALL',
    'Workstations',
    'Executive & Staff Desks',
    'Mobile Compactors & Storage',
    'Steel Lockers & Almirahs',
    'Hospital & Lab Furniture',
    'Institutional & Hostel',
    'Canteen Seating',
    'Turnkey Office Interiors',
  ];

  // Filtered leads
  const filteredLeads = useMemo(() => {
    return leads.filter(lead => {
      if (selectedArea !== 'ALL') {
        const cityLower = (lead.city || '').toLowerCase();
        const addrLower = (lead.address || '').toLowerCase();
        const bldLower = (lead.buildingName || '').toLowerCase();
        const areaLower = selectedArea.toLowerCase();
        if (areaLower === 'gidc') {
          if (!/(gidc|sanand|changodar|vatva|naroda|bavla|chhatral|industrial)/i.test(`${cityLower} ${addrLower} ${bldLower}`)) {
            return false;
          }
        } else if (areaLower === 'bodakdev') {
          if (!/(bodakdev|thaltej)/i.test(`${cityLower} ${addrLower} ${bldLower}`)) {
            return false;
          }
        } else if (!cityLower.includes(areaLower) && !addrLower.includes(areaLower) && !bldLower.includes(areaLower)) {
          return false;
        }
      }

      if (selectedArchetype !== 'ALL') {
        if (lead.category !== selectedArchetype) return false;
      }

      if (selectedBuilding !== 'ALL' && lead.buildingName !== selectedBuilding) {
        return false;
      }

      if (selectedProductFit !== 'ALL' && !(lead.productFit || []).includes(selectedProductFit)) {
        return false;
      }

      if (corpItOnly && !lead.isPrimaryCorpItTarget && lead.category !== 'TECH_HUB' && lead.category !== 'CORPORATE_HQ') {
        return false;
      }

      if (directMobileOnly && !lead.isDirectMobile) {
        return false;
      }

      if (highIntentOnly && (!lead.buyerSignals || lead.buyerSignals.length === 0) && (lead.intentScore || 0) === 0) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = lead.companyName.toLowerCase().includes(q);
        const matchesPerson = (lead.contactPerson || '').toLowerCase().includes(q);
        const matchesBuilding = lead.buildingName.toLowerCase().includes(q);
        const matchesPhone = lead.phone.includes(q);
        const matchesSummary = (lead.companySummary || '').toLowerCase().includes(q);
        const matchesFit = (lead.productFit || []).join(' ').toLowerCase().includes(q);
        if (!matchesName && !matchesPerson && !matchesBuilding && !matchesPhone && !matchesSummary && !matchesFit) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'INTENT_SCORE') {
        return (b.intentScore || 0) - (a.intentScore || 0) || b.totalScore - a.totalScore;
      }
      if (sortBy === 'QUALITY_SCORE') {
        return b.totalScore - a.totalScore || (b.intentScore || 0) - (a.intentScore || 0);
      }
      if (sortBy === 'CORP_IT_PRIORITY') {
        const aPrio = a.isPrimaryCorpItTarget || a.category === 'TECH_HUB' || a.category === 'CORPORATE_HQ' ? 1 : 0;
        const bPrio = b.isPrimaryCorpItTarget || b.category === 'TECH_HUB' || b.category === 'CORPORATE_HQ' ? 1 : 0;
        if (aPrio !== bPrio) return bPrio - aPrio;
        return (b.intentScore || 0) - (a.intentScore || 0) || b.totalScore - a.totalScore;
      }
      return 0; // NEWEST preserves backend ORDER BY created_at DESC
    });
  }, [leads, selectedArea, selectedArchetype, selectedBuilding, selectedProductFit, sortBy, corpItOnly, directMobileOnly, highIntentOnly, searchQuery]);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2200);
  };

  const handleExportCSV = () => {
    const headers = [
      'Lead Code',
      'Company Name',
      'Commercial Tower / Estate',
      'Area',
      'Primary Decision Maker',
      'Designation',
      'Owner Source',
      'All Decision Makers',
      'Primary Phone',
      'Phone Label',
      'All Phones',
      'Email',
      'All Emails',
      'Website',
      'Company LinkedIn',
      'MCA CIN',
      'GSTIN',
      'IndiaMART Workforce',
      'Workspace Archetype',
      'Seating Scale',
      'D-furn Product Fit',
      'Buyer Intent Signals',
      'Company Summary',
      'Lead Tier',
      'Quality Score'
    ];

    const rows = filteredLeads.map(l => [
      `"${l.leadCode}"`,
      `"${l.companyName.replace(/"/g, '""')}"`,
      `"${l.buildingName.replace(/"/g, '""')}"`,
      `"${l.city.replace(/"/g, '""')}"`,
      `"${(l.contactPerson || 'Not Publicly Listed').replace(/"/g, '""')}"`,
      `"${l.jobTitle.replace(/"/g, '""')}"`,
      `"${l.decisionMakerSource || '–'}"`,
      `"${(l.decisionMakers || []).map(d => `${d.name} (${d.title})`).join(' | ').replace(/"/g, '""')}"`,
      `"${l.phone}"`,
      `"${l.primaryPhoneLabel || ''}"`,
      `"${(l.labeledPhones || []).map(p => `${p.number} [${p.label}]`).join(' | ').replace(/"/g, '""')}"`,
      `"${l.email || ''}"`,
      `"${(l.labeledEmails || []).map(e => `${e.email} [${e.source}]`).join(' | ').replace(/"/g, '""')}"`,
      `"${l.website || ''}"`,
      `"${l.linkedinCompanyUrl || ''}"`,
      `"${l.mcaIntel?.cin || ''}"`,
      `"${l.gstinIntel?.gstin || l.indiamartIntel?.gstin || ''}"`,
      `"${l.indiamartIntel?.employeeBand || ''}"`,
      `"${l.category}"`,
      `"${l.estimatedDesks}"`,
      `"${(l.productFit || []).join(' · ').replace(/"/g, '""')}"`,
      `"${(l.buyerSignals || []).map(s => s.label).join(' · ').replace(/"/g, '""')}"`,
      `"${(l.companySummary || '').replace(/"/g, '""')}"`,
      `"${l.leadTier}"`,
      l.totalScore
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `dfurn_${scope === 'gemini_new' ? 'verified_gemini_leads' : 'all_leads'}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 sm:p-8">
      <div className="max-w-[1600px] mx-auto space-y-6">
        
        {/* TOP COMMAND HERO */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 relative overflow-hidden">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-96 h-96 bg-orange-500/15 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-amber-600 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/25 border border-orange-400/30">
                <Sparkles size={28} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="px-3 py-0.5 text-[10px] font-black uppercase tracking-widest rounded-full bg-orange-500/20 text-orange-300 border border-orange-400/30">
                    {scope === 'gemini_new' ? 'New Hybrid Scraper Batch' : 'Complete Historical Database'}
                  </span>
                  <span className="px-3 py-0.5 text-[10px] font-black uppercase tracking-widest rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    Direct-to-Owner · Zero Middlemen
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                    <Sparkles size={11} /> Google Gemini Flash Enriched
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {scope === 'gemini_new'
                    ? `${stats.geminiNewCount} B2B Workspace Leads (v3 Verified Intelligence)`
                    : `All ${stats.totalAllCount} Leads in Database`}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl leading-relaxed">
                  {scope === 'gemini_new'
                    ? `Verified Google Maps contacts, GSTIN/CIN & headcount extraction, MCA/ROC directors, hiring intent signals, and D'furn B2B product-fit tags.`
                    : `Showing the full database (${stats.geminiNewCount} active batch + ${stats.historicCount} historical records).`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              <button
                onClick={() => fetchLeads(scope)}
                className="p-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition-colors flex items-center gap-2 text-xs font-semibold"
                title="Refresh leads list"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                <span>Refresh</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-600/20 font-bold text-xs flex items-center gap-2 transition-all active:scale-95"
              >
                <Download size={15} />
                <span>Export CSV ({filteredLeads.length})</span>
              </button>

              {/* View Switcher */}
              <div className="flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700">
                <button
                  onClick={() => setViewMode('table')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    viewMode === 'table' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Table size={14} />
                  <span>Table View</span>
                </button>
                <button
                  onClick={() => setViewMode('cards')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    viewMode === 'cards' ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid size={14} />
                  <span>Cards View</span>
                </button>
              </div>
            </div>
          </div>

          {/* DATASET SCOPE SWITCHER BAR */}
          <div className="mt-6 pt-5 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 bg-slate-900/90 p-1.5 rounded-2xl border border-slate-700">
              <button
                onClick={() => setScope('gemini_new')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                  scope === 'gemini_new'
                    ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Sparkles size={14} />
                <span>New Gemini AI Leads ({stats.geminiNewCount})</span>
              </button>

              <button
                onClick={() => setScope('all')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                  scope === 'all'
                    ? 'bg-slate-700 text-white shadow-md'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Layers size={14} />
                <span>All Historic Leads ({stats.totalAllCount})</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-400 bg-slate-800/60 px-3.5 py-1.5 rounded-xl border border-slate-700/60">
              <Info size={14} className="text-orange-400 shrink-0" />
              <span>
                {scope === 'gemini_new'
                  ? `Filtering exclusively to the ${stats.geminiNewCount} workspace leads harvested with your new Gemini Flash key.`
                  : `Showing all ${stats.totalAllCount} leads (including ${stats.historicCount} prior test records).`}
              </span>
            </div>
          </div>

          {/* Operational Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-5 border-t border-slate-800/60">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {scope === 'gemini_new' ? 'New Gemini Leads' : 'Total Leads in DB'}
              </div>
              <div className="text-2xl sm:text-3xl font-black text-white mt-0.5">{leads.length} Leads</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Direct Mobiles</div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-0.5">
                {stats.directMobileCount} ({stats.directMobilePct}%)
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Real Human Founders</div>
              <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-0.5">{stats.namedFoundersCount} Identified</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-400">MCA · Hiring · Emails</div>
              <div className="text-2xl sm:text-3xl font-black text-purple-300 mt-0.5">
                {hygiene?.metrics ? `${hygiene.metrics.mcaEnrichedCount} MCA · ${hygiene.metrics.activeHiringCount} Hiring` : 'Live Verified'}
              </div>
            </div>
          </div>

          {hygiene?.hygiene && (
            <div className="mt-4 pt-3 border-t border-slate-800/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <div className="flex flex-wrap items-center gap-3">
                <span className={`px-2 py-0.5 rounded font-black text-[10px] ${
                  hygiene.status === 'PASS' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-orange-500/20 text-orange-300'
                }`}>
                  HYGIENE AUDIT: {hygiene.status}
                </span>
                <span>{hygiene.metrics?.totalLabeledPhones ?? 0} Labeled Phones</span>
                <span>·</span>
                <span>{hygiene.metrics?.totalEmailsExtracted ?? 0} Emails</span>
                <span>·</span>
                <span>{hygiene.metrics?.totalDecisionMakers ?? 0} Directors/Owners</span>
                <span>·</span>
                <span>{hygiene.metrics?.gstinCount ?? 0} GSTINs</span>
              </div>
              <div className="text-[10px] font-mono text-slate-400">
                Dupes: {hygiene.hygiene.duplicatePhoneGroups} · Placeholders: {hygiene.hygiene.placeholderNamesCount} · Broken URLs: {hygiene.hygiene.brokenAclkUrls} · Scripts: {hygiene.hygiene.outreachScriptLeftovers}
              </div>
            </div>
          )}
        </div>

        {/* FILTERS & SEARCH CONTROL BAR */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
          {/* Area Selector */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <MapPin size={13} className="text-orange-500" />
              <span>Filter by Target Area:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {AREAS.map(area => (
                <button
                  key={area.id}
                  onClick={() => setSelectedArea(area.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedArea === area.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {area.label}
                </button>
              ))}
            </div>
          </div>

          {/* Archetype Selector */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <Briefcase size={13} className="text-orange-500" />
              <span>Filter by Workspace Archetype:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {ARCHETYPES.map(arch => (
                <button
                  key={arch.id}
                  onClick={() => setSelectedArchetype(arch.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedArchetype === arch.id
                      ? 'bg-black text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {arch.label}
                </button>
              ))}
            </div>
          </div>

          {/* Product Fit Selector */}
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <Armchair size={13} className="text-orange-500" />
              <span>Filter by D&apos;furn B2B Product Fit:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRODUCT_FIT_OPTIONS.map(opt => (
                <button
                  key={opt}
                  onClick={() => setSelectedProductFit(opt)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedProductFit === opt
                      ? 'bg-black text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {opt === 'ALL' ? 'All Products' : opt}
                </button>
              ))}
            </div>
          </div>

          {/* Commercial Tower / GIDC Cluster Selector */}
          {topBuildings.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <Building2 size={13} className="text-orange-500" />
                <span>Commercial Towers & Industrial Clusters:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSelectedBuilding('ALL')}
                  className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all ${
                    selectedBuilding === 'ALL'
                      ? 'bg-black text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All Towers
                </button>
                {topBuildings.map(tb => (
                  <button
                    key={tb.name}
                    onClick={() => setSelectedBuilding(tb.name)}
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold transition-all ${
                      selectedBuilding === tb.name
                        ? 'bg-black text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {tb.name} ({tb.count})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search Bar & Mobile/Intent Checkboxes */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search company name, director, tower, phone, or D'furn product fit..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-orange-500 focus:outline-none transition-all"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-900 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={corpItOnly}
                  onChange={e => setCorpItOnly(e.target.checked)}
                  className="rounded border-slate-300 text-black focus:ring-black w-4 h-4"
                />
                <span>Corporate &amp; IT Priority Only</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={directMobileOnly}
                  onChange={e => setDirectMobileOnly(e.target.checked)}
                  className="rounded border-slate-300 text-black focus:ring-black w-4 h-4"
                />
                <span>Direct Mobiles Only</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={highIntentOnly}
                  onChange={e => setHighIntentOnly(e.target.checked)}
                  className="rounded border-slate-300 text-black focus:ring-black w-4 h-4"
                />
                <span>High Buying Intent ({stats.highIntentCount})</span>
              </label>

              <div className="text-xs text-slate-400 font-mono">
                Showing <strong className="text-slate-800">{filteredLeads.length}</strong> of {leads.length} leads
              </div>
            </div>
          </div>

          {/* Sort Pill Bar (Black active per D'furn UI mandate) */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">Priority Sort:</span>
            {[
              { id: 'CORP_IT_PRIORITY' as const, label: 'Corporate & IT Priority First' },
              { id: 'INTENT_SCORE' as const, label: 'Highest Buying Intent' },
              { id: 'QUALITY_SCORE' as const, label: 'Highest Quality Score' },
              { id: 'NEWEST' as const, label: 'Newest Scraped' },
            ].map(opt => (
              <button
                key={opt.id}
                onClick={() => setSortBy(opt.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  sortBy === opt.id
                    ? 'bg-black text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* DATA CONTAINER */}
        {loading ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-slate-200/80 shadow-xs">
            <RefreshCw size={36} className="animate-spin text-orange-500 mx-auto mb-3" />
            <h3 className="text-base font-extrabold text-slate-800">Loading {scope === 'gemini_new' ? 'Verified Gemini Leads' : 'All Leads'}...</h3>
            <p className="text-xs text-slate-400 mt-1">Fetching candidate records, MCA directors, LinkedIn links & labeled contact intelligence</p>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="bg-white rounded-3xl p-16 text-center border border-slate-200/80 shadow-xs">
            <Search size={32} className="text-slate-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-slate-700">No leads currently in this view</h3>
            <p className="text-xs text-slate-400 mt-1">Database is ready for a clean v2 harvest or clear your active search filters.</p>
          </div>
        ) : viewMode === 'table' ? (
          /* MASTER DATA TABLE VIEW */
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold tracking-wider text-[11px] uppercase border-b border-slate-800">
                    <th className="py-3.5 px-4"># / Code</th>
                    <th className="py-3.5 px-4 min-w-[200px]">Company Name</th>
                    <th className="py-3.5 px-4 min-w-[170px]">Commercial Tower</th>
                    <th className="py-3.5 px-4 min-w-[180px]">Decision Maker / Founder</th>
                    <th className="py-3.5 px-4 min-w-[140px]">Phone Number</th>
                    <th className="py-3.5 px-4 min-w-[130px]">Archetype</th>
                    <th className="py-3.5 px-4 min-w-[100px]">Seating</th>
                    <th className="py-3.5 px-4 min-w-[290px]">D&apos;furn Product Fit & Buying Signals</th>
                    <th className="py-3.5 px-4 text-center">Lead Intel</th>
                    <th className="py-3.5 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLeads.map((lead, idx) => {
                    const isCopied = copiedId === lead.id;

                    return (
                      <tr 
                        key={lead.id} 
                        onClick={() => setActiveModalLead(lead)}
                        className="hover:bg-amber-50/50 transition-colors group cursor-pointer"
                      >
                        {/* 1. Code */}
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-500 whitespace-nowrap">
                          <span className="bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                            {lead.leadCode}
                          </span>
                        </td>

                        {/* 2. Company Name */}
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-slate-900 leading-snug">
                            {lead.companyName}
                          </div>
                          {lead.companySummary && (
                            <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-1 max-w-[260px]" title={lead.companySummary}>
                              {lead.companySummary}
                            </div>
                          )}
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[240px]" title={lead.address || ''}>
                            {lead.city} · {lead.address ? lead.address.substring(0, 35) + '...' : ''}
                          </div>
                        </td>

                        {/* 3. Tower / Building */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">
                            <Building2 size={13} className="text-orange-500 shrink-0" />
                            <span>{lead.buildingName}</span>
                          </span>
                        </td>

                        {/* 4. Decision Maker */}
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <UserCheck size={14} className={lead.contactPerson ? 'text-orange-500 shrink-0' : 'text-slate-300 shrink-0'} />
                            <span className={lead.contactPerson ? 'text-slate-900' : 'text-slate-400 italic'}>
                              {lead.contactPerson || 'Not Publicly Listed'}
                            </span>
                            {lead.decisionMakerSource && (
                              <span className={`px-1.5 py-0.2 text-[9px] font-bold rounded ${
                                lead.decisionMakerSource === 'MCA_ZAUBACORP' ? 'bg-purple-100 text-purple-800' :
                                lead.decisionMakerSource.includes('LINKEDIN') ? 'bg-sky-100 text-sky-800' :
                                'bg-amber-100 text-amber-800'
                              }`}>
                                {lead.decisionMakerSource === 'MCA_ZAUBACORP' ? 'MCA·ROC' :
                                 lead.decisionMakerSource.includes('LINKEDIN') ? 'LinkedIn' : 'Web/AI'}
                              </span>
                            )}
                            {lead.decisionMakers && lead.decisionMakers.length > 1 && (
                              <span className="px-1.5 py-0.2 text-[9px] font-bold bg-slate-200 text-slate-700 rounded">
                                +{lead.decisionMakers.length - 1} more
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 pl-5">{lead.jobTitle}</div>
                        </td>

                        {/* 5. Phone & Honest Source Indicator */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 flex items-center gap-1.5">
                            {lead.isDirectMobile && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>}
                            <span>{lead.phone}</span>
                            {lead.labeledPhones && lead.labeledPhones.length > 1 && (
                              <span className="px-1.5 py-0.2 text-[9px] font-bold bg-slate-100 text-slate-600 rounded border border-slate-200">
                                +{lead.labeledPhones.length - 1}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-bold tracking-wider uppercase mt-0.5">
                            <span className={lead.isDirectMobile ? 'text-emerald-600' : 'text-slate-500'}>
                              {lead.primaryPhoneLabel || (lead.isDirectMobile ? 'Company Mobile' : 'Office Landline')}
                            </span>
                          </div>
                        </td>

                        {/* 6. Workspace Archetype */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`px-2 py-0.5 text-[10px] font-black rounded-md border ${
                            lead.category === 'TECH_HUB' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            lead.category === 'CORPORATE_HQ' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                            lead.category === 'PROFESSIONAL_PRACTICE' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                            lead.category === 'CLIENT_CONSULTANCY' ? 'bg-cyan-50 text-cyan-700 border-cyan-200' :
                            'bg-amber-50 text-amber-700 border-amber-200'
                          }`}>
                            {lead.category.replace('_', ' ')}
                          </span>
                        </td>

                        {/* 7. Seating Scale */}
                        <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Armchair size={13} className="text-blue-500" />
                            <span>{lead.estimatedDesks}</span>
                          </span>
                        </td>

                        {/* 8. D'furn Product Fit & Buying Intent Signals */}
                        <td className="py-3.5 px-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap gap-1">
                              {(lead.productFit || []).map((fit, fIdx) => (
                                <span
                                  key={fIdx}
                                  className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-bold"
                                >
                                  {fit}
                                </span>
                              ))}
                            </div>
                            {lead.buyerSignals && lead.buyerSignals.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {lead.buyerSignals.map((sig, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold"
                                  >
                                    {sig.label}
                                  </span>
                                ))}
                              </div>
                            )}
                            {lead.gstinIntel?.gstin && (
                              <div className="text-[10px] font-mono text-slate-500">
                                GSTIN: {lead.gstinIntel.gstin}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* 9. Lead Intel Inspector */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveModalLead(lead);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                            title="Inspect contacts, MCA data, and raw scrape evidence"
                          >
                            <Eye size={12} />
                            <span>Inspect</span>
                          </button>
                        </td>

                        {/* 10. Actions */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {lead.phone && (
                              <>
                                <button
                                  onClick={() => handleCopy(lead.id, lead.phone)}
                                  className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer"
                                  title="Copy primary phone"
                                >
                                  {isCopied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                                </button>

                                <a
                                  href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg border border-emerald-200"
                                  title="Open WhatsApp chat"
                                >
                                  <MessageSquare size={13} />
                                </a>

                                <a
                                  href={`tel:${lead.phone}`}
                                  className="p-1.5 text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200"
                                  title="Dial direct"
                                >
                                  <Phone size={13} />
                                </a>
                              </>
                            )}

                            {lead.website && (
                              <a
                                href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg border border-slate-200"
                                title="Website"
                              >
                                <ExternalLink size={13} />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* FLOATING ISLAND CARDS VIEW */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredLeads.map(lead => {
              const isCopied = copiedId === lead.id;

              return (
                <div 
                  key={lead.id}
                  onClick={() => setActiveModalLead(lead)}
                  className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                      <span className="font-mono text-[10px] font-extrabold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {lead.leadCode}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-black rounded-md bg-slate-900 text-white">
                        Tier {lead.leadTier}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                      {lead.companyName}
                    </h3>

                    <div className="flex items-center gap-2 mt-2 flex-wrap text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100 text-slate-800">
                        <Building2 size={13} className="text-orange-500" />
                        <span>{lead.buildingName}</span>
                      </span>

                      <span className="inline-flex items-center gap-1 font-semibold bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100 text-slate-800">
                        <Armchair size={13} className="text-blue-500" />
                        <span>{lead.estimatedDesks}</span>
                      </span>
                    </div>

                    {/* Decision Maker */}
                    <div className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <UserCheck size={14} className={lead.contactPerson ? 'text-orange-500' : 'text-slate-300'} />
                          <span className={lead.contactPerson ? '' : 'text-slate-400 italic'}>
                            {lead.contactPerson || 'Not Publicly Listed'}
                          </span>
                          {lead.decisionMakers && lead.decisionMakers.length > 1 && (
                            <span className="px-1.5 py-0.2 text-[9px] font-bold bg-slate-200 text-slate-700 rounded">
                              +{lead.decisionMakers.length - 1}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 pl-5">{lead.jobTitle}</div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs font-mono font-bold text-slate-900">{lead.phone}</div>
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${
                          lead.isDirectMobile ? 'text-emerald-600' : 'text-slate-500'
                        }`}>
                          {lead.primaryPhoneLabel || (lead.isDirectMobile ? 'Company Mobile' : 'Office Landline')}
                        </span>
                      </div>
                    </div>

                    {/* Company Summary, Product Fit & Buyer Signals */}
                    <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      {lead.companySummary && (
                        <p className="text-[11px] text-slate-700 leading-relaxed line-clamp-2">
                          {lead.companySummary}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-1">
                        {(lead.productFit || []).map((fit, fIdx) => (
                          <span key={fIdx} className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-bold">
                            {fit}
                          </span>
                        ))}
                        {(lead.buyerSignals || []).map((sig, sIdx) => (
                          <span key={sIdx} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                            {sig.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setActiveModalLead(lead)}
                      className="text-slate-500 hover:text-slate-900 font-bold flex items-center gap-1 text-[11px] cursor-pointer"
                    >
                      <Eye size={12} />
                      <span>Inspect</span>
                    </button>

                    <div className="flex items-center gap-2">
                      {lead.phone && (
                        <>
                          <a
                            href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 bg-emerald-500 text-white rounded-lg font-bold text-[11px]"
                          >
                            WhatsApp
                          </a>
                          <a
                            href={`tel:${lead.phone}`}
                            className="px-2.5 py-1 bg-slate-900 text-white rounded-lg font-bold text-[11px]"
                          >
                            Call
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* AI PROMPT & RESPONSE AUDIT MODAL */}
        {activeModalLead && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
            <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      AI Audit Inspector · {activeModalLead.companyName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Model: {activeModalLead.aiModel || 'gemini-3.5-flash / gemini-3.5-flash-lite'} · Code: {activeModalLead.leadCode}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setActiveModalLead(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-200 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-5 text-xs">
                {/* Extracted Facts Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Primary Owner / Director</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">{activeModalLead.contactPerson || 'Not Publicly Listed'}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Commercial Tower</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">{activeModalLead.buildingName}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Seating Scale</div>
                    <div className="font-extrabold text-slate-900 mt-0.5">{activeModalLead.estimatedDesks}</div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[10px] text-slate-400 font-bold uppercase">Primary Line Type</div>
                    <div className="font-extrabold text-emerald-600 mt-0.5">{activeModalLead.primaryPhoneLabel}</div>
                  </div>
                </div>

                {activeModalLead.companySummary && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed">
                    <span className="font-bold text-slate-900">What they do: </span>
                    {activeModalLead.companySummary}
                  </div>
                )}

                {/* All Verified Decision Makers (MCA / LinkedIn / Website) */}
                {activeModalLead.decisionMakers && activeModalLead.decisionMakers.length > 0 && (
                  <div>
                    <div className="font-bold text-slate-900 mb-2">Verified Decision Makers & Leadership ({activeModalLead.decisionMakers.length}):</div>
                    <div className="space-y-2">
                      {activeModalLead.decisionMakers.map((dm, i) => (
                        <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <span>{dm.name}</span>
                              <span className="px-1.5 py-0.5 text-[9px] font-bold rounded bg-slate-200 text-slate-700">{dm.source}</span>
                              {dm.din && <span className="text-[10px] font-mono text-slate-500">DIN: {dm.din}</span>}
                            </div>
                            <div className="text-[11px] text-slate-500">{dm.title}{dm.email ? ` · ${dm.email}` : ''}</div>
                          </div>
                          {dm.linkedinUrl && (
                            <a href={dm.linkedinUrl} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-sky-600 text-white rounded-lg text-[10px] font-bold hover:bg-sky-700">
                              Open LinkedIn
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* All Verified Company Phones, Emails & MCA / LinkedIn Links */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">All Labeled Company Phones</div>
                    {(activeModalLead.labeledPhones || []).map((lp, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono font-bold text-slate-900">{lp.number}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(`${activeModalLead.id}-${i}`, lp.number)}
                            className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded cursor-pointer"
                            title={`Copy ${lp.number}`}
                          >
                            {copiedId === `${activeModalLead.id}-${i}` ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                          </button>
                          <a
                            href={`tel:${lp.number}`}
                            className="p-1 text-slate-700 hover:text-black hover:bg-slate-200/70 rounded"
                            title={`Call ${lp.number}`}
                          >
                            <Phone size={11} />
                          </a>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 text-[10px] shrink-0">{lp.label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Emails, MCA & Company Links</div>
                    {(activeModalLead.labeledEmails || []).length > 0 ? (
                      activeModalLead.labeledEmails.map((le, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono text-slate-900 truncate">{le.email}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[9px] text-slate-600">{le.source}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-slate-400 italic">No email listed</div>
                    )}
                    {activeModalLead.mcaIntel?.cin && (
                      <div className="pt-1 border-t border-slate-200 text-[10px] text-slate-600">
                        CIN: <strong>{activeModalLead.mcaIntel.cin}</strong>
                        {activeModalLead.mcaIntel.companyAgeYears ? ` · ${activeModalLead.mcaIntel.companyAgeYears} yrs` : ''}
                        {activeModalLead.mcaIntel.paidUpCapital ? ` · Capital ${activeModalLead.mcaIntel.paidUpCapital}` : ''}
                      </div>
                    )}
                    {activeModalLead.gstinIntel?.gstin && (
                      <div className="pt-1 border-t border-slate-200 text-[10px] text-slate-600">
                        GSTIN: <strong>{activeModalLead.gstinIntel.gstin}</strong> · {activeModalLead.gstinIntel.entityTypeLabel}
                      </div>
                    )}
                    {activeModalLead.indiamartIntel && (
                      <div className="pt-1 border-t border-slate-200 text-[10px] text-slate-600">
                        IndiaMART: {activeModalLead.indiamartIntel.employeeBand || 'Verified Supplier'}
                        {activeModalLead.indiamartIntel.annualTurnover ? ` · ${activeModalLead.indiamartIntel.annualTurnover}` : ''}
                        {activeModalLead.indiamartIntel.establishedYear ? ` · Est. ${activeModalLead.indiamartIntel.establishedYear}` : ''}
                      </div>
                    )}
                    {activeModalLead.smtpCatchAll && (
                      <div className="text-[10px] text-amber-700 font-semibold">
                        Catch-all mail server detected (email patterns withheld to prevent false verification)
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {activeModalLead.linkedinCompanyUrl && (
                        <a href={activeModalLead.linkedinCompanyUrl} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-sky-700 hover:underline">
                          Company LinkedIn ↗
                        </a>
                      )}
                      {activeModalLead.mcaIntel?.zaubaUrl && (
                        <a href={activeModalLead.mcaIntel.zaubaUrl} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-purple-700 hover:underline">
                          MCA Record ↗
                        </a>
                      )}
                      {activeModalLead.indiamartIntel?.profileUrl && (
                        <a href={activeModalLead.indiamartIntel.profileUrl} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-teal-700 hover:underline">
                          IndiaMART Profile ↗
                        </a>
                      )}
                      {activeModalLead.mapsUrl && (
                        <a href={activeModalLead.mapsUrl} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-orange-700 hover:underline">
                          Google Maps ↗
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* D'furn B2B Fit, Intent Signals & Same-Building Cluster */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[10px] font-bold uppercase text-slate-500">D&apos;furn Product Fit & Buying Signals</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(activeModalLead.productFit || []).map((fit, idx) => (
                      <span key={idx} className="px-2.5 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-bold">
                        {fit}
                      </span>
                    ))}
                    {(activeModalLead.buyerSignals || []).map((sig, idx) => (
                      <span key={idx} className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                        {sig.label}
                      </span>
                    ))}
                  </div>
                  {activeModalLead.buildingName && !/standalone|unspecified|commercial office suite/i.test(activeModalLead.buildingName) && (
                    <div className="pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                      <span className="font-bold text-slate-800">Other companies in {activeModalLead.buildingName}: </span>
                      {leads
                        .filter(l => l.id !== activeModalLead.id && l.buildingName === activeModalLead.buildingName)
                        .slice(0, 6)
                        .map(l => l.companyName)
                        .join(' · ') || 'None else in current batch'}
                    </div>
                  )}
                </div>

                {/* Exact Prompt Sent to Gemini */}
                <div>
                  <div className="font-bold text-slate-900 mb-1 flex items-center justify-between">
                    <span>1. Exact Prompt Sent to Google Gemini API:</span>
                    <button
                      onClick={() => handleCopy('prompt', activeModalLead.promptSent || 'Prompt not logged')}
                      className="text-[10px] text-orange-600 hover:underline flex items-center gap-1 font-mono"
                    >
                      <Copy size={11} /> Copy Prompt
                    </button>
                  </div>
                  <pre className="p-4 bg-slate-900 text-slate-200 rounded-2xl text-[11px] font-mono whitespace-pre-wrap max-h-56 overflow-y-auto border border-slate-800">
                    {activeModalLead.promptSent || 'Prompt not logged for historic record.'}
                  </pre>
                </div>

                {/* Raw JSON Response */}
                {activeModalLead.rawResponse && (
                  <div>
                    <div className="font-bold text-slate-900 mb-1">2. Raw Gemini Structured JSON Response:</div>
                    <pre className="p-4 bg-slate-900 text-emerald-300 rounded-2xl text-[11px] font-mono whitespace-pre-wrap max-h-48 overflow-y-auto border border-slate-800">
                      {activeModalLead.rawResponse}
                    </pre>
                  </div>
                )}
              </div>

              {/* Modal Action Bar Footer */}
              <div className="p-4 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {activeModalLead.phone && (
                    <>
                      <a
                        href={`tel:${activeModalLead.phone}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-black hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-colors"
                      >
                        <Phone size={13} />
                        <span>Call {activeModalLead.phone}</span>
                      </a>
                      <a
                        href={`https://wa.me/${activeModalLead.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-colors"
                      >
                        <MessageSquare size={13} />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopy(activeModalLead.id, activeModalLead.phone)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-bold text-xs rounded-xl cursor-pointer transition-colors"
                      >
                        {copiedId === activeModalLead.id ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                        <span>{copiedId === activeModalLead.id ? 'Copied!' : 'Copy Phone'}</span>
                      </button>
                    </>
                  )}
                  {activeModalLead.website && (
                    <a
                      href={activeModalLead.website.startsWith('http') ? activeModalLead.website : `https://${activeModalLead.website}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-colors"
                    >
                      <Globe size={13} />
                      <span>Website</span>
                    </a>
                  )}
                  {activeModalLead.mapsUrl && (
                    <a
                      href={activeModalLead.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs rounded-xl transition-colors"
                    >
                      <MapPin size={13} />
                      <span>Google Maps</span>
                    </a>
                  )}
                </div>
                <button
                  onClick={() => setActiveModalLead(null)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-900 font-bold text-xs rounded-xl cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
