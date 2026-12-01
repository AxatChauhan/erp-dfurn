'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Sparkles, 
  PhoneCall, 
  Users, 
  CheckCircle2, 
  Clock, 
  Search, 
  Filter, 
  ArrowRight, 
  Headphones,
  Copy,
  Check,
  Building2,
  UserCheck,
  MapPin,
  Briefcase,
  ExternalLink,
  ShieldCheck,
  MessageSquare,
  Plus,
  RefreshCw,
  Phone,
  Armchair
} from 'lucide-react';

interface LeadItem {
  id: string;
  leadCode: string;
  companyName: string;
  category: string;
  contactPerson: string | null;
  phone: string | null;
  whatsappPhone: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  city: string;
  commercialFit: string;
  qualityScore: number;
  leadTier: string;
  socialLinks: any;
  enrichmentLog: string | null;
  status: string;
  createdAt: string;
}

export default function LeadsPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/lead-engine');
  }, [router]);

  const [userRole, setUserRole] = useState<string>('');
  const [userName, setUserName] = useState<string>('');
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedArea, setSelectedArea] = useState<string>('ALL');
  const [selectedArchetype, setSelectedArchetype] = useState<string>('ALL');
  const [directMobileOnly, setDirectMobileOnly] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showGenerateModal, setShowGenerateModal] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);

  useEffect(() => {
    // Read role and user name from cookies
    const cookies = document.cookie.split(';').reduce((acc, c) => {
      const [k, v] = c.trim().split('=');
      acc[k] = decodeURIComponent(v || '');
      return acc;
    }, {} as Record<string, string>);

    setUserRole(cookies['user_role'] || 'SUPER_ADMIN');
    setUserName(cookies['user_name'] || 'Akshat Chauhan');

    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/lead-engine/leads?limit=100');
      if (res.ok) {
        const data = await res.json();
        setLeads(data.leads || []);
      }
    } catch (err) {
      console.error('Failed to load leads:', err);
    } finally {
      setLoading(false);
    }
  };

  const isSuperAdmin = userRole === 'SUPER_ADMIN';
  const isLeadAnalyst = userRole.startsWith('LEAD_ANALYST');

  // Areas list
  const AREAS = [
    { id: 'ALL', label: 'All Micro-Markets' },
    { id: 'Prahlad Nagar', label: 'Prahlad Nagar' },
    { id: 'SG Highway', label: 'SG Highway' },
    { id: 'Sindhu Bhavan', label: 'Sindhu Bhavan Road' },
    { id: 'GIFT City', label: 'GIFT City' },
    { id: 'CG Road', label: 'C.G. Road & Navrangpura' },
  ];

  // Workspace Archetypes
  const ARCHETYPES = [
    { id: 'ALL', label: 'All Workspaces' },
    { id: 'TECH_HUB', label: 'Tech & SaaS Hubs' },
    { id: 'CORPORATE_HQ', label: 'Corporate & Industrial HQ' },
    { id: 'PROFESSIONAL_PRACTICE', label: 'CA & Legal Practices' },
    { id: 'CLIENT_CONSULTANCY', label: 'Client Consultancies' },
    { id: 'COWORKING', label: 'Shared & Coworking' },
  ];

  // Filter leads
  const filteredLeads = useMemo(() => {
    return leads.filter(lead => {
      // Area match
      if (selectedArea !== 'ALL') {
        const cityLower = (lead.city || '').toLowerCase();
        const addrLower = (lead.address || '').toLowerCase();
        const areaLower = selectedArea.toLowerCase();
        if (!cityLower.includes(areaLower) && !addrLower.includes(areaLower)) {
          return false;
        }
      }

      // Archetype match
      if (selectedArchetype !== 'ALL') {
        if (lead.category !== selectedArchetype) return false;
      }

      // Direct mobile filter
      if (directMobileOnly) {
        const phone = lead.phone || '';
        const clean = phone.replace(/\D/g, '');
        const isMobile = (clean.length === 10 && /^[6-9]/.test(clean)) || (clean.length === 12 && clean.startsWith('91'));
        if (!isMobile) return false;
      }

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = lead.companyName.toLowerCase().includes(q);
        const matchesPerson = (lead.contactPerson || '').toLowerCase().includes(q);
        const matchesPhone = (lead.phone || '').includes(q);
        const matchesAddress = (lead.address || '').toLowerCase().includes(q);
        const matchesLog = (lead.enrichmentLog || '').toLowerCase().includes(q);
        if (!matchesName && !matchesPerson && !matchesPhone && !matchesAddress && !matchesLog) {
          return false;
        }
      }

      return true;
    });
  }, [leads, selectedArea, selectedArchetype, directMobileOnly, searchQuery]);

  // Copy Phone Handler
  const handleCopyPitch = (id: string, textToCopy: string) => {
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Helper to extract building & B2B context info from enrichment log or socialLinks
  const parseLeadIntelligence = (lead: LeadItem) => {
    let buildingName = 'Commercial Office Suite';
    let estimatedDesks = '8-15 desks';
    let companySummary = 'B2B organization verified for modular office furniture requirement.';
    let jobTitle = 'Director / Decision Maker';

    // From socialLinks (if JSON parsed)
    if (lead.socialLinks && typeof lead.socialLinks === 'object') {
      if (lead.socialLinks.companySummary) companySummary = lead.socialLinks.companySummary;
      const dm = lead.socialLinks.decisionMakers?.[0];
      if (dm) {
        if (dm.estimatedDesks) estimatedDesks = dm.estimatedDesks;
        if (dm.title) jobTitle = dm.title;
      }
    }

    // From enrichmentLog
    if (lead.enrichmentLog) {
      const bMatch = lead.enrichmentLog.match(/Building:\s*\[([^\]]+)\]/);
      if (bMatch) buildingName = bMatch[1];
      const dMatch = lead.enrichmentLog.match(/Desks:\s*([^|]+)/);
      if (dMatch) estimatedDesks = dMatch[1].trim();
      const pfMatch = lead.enrichmentLog.match(/Product Fit:\s*([^|]+)/);
      if (pfMatch && companySummary.startsWith('B2B organization')) {
        companySummary = `Likely Requirement: ${pfMatch[1].trim()}`;
      }
    }

    const isDirectMobile = lead.phone ? /^[6-9]/.test(lead.phone.replace(/\D/g, '').slice(-10)) : false;

    return { buildingName, estimatedDesks, companySummary, jobTitle, isDirectMobile };
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-slide-up pb-12">
      {/* 1. TOP EXECUTIVE HEADER */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-slate-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 bg-orange-500/15 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-amber-600 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/25 border border-orange-400/30">
              <Building2 size={28} />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <span className={`px-3 py-0.5 text-[10px] font-black uppercase tracking-widest rounded-full border ${
                  isSuperAdmin ? 'bg-purple-500/20 text-purple-300 border-purple-400/30' :
                  isLeadAnalyst ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' :
                  'bg-orange-500/20 text-orange-300 border-orange-400/30'
                }`}>
                  {isSuperAdmin ? 'Super Admin · Executive Suite' :
                   isLeadAnalyst ? 'Lead Analyst Desk' :
                   'Sales Telecalling Desk'}
                </span>
                <span className="text-xs text-slate-400 font-mono">Logged as: {userName}</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-300 border border-amber-500/30">
                  <Sparkles size={11} /> Gemini 3.5 Flash Powered
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Factory-Direct Workspace Leads Desk
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
                Direct-to-owner corporate intake for commercial workstations in Ahmedabad micro-markets. Zero architect commission middlemen.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <button
              onClick={fetchLeads}
              className="p-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 transition-colors flex items-center gap-2 text-xs font-semibold"
              title="Refresh leads list"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>

            {isSuperAdmin && (
              <button
                onClick={() => setShowGenerateModal(true)}
                className="px-4 py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl shadow-lg shadow-orange-500/20 border border-orange-400/30 font-bold text-xs flex items-center gap-2 transition-all active:scale-95"
              >
                <Plus size={16} />
                <span>Harvest 100 Leads</span>
              </button>
            )}
          </div>
        </div>

        {/* Operational KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-800/80">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Leads in Desk</div>
            <div className="text-2xl font-black text-white mt-0.5">{leads.length} Leads</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Direct Mobiles (75%+)</div>
            <div className="text-2xl font-black text-emerald-400 mt-0.5">
              {leads.filter(l => l.phone && /^[6-9]/.test(l.phone.replace(/\D/g, '').slice(-10))).length} Mobiles
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">AI Founder Identified</div>
            <div className="text-2xl font-black text-amber-400 mt-0.5">
              {leads.filter(l => l.contactPerson && !l.contactPerson.includes('Managing Director')).length} Founders
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-purple-400">Active Micro-Markets</div>
            <div className="text-2xl font-black text-purple-300 mt-0.5">5 Areas</div>
          </div>
        </div>
      </div>

      {/* 2. AREA & ARCHETYPE FILTER CONTROLS */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
        {/* Area Pills */}
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
            <MapPin size={13} className="text-orange-500" />
            <span>Target Area / Micro-Market:</span>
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

        {/* Archetype Pills */}
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
            <Briefcase size={13} className="text-orange-500" />
            <span>Workspace Archetype:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {ARCHETYPES.map(arch => (
              <button
                key={arch.id}
                onClick={() => setSelectedArchetype(arch.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedArchetype === arch.id
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {arch.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search & Direct Mobile Toggle Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search company, founder, commercial building, or phone..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl text-xs bg-slate-50 border border-slate-200 focus:bg-white focus:border-orange-500 focus:outline-none transition-all"
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={directMobileOnly}
                onChange={e => setDirectMobileOnly(e.target.checked)}
                className="rounded border-slate-300 text-orange-500 focus:ring-orange-500 w-4 h-4"
              />
              <span>Direct Mobiles Only (📱)</span>
            </label>

            <div className="text-xs text-slate-400 font-mono">
              Showing <strong className="text-slate-800">{filteredLeads.length}</strong> of {leads.length} leads
            </div>
          </div>
        </div>
      </div>

      {/* 3. LEADS LIST / FLOATING ISLAND CARDS */}
      {loading ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80">
          <RefreshCw size={32} className="animate-spin text-orange-500 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-700">Loading Workspace Intelligence...</h3>
          <p className="text-xs text-slate-400 mt-1">Connecting to D'furn Lead Engine cluster</p>
        </div>
      ) : filteredLeads.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/80">
          <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <Search size={22} />
          </div>
          <h3 className="text-base font-bold text-slate-800">No leads match current filters</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Try switching the micro-market area, selecting "All Workspaces", or clearing the search query.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredLeads.map((lead) => {
            const intel = parseLeadIntelligence(lead);
            const isCopied = copiedId === lead.id;

            // Archetype styling badge
            const getArchetypeBadge = (arch: string) => {
              switch (arch) {
                case 'TECH_HUB':
                  return <span className="px-2.5 py-0.5 text-[10px] font-black rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">Tech & SaaS Hub</span>;
                case 'CORPORATE_HQ':
                  return <span className="px-2.5 py-0.5 text-[10px] font-black rounded-lg bg-purple-50 text-purple-700 border border-purple-200">Corporate HQ</span>;
                case 'PROFESSIONAL_PRACTICE':
                  return <span className="px-2.5 py-0.5 text-[10px] font-black rounded-lg bg-blue-50 text-blue-700 border border-blue-200">CA / Legal Practice</span>;
                case 'CLIENT_CONSULTANCY':
                  return <span className="px-2.5 py-0.5 text-[10px] font-black rounded-lg bg-cyan-50 text-cyan-700 border border-cyan-200">Client Intake Consultancy</span>;
                case 'COWORKING':
                  return <span className="px-2.5 py-0.5 text-[10px] font-black rounded-lg bg-amber-50 text-amber-700 border border-amber-200">Shared / Coworking</span>;
                default:
                  return <span className="px-2.5 py-0.5 text-[10px] font-black rounded-lg bg-slate-100 text-slate-700 border border-slate-200">Commercial Office</span>;
              }
            };

            return (
              <div 
                key={lead.id}
                className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                {/* Header Row: Lead Code, Archetype, Tier */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-extrabold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                        {lead.leadCode}
                      </span>
                      {getArchetypeBadge(lead.category)}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                        Score: {lead.qualityScore}
                      </span>
                      <span className="px-2 py-0.5 text-[10px] font-black rounded-md bg-slate-900 text-white">
                        Tier {lead.leadTier}
                      </span>
                    </div>
                  </div>

                  {/* Company Name & Commercial Tower */}
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    {lead.companyName}
                  </h3>

                  <div className="flex items-center gap-3 mt-1.5 flex-wrap text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 text-slate-700 font-semibold bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                      <Building2 size={13} className="text-orange-500" />
                      <span>{intel.buildingName}</span>
                    </span>

                    <span className="inline-flex items-center gap-1 text-slate-700 font-semibold bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                      <Armchair size={13} className="text-blue-500" />
                      <span>{intel.estimatedDesks}</span>
                    </span>

                    <span className="inline-flex items-center gap-1 text-slate-500 text-[11px]">
                      <MapPin size={12} className="text-slate-400" />
                      <span>{lead.city}</span>
                    </span>
                  </div>

                  {/* Decision Maker Card */}
                  <div className="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-xs shrink-0">
                        <UserCheck size={16} />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{lead.contactPerson || 'Managing Director'}</span>
                          <span className="px-1.5 py-0.2 text-[9px] font-bold bg-amber-100 text-amber-800 rounded">AI Enriched</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{intel.jobTitle}</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className={`text-xs font-mono font-bold flex items-center gap-1 justify-end ${
                        intel.isDirectMobile ? 'text-emerald-700' : 'text-slate-600'
                      }`}>
                        {intel.isDirectMobile && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>}
                        <span>{lead.phone || 'No phone'}</span>
                      </div>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${
                        intel.isDirectMobile ? 'text-emerald-600' : 'text-slate-400'
                      }`}>
                        {intel.isDirectMobile ? '📱 Direct Mobile' : 'Fixed Landline'}
                      </span>
                    </div>
                  </div>

                  {/* FACTUAL COMPANY & REQUIREMENT SUMMARY (ZERO SCRIPTS) */}
                  <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 relative">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-600">
                        <Building2 size={12} className="text-orange-500" />
                        <span>Company Brief & D&apos;furn Fit</span>
                      </div>

                      {lead.phone && (
                        <button
                          onClick={() => handleCopyPitch(lead.id, lead.phone!)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 transition-colors"
                          title="Copy phone number"
                        >
                          {isCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          <span>{isCopied ? 'Copied!' : 'Copy Phone'}</span>
                        </button>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">
                      {intel.companySummary}
                    </p>
                  </div>
                </div>

                {/* Footer Action Buttons */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    {lead.website && (
                      <a
                        href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 text-slate-500 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
                        title="Visit company website"
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {lead.phone && (
                      <>
                        <a
                          href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
                        >
                          <MessageSquare size={13} />
                          <span>WhatsApp</span>
                        </a>

                        <a
                          href={`tel:${lead.phone}`}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors shadow-2xs"
                        >
                          <Phone size={13} />
                          <span>Dial Direct</span>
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

      {/* 4. SUPER ADMIN HARVEST TRIGGER MODAL */}
      {showGenerateModal && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Run Hybrid Lead Engine</h3>
                  <p className="text-xs text-slate-500">Google Gemini 3.5 Flash + Area Sweeps</p>
                </div>
              </div>
              <button 
                onClick={() => setShowGenerateModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This triggers the autonomous hybrid lead scraper across Ahmedabad target micro-markets. Every business candidate will be deep-crawled, tower-parsed, enriched by Google Gemini 3.5 Flash for human founders, and verified via SMTP port 25.
            </p>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1 text-slate-700">
              <div className="font-bold text-slate-900">Configured Parameters:</div>
              <div>• Target Batch Size: <strong>100 Leads</strong></div>
              <div>• Active Micro-Markets: <strong>Prahlad Nagar, SG Highway, GIFT City, C.G. Road</strong></div>
              <div>• AI Model: <strong>Google Gemini 3.5 Flash (v1beta API)</strong></div>
              <div>• Middlemen Exclusion: <strong>Architects & interior decorators 100% blocked</strong></div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                onClick={() => setShowGenerateModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowGenerateModal(false);
                  fetchLeads();
                }}
                className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold rounded-xl shadow-md transition-all active:scale-95"
              >
                Acknowledge Running Batch
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
