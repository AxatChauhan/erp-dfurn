'use client';

import React, { useState, useEffect } from 'react';
import {
  Activity,
  Terminal,
  FileCode,
  CheckCircle2,
  Clock,
  Share2,
  ShieldCheck,
  Zap,
  Search,
  Bot,
  Edit3,
  Check,
  X,
  Power,
  Sparkles,
  UserCheck,
  UserX
} from 'lucide-react';
import { toast } from 'sonner';

interface RecentAction {
  action: string;
  type: 'command' | 'file' | 'inspect' | 'subagent' | 'tool';
  timestamp: string;
}

interface ActiveConversation {
  id: string;
  title: string;
  status: 'ACTIVE' | 'IDLE';
  startedAt: string;
  lastModified: string;
  currentPhase: string;
  metrics: {
    totalActions: number;
    commandsRun: number;
    filesModified: number;
    deliverables: number;
  };
  recentActions: RecentAction[];
}

interface MonitorData {
  source?: string;
  updatedAt: string;
  project: string;
  company: string;
  isWorking: boolean;
  activeCount: number;
  totalActions: number;
  totalFilesModified: number;
  conversations: ActiveConversation[];
}

interface DeveloperPresence {
  workStatus: 'LOGGED_IN' | 'LOGGED_OFF';
  statusMessage: string;
  shiftStartedAt: string;
  loggedOffAt: string | null;
  updatedAt: string;
}

function timeAgo(dateString: string): string {
  if (typeof window === 'undefined') return '';
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));

    if (diffSeconds < 10) return 'Just now';
    if (diffSeconds < 60) return `${diffSeconds}s ago`;
    if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
    if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
    return `${Math.floor(diffSeconds / 86400)}d ago`;
  } catch {
    return 'Recent';
  }
}

function formatShiftTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const PRESET_STATUSES = [
  "Working on D'furn App & D2C Storefront",
  'Testing ERP modules',
  'Building API endpoints',
  'Fixing UI bugs',
  'Lunch break'
];

export default function AgentMonitorPage() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastSyncSeconds, setLastSyncSeconds] = useState(0);

  // Presence / Status state
  const [presence, setPresence] = useState<DeveloperPresence>({
    workStatus: 'LOGGED_IN',
    statusMessage: "Working on D'furn Dialer & Sync app",
    shiftStartedAt: '',
    loggedOffAt: null,
    updatedAt: '',
  });
  const [isEditingStatus, setIsEditingStatus] = useState(false);
  const [statusInput, setStatusInput] = useState("Working on D'furn Dialer & Sync app");
  const [savingStatus, setSavingStatus] = useState(false);

  // Fetch monitor telemetry
  const fetchTelemetry = async () => {
    try {
      const res = await fetch('/api/agent-monitor', { cache: 'no-store' });
      if (res.ok) {
        const json: MonitorData = await res.json();
        setData(json);
        setLastSyncSeconds(0);
      }
    } catch (e) {
      console.error('Fetch telemetry error:', e);
    } finally {
      setLoading(false);
    }
  };

  // Fetch developer presence status
  const fetchPresence = async () => {
    try {
      const res = await fetch('/api/agent-monitor/status', { cache: 'no-store' });
      if (res.ok) {
        const json: DeveloperPresence = await res.json();
        setPresence(json);
        if (!isEditingStatus) {
          setStatusInput(json.statusMessage);
        }
      }
    } catch (e) {
      console.error('Fetch presence error:', e);
    }
  };

  useEffect(() => {
    fetchTelemetry();
    fetchPresence();
  }, []);

  // 3-second live auto-sync polling
  useEffect(() => {
    const pollInterval = setInterval(() => {
      fetchTelemetry();
      fetchPresence();
    }, 3000);

    const ticker = setInterval(() => {
      setLastSyncSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(pollInterval);
      clearInterval(ticker);
    };
  }, [isEditingStatus]);

  // Save custom status message
  const handleSaveStatus = async (newText?: string) => {
    const textToSave = (newText !== undefined ? newText : statusInput).trim();
    if (!textToSave) return;

    setSavingStatus(true);
    try {
      const updated = {
        ...presence,
        statusMessage: textToSave,
        updatedAt: new Date().toISOString(),
      };
      const res = await fetch('/api/agent-monitor/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });

      if (res.ok) {
        const resJson = await res.json();
        setPresence(resJson.status || updated);
        setStatusInput(textToSave);
        setIsEditingStatus(false);
        toast.success(`Status updated: "${textToSave}"`);
      }
    } catch (err) {
      toast.error('Failed to update status: ' + (err as Error).message);
    } finally {
      setSavingStatus(false);
    }
  };

  // Toggle shift work status: LOGGED_IN <-> LOGGED_OFF
  const handleToggleWorkStatus = async () => {
    const isLoggingOff = presence.workStatus === 'LOGGED_IN';
    const updated: DeveloperPresence = {
      ...presence,
      workStatus: isLoggingOff ? 'LOGGED_OFF' : 'LOGGED_IN',
      shiftStartedAt: isLoggingOff ? presence.shiftStartedAt : new Date().toISOString(),
      loggedOffAt: isLoggingOff ? new Date().toISOString() : null,
      updatedAt: new Date().toISOString(),
    };

    try {
      const res = await fetch('/api/agent-monitor/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });

      if (res.ok) {
        const resJson = await res.json();
        setPresence(resJson.status || updated);
        if (isLoggingOff) {
          toast.info('Logged off work. Have a good evening!');
        } else {
          toast.success('Logged in! Shift started.');
        }
      }
    } catch (err) {
      toast.error('Failed to toggle shift: ' + (err as Error).message);
    }
  };

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      toast.success('Live monitor link copied to clipboard!');
    }
  };

  const isLoggedIn = presence.workStatus === 'LOGGED_IN';
  const conversations = data?.conversations || [];

  return (
    <div className="min-h-screen bg-[#f4f3ed] text-[#1a1a1a] flex flex-col font-sans selection:bg-[#FF7700] selection:text-white pb-8">
      {/* Top Header - Mobile Optimized */}
      <header className="sticky top-0 z-30 bg-[#f4f3ed]/95 backdrop-blur-md border-b border-[#e5e0d8] px-3.5 sm:px-6 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2.5">
          {/* Logo & Work Attendance Badge */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#FF7700] text-white flex items-center justify-center font-black text-lg shadow-xs shrink-0 tracking-tighter">
              D&apos;
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 truncate">
                <span className="text-sm sm:text-base font-bold text-gray-900 tracking-tight truncate">
                  D&apos;furn ERP
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-black text-white shrink-0">
                  WFH
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#525252] leading-none mt-0.5">
                {isLoggedIn ? (
                  <>
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#27AE60] opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#27AE60]"></span>
                    </span>
                    <span className="text-[#27AE60] font-semibold">Logged In</span>
                  </>
                ) : (
                  <>
                    <span className="h-2 w-2 rounded-full bg-[#737373] shrink-0"></span>
                    <span className="text-[#737373] font-semibold">Logged Off</span>
                  </>
                )}
                <span>•</span>
                <span className="truncate">optimistic-carson</span>
              </div>
            </div>
          </div>

          {/* Sync Pill & Share Button */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#d8d3cb] text-[11px] text-[#333333] shadow-xs">
              <span className={`h-1.5 w-1.5 rounded-full ${isLoggedIn ? 'bg-[#FF7700] animate-pulse' : 'bg-gray-400'}`}></span>
              <span className="font-medium hidden xs:inline">Auto-Sync</span>
              <span className="text-[#737373] text-[10px]">
                {lastSyncSeconds === 0 ? 'now' : `${lastSyncSeconds}s`}
              </span>
            </div>

            <button
              onClick={handleShare}
              aria-label="Share Link"
              className="w-8 h-8 sm:w-auto sm:px-3 sm:py-1.5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#d8d3cb] text-[#1a1a1a] flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-95 text-xs font-semibold"
              title="Copy URL for boss"
            >
              <Share2 className="w-3.5 h-3.5 text-[#FF7700]" />
              <span className="hidden sm:inline">Share</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Feed */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3.5 sm:px-6 pt-4 space-y-3.5">
        {/* ACTIVE / PRESENT STATUS BAR (Custom typed state & Logged In/Off toggle) */}
        <section className="bg-white border border-[#e5e0d8] rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3">
          {/* Shift State Header Row */}
          <div className="flex items-center justify-between gap-2.5 pb-2.5 border-b border-[#f0ece4]">
            <div className="flex items-center gap-2 min-w-0">
              {isLoggedIn ? (
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#27AE60]">
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>On Duty · Working Shift</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#737373]">
                  <UserX className="w-4 h-4 shrink-0" />
                  <span>Off Duty · Logged Off</span>
                </div>
              )}
              <span className="text-[11px] text-[#737373] truncate">
                {isLoggedIn
                  ? `(Started ${formatShiftTime(presence.shiftStartedAt) || 'today'})`
                  : `(Logged off ${formatShiftTime(presence.loggedOffAt || presence.updatedAt)})`}
              </span>
            </div>

            {/* Shift Toggle Button */}
            <button
              onClick={handleToggleWorkStatus}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs active:scale-95 shrink-0 ${
                isLoggedIn
                  ? 'bg-[#FAF8F5] hover:bg-stone-100 text-[#E74C3C] border border-[#e5e0d8]'
                  : 'bg-[#27AE60] hover:bg-[#219653] text-white'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{isLoggedIn ? 'Log Off' : 'Log In & Start'}</span>
            </button>
          </div>

          {/* Current Focus / Typed State Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] font-bold text-[#737373] uppercase tracking-wider mb-1.5">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#FF7700]" />
                Current State & Focus
              </span>
              {!isEditingStatus && (
                <button
                  onClick={() => setIsEditingStatus(true)}
                  className="text-[#FF7700] hover:text-[#e06900] flex items-center gap-1 font-semibold text-[11px]"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Change Status</span>
                </button>
              )}
            </div>

            {isEditingStatus ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value)}
                    placeholder="e.g. working on D'furn dialer & sync app, testing quotations..."
                    className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#FF7700] text-xs sm:text-sm font-semibold text-gray-900 focus:outline-none focus:ring-1 focus:ring-[#FF7700]"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveStatus();
                      if (e.key === 'Escape') setIsEditingStatus(false);
                    }}
                  />
                  <button
                    onClick={() => handleSaveStatus()}
                    disabled={savingStatus}
                    className="px-3 py-2 rounded-xl bg-[#FF7700] hover:bg-[#e06900] text-white text-xs font-bold transition-all flex items-center gap-1 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                  <button
                    onClick={() => setIsEditingStatus(false)}
                    className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 transition-all shrink-0"
                    title="Cancel"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-[#737373]">Quick presets:</span>
                  {PRESET_STATUSES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setStatusInput(preset);
                        handleSaveStatus(preset);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-[#FAF8F5] hover:bg-stone-100 border border-[#e5e0d8] text-[10px] font-medium text-gray-800 transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div
                onClick={() => setIsEditingStatus(true)}
                className="group cursor-pointer rounded-xl bg-[#FAF8F5] border border-[#e5e0d8] hover:border-[#FF7700]/50 p-2.5 sm:p-3 flex items-center justify-between gap-2 transition-all"
                title="Click to edit status"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-[#FF7700] shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                    &ldquo;{presence.statusMessage}&rdquo;
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-[10px] text-[#737373]">
                  <span>{timeAgo(presence.updatedAt)}</span>
                  <Edit3 className="w-3 h-3 text-[#A39B8B] group-hover:text-[#FF7700] transition-colors" />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Compact KPI Overview (2x2 Grid) */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="bg-white border border-[#e5e0d8] rounded-xl p-3 shadow-xs">
            <div className="flex items-center justify-between text-[#737373] mb-1">
              <span className="text-[10px] sm:text-xs font-medium uppercase tracking-wider">Status</span>
              <span className={`h-2 w-2 rounded-full ${isLoggedIn ? 'bg-[#27AE60]' : 'bg-gray-400'}`} />
            </div>
            <div className="text-base sm:text-xl font-black text-gray-900 tracking-tight">
              {isLoggedIn ? 'Active' : 'Logged Off'}
            </div>
            <p className={`text-[10px] font-medium truncate mt-0.5 ${isLoggedIn ? 'text-[#27AE60]' : 'text-gray-500'}`}>
              {isLoggedIn ? 'Shift in progress' : 'Day completed'}
            </p>
          </div>

          <div className="bg-white border border-[#e5e0d8] rounded-xl p-3 shadow-xs">
            <div className="flex items-center justify-between text-[#737373] mb-1">
              <span className="text-[10px] sm:text-xs font-medium uppercase tracking-wider">Active Task</span>
              <Activity className="w-3.5 h-3.5 text-[#FF7700]" />
            </div>
            <div className="text-base sm:text-xl font-black text-gray-900 tracking-tight">
              {data ? data.activeCount : '1'}
            </div>
            <p className="text-[10px] text-[#737373] truncate mt-0.5">In optimistic-carson</p>
          </div>

          <div className="bg-white border border-[#e5e0d8] rounded-xl p-3 shadow-xs">
            <div className="flex items-center justify-between text-[#737373] mb-1">
              <span className="text-[10px] sm:text-xs font-medium uppercase tracking-wider">Actions</span>
              <Terminal className="w-3.5 h-3.5 text-black" />
            </div>
            <div className="text-base sm:text-xl font-black text-gray-900 tracking-tight">
              {data ? data.totalActions.toLocaleString() : '...'}
            </div>
            <p className="text-[10px] text-[#737373] truncate mt-0.5">Commands & tools</p>
          </div>

          <div className="bg-white border border-[#e5e0d8] rounded-xl p-3 shadow-xs">
            <div className="flex items-center justify-between text-[#737373] mb-1">
              <span className="text-[10px] sm:text-xs font-medium uppercase tracking-wider">Files</span>
              <FileCode className="w-3.5 h-3.5 text-[#27AE60]" />
            </div>
            <div className="text-base sm:text-xl font-black text-gray-900 tracking-tight">
              {data ? data.totalFilesModified.toLocaleString() : '...'}
            </div>
            <p className="text-[10px] text-[#737373] truncate mt-0.5">Touched & updated</p>
          </div>
        </section>

        {/* Compact Privacy & Token Guarantee Pill */}
        <div className="bg-[#FAF8F5] border border-[#e5e0d8] rounded-xl px-3 py-2 flex items-center justify-between text-[11px] text-[#525252]">
          <span className="flex items-center gap-1.5 truncate">
            <ShieldCheck className="w-3.5 h-3.5 text-[#27AE60] shrink-0" />
            <strong className="text-gray-900 font-semibold truncate">Prompts hidden:</strong>
            <span className="truncate">Processes & status only</span>
          </span>
          <span className="flex items-center gap-1 text-[10px] text-[#737373] shrink-0 font-medium">
            <Zap className="w-3 h-3 text-[#FF7700]" />
            0 tokens
          </span>
        </div>

        {/* Active Project Task Section */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight uppercase flex items-center gap-2">
              <span>Active Project Task</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#FF7700]/10 text-[#FF7700]">
                Live
              </span>
            </h2>
            <span className="text-[11px] text-[#737373]">Live stream</span>
          </div>

          {loading ? (
            <div className="bg-white border border-[#e5e0d8] rounded-xl p-8 text-center text-xs text-[#737373]">
              Loading active telemetry...
            </div>
          ) : conversations.length === 0 ? (
            <div className="bg-white border border-[#e5e0d8] rounded-xl p-8 text-center">
              <CheckCircle2 className="w-7 h-7 text-[#27AE60] mx-auto mb-1.5" />
              <h3 className="text-sm font-bold text-gray-900">Task Complete</h3>
              <p className="text-xs text-[#737373] mt-0.5">
                Ready for next instruction. No background tasks active.
              </p>
            </div>
          ) : (
            conversations.map((convo) => {
              const isActive = convo.status === 'ACTIVE';

              return (
                <div
                  key={convo.id}
                  className="bg-white border border-[#e5e0d8] rounded-2xl overflow-hidden shadow-xs"
                >
                  {/* Task Card Header */}
                  <div className="p-3.5 sm:p-4 border-b border-[#f0ece4] space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {isActive ? (
                          <span className="relative flex h-2.5 w-2.5 shrink-0 mt-0.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF7700] opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FF7700]"></span>
                          </span>
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-[#27AE60] shrink-0 mt-0.5" />
                        )}
                        <h3 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight leading-snug truncate">
                          {convo.title}
                        </h3>
                      </div>

                      <span className="px-2 py-0.5 rounded-full bg-black text-white text-[10px] font-semibold shrink-0 uppercase tracking-wide">
                        {convo.currentPhase}
                      </span>
                    </div>

                    {/* Metadata & Quick Counter Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#737373]">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-[#A39B8B]" />
                        <span>Started {timeAgo(convo.startedAt)}</span>
                        <span>•</span>
                        <span className="text-gray-900 font-medium">{timeAgo(convo.lastModified)}</span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px]">
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#e5e0d8] font-medium text-gray-800">
                          {convo.metrics.commandsRun} cmds
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#e5e0d8] font-medium text-gray-800">
                          {convo.metrics.filesModified} files
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Task Card Body: Recent Engineering Actions */}
                  <div className="p-3.5 sm:p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[11px] font-bold text-gray-900 uppercase tracking-wider">
                        Recent Actions
                      </h4>
                      <span className="text-[10px] text-[#737373]">Auto-updated</span>
                    </div>

                    <div className="divide-y divide-[#f0ece4] border border-[#f0ece4] rounded-xl overflow-hidden bg-white">
                      {convo.recentActions && convo.recentActions.length > 0 ? (
                        convo.recentActions.map((act, idx) => (
                          <div
                            key={idx}
                            className="px-3 py-2.5 flex items-center justify-between gap-2.5 text-xs hover:bg-[#FAF8F5] transition-colors"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="p-1 rounded bg-[#FAF8F5] border border-[#e5e0d8] text-[#333333] shrink-0">
                                {act.type === 'command' && <Terminal className="w-3 h-3 text-[#FF7700]" />}
                                {act.type === 'file' && <FileCode className="w-3 h-3 text-[#27AE60]" />}
                                {act.type === 'inspect' && <Search className="w-3 h-3 text-black" />}
                                {act.type === 'subagent' && <Bot className="w-3 h-3 text-purple-600" />}
                                {act.type === 'tool' && <Activity className="w-3 h-3 text-gray-600" />}
                              </div>
                              <span className="font-medium text-gray-900 truncate text-[11px] sm:text-xs">
                                {act.action}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0 text-[10px] text-[#737373]">
                              <span className="whitespace-nowrap">{timeAgo(act.timestamp)}</span>
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#27AE60]" />
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-3 text-center text-xs text-[#737373]">
                          Waiting for live actions...
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Minimal Footer */}
        <footer className="pt-2 text-center text-[10px] text-[#737373]">
          D&apos;furn Modular Systems ERP · Live Telemetry Monitor
        </footer>
      </main>
    </div>
  );
}
