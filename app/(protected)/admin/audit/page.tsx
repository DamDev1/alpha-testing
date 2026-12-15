'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Play,
  Radio,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { Spinner } from '@/components/ui';

type TimeRange = '1h' | '24h' | '7d' | '30d';
type CategoryFilter =
  | 'ALL'
  | 'ERRORS'
  | 'API'
  | 'FLEET'
  | 'PAYMENT'
  | 'AUTH'
  | 'ADMIN'
  | 'SYSTEM';
type StatusGroup = 'ALL' | '2XX' | '4XX' | '5XX';
type AgentHealthFilter = 'ALL' | 'ONLINE' | 'ERROR' | 'OFFLINE';

interface AuditLogEntry {
  id: string;
  category: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
  actorId: string | null;
  actorEmail: string | null;
  actorRole: string;
  ip: string | null;
  summary: string;
  errorMessage: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

interface FleetServiceProbe {
  configured: boolean;
  reachable: boolean;
  statusCode: number;
  latencyMs: number;
  urlHost?: string;
  uptimeSec?: number;
  details?: Record<string, unknown>;
  error?: string;
}

interface FleetAgentNode {
  id: string;
  userId?: string;
  role: 'MASTER' | 'COPIER';
  label: string;
  subLabel: string;
  connectedTraderName?: string | null;
  login: string;
  server: string;
  fleetStatus: string;
  health: 'ONLINE' | 'OFFLINE' | 'ERROR';
  lastHeartbeatAt: string | null;
  equity: number;
}

interface FleetHealthData {
  executionMode: string;
  checkedAt: string;
  signalServer: FleetServiceProbe;
  orchestrator: FleetServiceProbe;
  counts: {
    total: number;
    online: number;
    offline: number;
    errored: number;
    masters: number;
    copiers: number;
  };
  masters: FleetAgentNode[];
  copiers: FleetAgentNode[];
}

interface AuditApiResponse {
  range: string;
  summary: {
    total: number;
    errors: number;
    warnings: number;
    slow: number;
    avgDurationMs: number;
    errorRatePercent: number;
  };
  logs: AuditLogEntry[];
  fleetHealth: FleetHealthData | null;
}

function formatUptime(sec?: number): string {
  if (typeof sec !== 'number' || sec < 0) return '—';
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m ${sec % 60}s`;
}

function formatRelative(iso: string | null, nowMs: number): string {
  if (!iso) return 'No heartbeat';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export default function AdminAuditPage() {
  const [range, setRange] = useState<TimeRange>('24h');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [statusGroup, setStatusGroup] = useState<StatusGroup>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [data, setData] = useState<AuditApiResponse | null>(null);
  const [fleetHealth, setFleetHealth] = useState<FleetHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pingingFleet, setPingingFleet] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [agentHealthFilter, setAgentHealthFilter] =
    useState<AgentHealthFilter>('ALL');
  const [showFleetNodes, setShowFleetNodes] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 280);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const fetchAudit = useCallback(
    async (withFleetPing: boolean) => {
      if (withFleetPing) setPingingFleet(true);
      try {
        const sp = new URLSearchParams();
        sp.set('range', range);
        sp.set('limit', '120');
        sp.set('pingFleet', withFleetPing ? '1' : '0');

        if (categoryFilter === 'ERRORS') {
          sp.set('level', 'ERROR');
        } else if (categoryFilter !== 'ALL') {
          sp.set('category', categoryFilter);
        }

        if (statusGroup !== 'ALL') {
          sp.set('statusGroup', statusGroup);
        }
        if (debouncedSearch) {
          sp.set('search', debouncedSearch);
        }

        const res = await fetch(`/api/admin/audit?${sp.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || 'Failed to load audit feed');
        }
        const json = (await res.json()) as AuditApiResponse;
        setData(json);
        if (json.fleetHealth) {
          setFleetHealth(json.fleetHealth);
        }
        setNowMs(Date.now());
      } catch (err: unknown) {
        setFeedback({
          type: 'error',
          text:
            err instanceof Error ? err.message : 'Failed to load audit logs',
        });
      } finally {
        setLoading(false);
        setPingingFleet(false);
      }
    },
    [range, categoryFilter, statusGroup, debouncedSearch]
  );

  // Initial load with Fleet ping; subsequent filter changes skip fleet ping to stay snappy
  const hasLoadedFleetRef = React.useRef(false);
  useEffect(() => {
    const shouldPing = !hasLoadedFleetRef.current;
    hasLoadedFleetRef.current = true;
    void fetchAudit(shouldPing);
  }, [fetchAudit]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      void fetchAudit(false);
    }, 15_000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchAudit]);

  const handleBootstrapAllMt5 = async () => {
    setBootstrapping(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/fleet/bootstrap', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          (Array.isArray(json.errors) && json.errors[0]) ||
            json.error ||
            'Failed to start MT5 rooms'
        );
      }
      setFeedback({
        type: 'success',
        text: `Fleet bootstrap complete: ${json.mastersProvisioned ?? 0} leaders started (${json.mastersRunning ?? 0} already running), ${json.copiersProvisioned ?? 0} copiers started (${json.copiersRunning ?? 0} already running).`,
      });
      await fetchAudit(true);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to start MT5 rooms on Fleet',
      });
    } finally {
      setBootstrapping(false);
    }
  };

  const handleClearRoutineLogs = async () => {
    setClearing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/audit?mode=info', {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to clear logs');
      setFeedback({
        type: 'success',
        text: json.message || 'Cleared routine INFO logs.',
      });
      await fetchAudit(false);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to clear logs',
      });
    } finally {
      setClearing(false);
    }
  };

  const handleExportJson = () => {
    const logs = data?.logs || [];
    const blob = new Blob([JSON.stringify(logs, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phollo-audit-${range}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const allAgents = useMemo(() => {
    if (!fleetHealth) return [];
    const combined = [...fleetHealth.masters, ...fleetHealth.copiers];
    if (agentHealthFilter === 'ALL') return combined;
    return combined.filter((a) => a.health === agentHealthFilter);
  }, [fleetHealth, agentHealthFilter]);

  const summary = data?.summary || {
    total: 0,
    errors: 0,
    warnings: 0,
    slow: 0,
    avgDurationMs: 0,
    errorRatePercent: 0,
  };

  const logs = data?.logs || [];

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
            >
              <Link href="/admin" className="hover:text-[#0B5B37]">
                Admin
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="font-bold text-[#111614]">
                Audit &amp; System Monitor
              </span>
            </nav>

            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
              Audit &amp; System Monitor
            </h1>
            <p className="mt-1 text-xs text-[#5F6862] sm:text-sm">
              Live VPS health, MT5 agents, and a 30-day log of API actions and
              errors.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                autoRefresh
                  ? 'border-[#0B5B37] bg-[#E5F4EC] text-[#0B5B37]'
                  : 'border-[#DDD7C8] bg-white text-[#525B56] hover:border-[#0B5B37]/40'
              }`}
            >
              <Radio
                className={`size-3.5 ${autoRefresh ? 'animate-pulse text-[#0B5B37]' : ''}`}
              />
              <span>{autoRefresh ? 'Live (15s)' : 'Auto-refresh'}</span>
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={bootstrapping}
              onClick={() => void handleBootstrapAllMt5()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F7C948] px-4 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] disabled:opacity-50 cursor-pointer"
            >
              <Play className="size-3.5 fill-current" />
              <span>{bootstrapping ? 'Starting all...' : 'Start all MT5s'}</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={pingingFleet}
              onClick={() => void fetchAudit(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0B5B37] px-4 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`size-3.5 ${pingingFleet ? 'animate-spin' : ''}`}
              />
              <span>{pingingFleet ? 'Pinging VPS...' : 'Ping Fleet'}</span>
            </motion.button>

            <button
              type="button"
              onClick={handleExportJson}
              disabled={logs.length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-3.5 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-40 cursor-pointer"
            >
              <Download className="size-3.5" />
              <span>Export</span>
            </button>

            <button
              type="button"
              disabled={clearing}
              onClick={() => void handleClearRoutineLogs()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#F5C6C2] bg-white px-3.5 text-xs font-bold text-[#C93B2B] transition-colors hover:bg-[#FDF1F1] disabled:opacity-40 cursor-pointer"
              title="Clear routine 2xx INFO logs (keeps WARN & ERROR logs)"
            >
              <Trash2 className="size-3.5" />
              <span>{clearing ? 'Clearing...' : 'Clear INFO'}</span>
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'border-[#D8E9DF] bg-[#E8F4ED] text-[#0B5B37]'
                : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="rounded-full p-1 hover:bg-black/5 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {/* ── 1. LIVE VPS / FLEET & MT5 AGENTS HEALTH PANEL ── */}
        <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECE1] pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                <Server className="size-4 text-[#0B5B37]" />
                <span>Live VPS / Fleet &amp; MT5 Health</span>
              </h2>
              <p className="mt-0.5 text-xs text-[#6B726D]">
                Execution mode:{' '}
                <strong className="font-mono-nums uppercase text-[#111614]">
                  {fleetHealth?.executionMode || 'checking...'}
                </strong>
                {fleetHealth?.checkedAt && (
                  <> · Last pinged {formatRelative(fleetHealth.checkedAt, nowMs)}</>
                )}
              </p>
            </div>

            {fleetHealth && (
              <div className="flex flex-wrap items-center gap-1.5 font-mono-nums text-[11px] font-bold">
                <span className="rounded-full bg-[#E5F4EC] px-3 py-1 text-[#0B5B37]">
                  {fleetHealth.counts.online} online
                </span>
                <span
                  className={`rounded-full px-3 py-1 ${
                    fleetHealth.counts.errored > 0
                      ? 'bg-[#FDF1F1] text-[#C93B2B]'
                      : 'bg-[#FAF7F0] text-[#6B726D]'
                  }`}
                >
                  {fleetHealth.counts.errored} errored
                </span>
                <span className="rounded-full bg-[#FAF7F0] px-3 py-1 text-[#5F6862]">
                  {fleetHealth.counts.offline} offline
                </span>
              </div>
            )}
          </div>

          {!fleetHealth ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#6B726D]">
              <Spinner size="sm" />
              <span>Probing Signal Server &amp; Fleet Orchestrator...</span>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Two Service Probe Cards */}
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {[
                  { title: 'Signal Server', probe: fleetHealth.signalServer },
                  { title: 'Fleet Orchestrator', probe: fleetHealth.orchestrator },
                ].map(({ title, probe }) => (
                  <div
                    key={title}
                    className={`rounded-2xl border p-4 ${
                      probe.reachable
                        ? 'border-[#D8E9DF] bg-[#F1F8F4]'
                        : probe.configured
                          ? 'border-[#F5C6C2] bg-[#FDF1F1]'
                          : 'border-[#E7E1D3] bg-[#FAF7F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {probe.reachable ? (
                          <Wifi className="size-4 text-[#0B5B37]" />
                        ) : (
                          <WifiOff
                            className={`size-4 ${
                              probe.configured
                                ? 'text-[#C93B2B]'
                                : 'text-[#8A928C]'
                            }`}
                          />
                        )}
                        <span className="font-display text-sm font-extrabold text-[#111614]">
                          {title}
                        </span>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                          probe.reachable
                            ? 'bg-[#0B5B37] text-white'
                            : probe.configured
                              ? 'bg-[#C93B2B] text-white'
                              : 'bg-[#E7E1D3] text-[#5F6862]'
                        }`}
                      >
                        {probe.reachable
                          ? 'Online'
                          : probe.configured
                            ? 'Unreachable'
                            : 'Not configured'}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-nums text-[11px] text-[#4F5852]">
                      {probe.urlHost && <span>Host: {probe.urlHost}</span>}
                      {probe.configured && (
                        <>
                          <span>Latency: {probe.latencyMs}ms</span>
                          {probe.uptimeSec !== undefined && (
                            <span>Uptime: {formatUptime(probe.uptimeSec)}</span>
                          )}
                          {typeof probe.details?.sseClients === 'number' && (
                            <span>SSE clients: {probe.details.sseClients}</span>
                          )}
                          {typeof probe.details?.totalRunning === 'number' && (
                            <span>
                              Containers: {probe.details.totalRunning}/
                              {String(probe.details.totalCapacity ?? '?')}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {probe.error && (
                      <p className="mt-2 text-[11px] font-semibold text-[#C93B2B]">
                        {probe.error}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* MT5 Accounts / Agents Status List */}
              <div className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFleetNodes((v) => !v)}
                    className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold text-[#111614] cursor-pointer"
                  >
                    <Bot className="size-4 text-[#0B5B37]" />
                    <span>
                      MT5 Accounts &amp; Sync Agents ({fleetHealth.counts.total})
                    </span>
                    <ChevronDown
                      className={`size-3.5 text-[#6B726D] transition-transform ${
                        showFleetNodes ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <div className="inline-flex rounded-full bg-[#EDE7D7] p-0.5 text-[11px] font-bold">
                    {(['ALL', 'ONLINE', 'ERROR', 'OFFLINE'] as const).map(
                      (tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setAgentHealthFilter(tab)}
                          className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                            agentHealthFilter === tab
                              ? 'bg-[#0B5B37] text-white'
                              : 'text-[#4B554F] hover:text-[#111614]'
                          }`}
                        >
                          {tab === 'ALL'
                            ? 'All'
                            : tab === 'ONLINE'
                              ? 'Online'
                              : tab === 'ERROR'
                                ? 'Errored'
                                : 'Offline'}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {showFleetNodes && (
                  <div className="mt-3">
                    {allAgents.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#6B726D]">
                        No MT5 accounts match this health filter.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                        {allAgents.map((node) => (
                          <Link
                            key={`${node.role}-${node.id}`}
                            href={
                              node.role === 'MASTER'
                                ? `/admin/traders/${node.id}`
                                : `/admin/copy-traders/${node.userId || node.id}`
                            }
                            className="flex items-start justify-between gap-2.5 rounded-2xl border border-[#E7E1D3] bg-white p-3.5 text-xs transition-all hover:border-[#0B5B37]/40"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`size-2 shrink-0 rounded-full ${
                                    node.health === 'ONLINE'
                                      ? 'bg-[#0B5B37]'
                                      : node.health === 'ERROR'
                                        ? 'bg-[#C93B2B]'
                                        : 'bg-[#B5B0A3]'
                                  }`}
                                />
                                <span className="truncate font-extrabold text-[#111614]">
                                  {node.label}
                                </span>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${
                                    node.role === 'MASTER'
                                      ? 'bg-[#FEF3C7] text-[#92610B]'
                                      : 'bg-[#E5F4EC] text-[#0B5B37]'
                                  }`}
                                >
                                  {node.role === 'MASTER' ? 'Leader' : 'Copier'}
                                </span>
                              </div>
                              <p className="mt-1 truncate font-mono-nums text-[11px] text-[#5F6862]">
                                #{node.login} · {node.server}
                              </p>
                              <p className="mt-0.5 truncate text-[10.5px] text-[#7A827D]">
                                {node.connectedTraderName
                                  ? `Copying ${node.connectedTraderName}`
                                  : node.subLabel || 'MT5 linked'}
                              </p>
                            </div>

                            <div className="shrink-0 text-right font-mono-nums">
                              <span
                                className={`block text-[10.5px] font-extrabold ${
                                  node.health === 'ONLINE'
                                    ? 'text-[#0B5B37]'
                                    : node.health === 'ERROR'
                                      ? 'text-[#C93B2B]'
                                      : 'text-[#6B726D]'
                                }`}
                              >
                                {node.health}
                              </span>
                              <span className="mt-0.5 block text-[10px] text-[#7A827D]">
                                {formatRelative(node.lastHeartbeatAt, nowMs)}
                              </span>
                              <span className="mt-0.5 block text-[10.5px] font-bold text-[#111614]">
                                ${node.equity.toFixed(0)}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* ── 2. 4 AUDIT KPI CARDS ── */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Logged events ({range})
              </span>
              <Activity className="size-4 text-[#0B5B37]" />
            </div>
            <p className="mt-1.5 font-display font-mono-nums text-2xl font-extrabold text-[#111614] sm:text-3xl">
              {summary.total}
            </p>
            <p className="mt-1 text-[11px] text-[#6B726D]">
              Mutations, errors &amp; slow calls
            </p>
          </div>

          <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Errors (5xx / network)
              </span>
              <AlertCircle
                className={`size-4 ${
                  summary.errors > 0 ? 'text-[#C93B2B]' : 'text-[#0B5B37]'
                }`}
              />
            </div>
            <p
              className={`mt-1.5 font-display font-mono-nums text-2xl font-extrabold sm:text-3xl ${
                summary.errors > 0 ? 'text-[#C93B2B]' : 'text-[#0B5B37]'
              }`}
            >
              {summary.errors}
            </p>
            <p className="mt-1 font-mono-nums text-[11px] text-[#6B726D]">
              {summary.errorRatePercent}% error rate
            </p>
          </div>

          <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Warnings (4xx / slow)
              </span>
              <AlertTriangle className="size-4 text-[#9A6B16]" />
            </div>
            <p className="mt-1.5 font-display font-mono-nums text-2xl font-extrabold text-[#9A6B16] sm:text-3xl">
              {summary.warnings}
            </p>
            <p className="mt-1 font-mono-nums text-[11px] text-[#6B726D]">
              {summary.slow} slow (&gt;2s)
            </p>
          </div>

          <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Avg API latency
              </span>
              <Clock className="size-4 text-[#0B5B37]" />
            </div>
            <p className="mt-1.5 font-display font-mono-nums text-2xl font-extrabold text-[#111614] sm:text-3xl">
              {summary.avgDurationMs}ms
            </p>
            <p className="mt-1 text-[11px] text-[#6B726D]">
              Across logged events
            </p>
          </div>
        </div>

        {/* ── 3. FILTERABLE API & ERROR FEED ── */}
        <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
          <div className="space-y-3 border-b border-[#F1ECE1] pb-4">
            {/* Category Pills + Timeframe */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex max-w-full overflow-x-auto rounded-full bg-[#EDE7D7] p-1">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'ERRORS', label: 'Errors only' },
                    { id: 'API', label: 'API' },
                    { id: 'FLEET', label: 'Fleet & MT5' },
                    { id: 'PAYMENT', label: 'Payments' },
                    { id: 'AUTH', label: 'Auth' },
                    { id: 'ADMIN', label: 'Admin' },
                    { id: 'SYSTEM', label: 'Cron' },
                  ] as const
                ).map((tab) => {
                  const active = categoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCategoryFilter(tab.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? tab.id === 'ERRORS'
                            ? 'bg-[#C93B2B] text-white shadow-xs'
                            : 'bg-[#0B5B37] text-white shadow-xs'
                          : 'text-[#4B554F] hover:text-[#111614]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex rounded-full bg-[#EDE7D7] p-1 text-xs font-bold">
                {(['1h', '24h', '7d', '30d'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`rounded-full px-3 py-1 font-mono-nums transition-colors cursor-pointer ${
                      range === r
                        ? 'bg-[#111614] text-white'
                        : 'text-[#4B554F] hover:text-[#111614]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Search & Status Code Filter */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search route, email, error message, or method..."
                  className="h-10 w-full rounded-full border border-[#DDD7C8] bg-[#FAF7F0] pl-10 pr-9 text-xs text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B726D] hover:text-[#111614] cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label="Filter by HTTP status"
                value={statusGroup}
                onChange={(e) => setStatusGroup(e.target.value as StatusGroup)}
                className="h-10 rounded-full border border-[#DDD7C8] bg-[#FAF7F0] px-4 text-xs font-bold text-[#111614] focus:border-[#0B5B37] focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="ALL">All status codes</option>
                <option value="2XX">2xx Success</option>
                <option value="4XX">4xx Client Errors</option>
                <option value="5XX">5xx / Network Errors</option>
              </select>
            </div>
          </div>

          {/* Log Stream */}
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-xs text-[#6B726D]">
              <Spinner size="md" />
              <span>Loading audit events...</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="py-14 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#E5F4EC] text-[#0B5B37]">
                <ShieldCheck className="size-6" />
              </span>
              <p className="mt-3 font-display text-sm font-extrabold text-[#111614]">
                No matching audit events
              </p>
              <p className="mt-1 text-xs text-[#6B726D]">
                New API mutations, failed requests, and Fleet alerts will stream
                here automatically.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#F1ECE1]">
              {logs.map((entry) => {
                const isExpanded = expandedId === entry.id;
                const isError =
                  entry.level === 'ERROR' ||
                  entry.statusCode >= 500 ||
                  entry.statusCode === 0;
                const isWarn = !isError && (entry.level === 'WARN' || entry.statusCode >= 400);

                return (
                  <div key={entry.id} className="py-3 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : entry.id)
                      }
                      className="flex w-full flex-col gap-2 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-[#FAF7F0] sm:flex-row sm:items-center sm:justify-between cursor-pointer"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span
                          className={`mt-0.5 shrink-0 rounded-full px-2.5 py-0.5 font-mono-nums text-[10.5px] font-extrabold ${
                            isError
                              ? 'bg-[#FDF1F1] text-[#C93B2B]'
                              : isWarn
                                ? 'bg-[#FEF3C7] text-[#92610B]'
                                : 'bg-[#E5F4EC] text-[#0B5B37]'
                          }`}
                        >
                          {entry.statusCode === 0 ? 'NET' : entry.statusCode}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-[#FAF7F0] px-1.5 py-0.5 font-mono-nums text-[10px] font-extrabold text-[#111614] border border-[#E7E1D3]">
                              {entry.method}
                            </span>
                            <span className="truncate font-mono-nums text-xs font-bold text-[#111614]">
                              {entry.route}
                            </span>
                            <span className="rounded-full bg-[#EFEAD8] px-2 py-0.5 text-[10px] font-bold text-[#5E521C]">
                              {entry.category}
                            </span>
                          </div>

                          <p
                            className={`mt-1 line-clamp-2 text-xs ${
                              isError
                                ? 'font-semibold text-[#C93B2B]'
                                : 'text-[#525B56]'
                            }`}
                          >
                            {entry.errorMessage || entry.summary}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-3 pl-9 font-mono-nums text-[11px] text-[#6B726D] sm:pl-0">
                        {entry.actorEmail && (
                          <span className="max-w-[160px] truncate font-sans font-medium text-[#4F5852]">
                            {entry.actorEmail}
                          </span>
                        )}
                        <span
                          className={`font-bold ${
                            entry.durationMs >= 2000
                              ? 'text-[#9A6B16]'
                              : 'text-[#525B56]'
                          }`}
                        >
                          {entry.durationMs}ms
                        </span>
                        <span>{formatRelative(entry.createdAt, nowMs)}</span>
                        <ChevronDown
                          className={`size-3.5 transition-transform ${
                            isExpanded ? 'rotate-180 text-[#0B5B37]' : ''
                          }`}
                        />
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div className="mx-2.5 mt-2 space-y-2.5 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 text-xs">
                            <div className="grid grid-cols-2 gap-2.5 font-mono-nums text-[11px] sm:grid-cols-4">
                              <div>
                                <span className="block font-sans text-[10px] font-bold text-[#6B726D]">
                                  Timestamp
                                </span>
                                <span className="text-[#111614]">
                                  {new Date(entry.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <div>
                                <span className="block font-sans text-[10px] font-bold text-[#6B726D]">
                                  Actor
                                </span>
                                <span className="text-[#111614]">
                                  {entry.actorRole}
                                  {entry.actorEmail
                                    ? ` · ${entry.actorEmail}`
                                    : ''}
                                </span>
                              </div>
                              <div>
                                <span className="block font-sans text-[10px] font-bold text-[#6B726D]">
                                  IP Address
                                </span>
                                <span className="text-[#111614]">
                                  {entry.ip || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block font-sans text-[10px] font-bold text-[#6B726D]">
                                  Duration
                                </span>
                                <span className="text-[#111614]">
                                  {entry.durationMs}ms
                                </span>
                              </div>
                            </div>

                            {entry.errorMessage && (
                              <div className="rounded-xl border border-[#F5C6C2] bg-[#FDF1F1] p-3 font-mono-nums text-[11px] text-[#C93B2B]">
                                <strong>Error:</strong> {entry.errorMessage}
                              </div>
                            )}

                            {entry.metadata && (
                              <div>
                                <span className="mb-1 block text-[10.5px] font-bold text-[#6B726D]">
                                  Sanitized payload metadata (secrets redacted)
                                </span>
                                <pre className="max-h-56 overflow-auto rounded-xl border border-[#E7E1D3] bg-white p-3 font-mono-nums text-[11px] text-[#2E3632]">
                                  {JSON.stringify(entry.metadata, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
