'use client';

import React, { useState, useEffect, useCallback, use, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import DashboardSidebar, { DashboardTab } from '@/components/dashboard/Sidebar';
import {
  Server,
  Wallet,
  TrendingUp,
  Layers,
  Zap,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  User,
  Sliders,
  Activity,
  Lock,
  Eye,
  SlidersHorizontal,
  X,
} from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

function AccountDetailsContent({ paramsPromise }: { paramsPromise: Promise<{ id: string }> }) {
  const router = useRouter();
  const resolvedParams = use(paramsPromise);
  const accountId = resolvedParams.id;

  const [account, setAccount] = useState<any>(null);
  const [positions, setPositions] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Toggle between 'alphasync' vs 'all' trades
  const [filterScope, setFilterScope] = useState<'alphasync' | 'all'>('alphasync');

  // Edit credentials modal
  const [isEditing, setIsEditing] = useState(false);
  const [editServer, setEditServer] = useState('');
  const [editLogin, setEditLogin] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editName, setEditName] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  const fetchDetails = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`/api/copier/accounts/${accountId}${isManual ? '?refresh=true' : ''}`);
      if (res.ok) {
        const data = await res.json();
        setAccount(data.account);
        setPositions(data.positions || []);
        setHistory(data.history || []);
        if (data.account) {
          setEditServer(data.account.server);
          setEditLogin(data.account.login);
          setEditName(data.account.accountName);
        }
      }
    } catch (e) {
      console.error('Failed to load account details', e);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  }, [accountId]);

  useEffect(() => {
    fetchDetails();
    const interval = setInterval(() => {
      fetchDetails();
    }, 4000);
    return () => clearInterval(interval);
  }, [fetchDetails]);

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');
    setEditSuccess('');
    setEditSubmitting(true);

    try {
      const res = await fetch(`/api/copier/accounts/${accountId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountName: editName.trim(),
          mt5Server: editServer.trim(),
          mt5Login: editLogin.trim(),
          mt5MasterPassword: editPassword.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || 'Failed to update credentials.');
        setEditSubmitting(false);
        return;
      }

      setEditSuccess('Account credentials updated successfully!');
      setTimeout(() => {
        setIsEditing(false);
        setEditPassword('');
        setEditSuccess('');
        fetchDetails(true);
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error.';
      setEditError(msg);
    } finally {
      setEditSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="surface-card rounded-2xl p-16 border border-theme-subtle text-center text-xs text-theme-muted flex items-center justify-center gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-profit" />
        <span className="font-semibold text-sm">Syncing MT5 account metrics...</span>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="surface-card rounded-2xl p-12 border border-theme-subtle text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-loss mx-auto" />
        <h2 className="text-base font-bold text-theme-primary">MT5 Account Not Found</h2>
        <p className="text-xs text-theme-muted">The account you are looking for does not exist or has been removed.</p>
        <Link href="/my-mt5-accounts" className="btn-cta px-4 py-2 rounded-xl text-xs font-bold inline-block">
          Return to All Accounts
        </Link>
      </div>
    );
  }

  const alphaSyncPositions = positions.filter((p) => p.isAlphaSync !== false);
  const displayedPositions = filterScope === 'alphasync' ? alphaSyncPositions : positions;

  const totalCopiedProfit = history.reduce((sum, h) => sum + (h.profit || 0), 0);
  const profitableTradesCount = history.filter((h) => h.profit > 0).length;
  const winRate = history.length > 0 ? Math.round((profitableTradesCount / history.length) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ── TOP BREADCRUMB & HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/my-mt5-accounts"
            className="text-xs font-bold text-theme-muted hover:text-profit transition-colors inline-flex items-center gap-1.5 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Accounts</span>
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black tracking-tight text-theme-primary font-mono-nums">
              Account #{account.login}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-profit/15 text-profit border border-profit/30 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-profit animate-pulse" />
              Live MT5 Sync
            </span>
          </div>
          <p className="text-xs text-theme-muted font-mono-nums mt-0.5">
            Server: {account.server} {account.accountName ? `• ${account.accountName}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => fetchDetails(true)}
            disabled={refreshing}
            className="px-3.5 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
            <span>{refreshing ? 'Syncing...' : 'Refresh Balance'}</span>
          </button>
          <button
            onClick={() => setIsEditing(true)}
            className="px-3.5 py-2 rounded-xl surface-card text-xs font-bold text-theme-muted hover:text-theme-primary border border-theme-subtle transition-colors cursor-pointer"
          >
            Edit Credentials
          </button>
        </div>
      </div>

      {/* ── FINANCIAL METRICS BAR ── */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] uppercase tracking-wider font-bold text-theme-muted">
              Available Balance
            </span>
            <Wallet className="w-4 h-4 text-profit" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary">
              ${(account.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-theme-muted font-bold">{account.currency || 'USD'}</span>
          </div>
          <span className="text-[10px] text-theme-muted mt-1 block">Realized cash balance</span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] uppercase tracking-wider font-bold text-theme-muted">
              Live Equity
            </span>
            <TrendingUp className="w-4 h-4 text-cyan" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span
              className={`text-2xl sm:text-3xl font-black font-mono-nums ${
                (account.equity ?? 0) >= (account.balance ?? 0) ? 'text-profit' : 'text-loss'
              }`}
            >
              ${(account.equity ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-theme-muted font-bold">{account.currency || 'USD'}</span>
          </div>
          <span className="text-[10px] text-theme-muted mt-1 block">Balance + floating P/L</span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] uppercase tracking-wider font-bold text-theme-muted">
              Free Margin
            </span>
            <Layers className="w-4 h-4 text-warning" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary">
              ${(account.marginFree ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-theme-muted font-bold">{account.currency || 'USD'}</span>
          </div>
          <span className="text-[10px] text-theme-muted mt-1 block">
            Margin Used: ${account.margin?.toFixed(2) || '0.00'}
          </span>
        </div>

        <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] uppercase tracking-wider font-bold text-theme-muted">
              Terminal Details
            </span>
            <Server className="w-4 h-4 text-profit" />
          </div>
          <div className="text-base font-bold font-mono-nums text-theme-primary truncate">
            #{account.login}
          </div>
          <div className="text-xs text-theme-muted font-mono-nums truncate mt-0.5">
            {account.server}
          </div>
          <span className="text-[10px] text-profit font-semibold mt-1 block">
            Leverage 1:{account.leverage || 500}
          </span>
        </div>
      </div>

      {/* ── CONNECTED MASTER STRATEGY CARD ── */}
      <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-theme-subtle">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl badge-profit flex items-center justify-center font-black text-xs shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-extrabold tracking-wider text-profit">
                  Connected Master Strategy
                </span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-profit/10 text-profit">
                  AUTO-REPLICATION ACTIVE
                </span>
              </div>
              <h2 className="text-base font-bold text-theme-primary mt-0.5">
                {account.connectedTrader?.traderName || 'John Ade'}
                <span className="text-xs text-theme-muted font-normal ml-2">
                  ({account.connectedTrader?.strategyTitle || 'Master Scalping Strategy'})
                </span>
              </h2>
            </div>
          </div>

          {account.connectedTrader?.expiryDate && (
            <div className="text-right">
              <span className="text-[10px] text-theme-muted block font-semibold uppercase">Subscription Valid Until</span>
              <span className="text-xs font-bold font-mono-nums text-theme-primary">
                {new Date(account.connectedTrader.expiryDate).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>

        {/* Active Risk Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center gap-3">
            <Sliders className="w-4 h-4 text-profit shrink-0" />
            <div>
              <span className="text-[10px] text-theme-muted uppercase font-bold block">Lot Sizing Mode</span>
              <span className="font-bold text-theme-primary font-mono-nums">
                {account.connectedTrader?.lotSizingMode === 'FIXED'
                  ? `Fixed ${account.connectedTrader.lotSize} Lots`
                  : `Proportional (${account.connectedTrader?.lotMultiplier || 1.0}x multiplier)`}
              </span>
            </div>
          </div>

          <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center gap-3">
            <ShieldCheck className="w-4 h-4 text-warning shrink-0" />
            <div>
              <span className="text-[10px] text-theme-muted uppercase font-bold block">Emergency Equity Stop</span>
              <span className="font-bold text-theme-primary font-mono-nums">
                ${account.connectedTrader?.emergencyStopEquity || 10} floor
              </span>
            </div>
          </div>

          <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center gap-3">
            <Activity className="w-4 h-4 text-cyan shrink-0" />
            <div>
              <span className="text-[10px] text-theme-muted uppercase font-bold block">Concurrent Limit</span>
              <span className="font-bold text-theme-primary font-mono-nums">
                Max {account.connectedTrader?.maxOpenTrades || 3} Open Trades
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── LIVE OPEN TRADES WITH TOGGLE FILTER ── */}
      <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-theme-subtle">
          <div>
            <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
              <span>Live Account Positions</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono-nums font-bold badge-profit">
                {displayedPositions.length}
              </span>
            </h3>
            <p className="text-xs text-theme-muted mt-0.5">
              Live positions running on MT5 Account #{account.login}.
            </p>
          </div>

          {/* Toggle filter */}
          <div className="inline-flex rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle shrink-0">
            <button
              type="button"
              onClick={() => setFilterScope('alphasync')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                filterScope === 'alphasync'
                  ? 'bg-[var(--profit)] text-black shadow-sm'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>AlphaSync Only ({alphaSyncPositions.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterScope('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                filterScope === 'all'
                  ? 'bg-[var(--profit)] text-black shadow-sm'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>All Account Trades ({positions.length})</span>
            </button>
          </div>
        </div>

        {displayedPositions.length > 0 ? (
          <div className="space-y-3">
            {displayedPositions.map((pos) => {
              const isProfit = (pos.floatingProfit || 0) >= 0;
              const isAlphaSync = pos.isAlphaSync !== false;

              return (
                <div
                  key={pos.id || pos.ticket}
                  className="surface-elevated rounded-xl p-4 border border-theme-subtle hover:border-[var(--border-focus)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-black text-xs ${
                        pos.type === 'BUY'
                          ? 'bg-profit/15 text-profit border border-profit/30'
                          : 'bg-loss/15 text-loss border border-loss/30'
                      }`}
                    >
                      {pos.type === 'BUY' ? (
                        <ArrowUpRight className="w-5 h-5 text-profit" />
                      ) : (
                        <ArrowDownRight className="w-5 h-5 text-loss" />
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-extrabold text-theme-primary font-mono-nums">
                          {pos.symbol}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                            pos.type === 'BUY' ? 'badge-profit' : 'badge-loss'
                          }`}
                        >
                          {pos.type} {pos.lots} Lots
                        </span>

                        {isAlphaSync ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center gap-1">
                            <Zap className="w-2.5 h-2.5" />
                            AlphaSync ({pos.traderName || 'Master'})
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center gap-1">
                            <User className="w-2.5 h-2.5" />
                            Personal Manual Trade
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs text-theme-muted mt-1 font-mono-nums">
                        <span>Open: {pos.openPrice}</span>
                        <span>•</span>
                        <span>Current: {pos.currentPrice}</span>
                        {pos.ticket && (
                          <>
                            <span>•</span>
                            <span>Ticket #{pos.ticket}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`text-lg font-black font-mono-nums block ${
                        isProfit ? 'text-profit' : 'text-loss'
                      }`}
                    >
                      {isProfit ? `+$${(pos.floatingProfit || 0).toFixed(2)}` : `-$${Math.abs(pos.floatingProfit || 0).toFixed(2)}`}
                    </span>
                    <span className="text-[10px] text-theme-muted font-mono-nums block">
                      {pos.openTime ? pos.openTime.slice(11, 19) : 'Running'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-10 surface-elevated rounded-xl">
            <Activity className="w-8 h-8 text-theme-muted mx-auto mb-2" />
            <p className="text-xs font-bold text-theme-primary">
              {filterScope === 'alphasync'
                ? 'No open AlphaSync copied trades right now'
                : 'No open trades running on this MT5 account'}
            </p>
            <p className="text-[11px] text-theme-muted mt-0.5">
              When the master trader executes an order, it will mirror to this account immediately.
            </p>
          </div>
        )}
      </div>

      {/* ── COPIED TRADE HISTORY (CLOSED TRADES) ── */}
      <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-theme-subtle">
          <div>
            <h3 className="text-base font-bold text-theme-primary flex items-center gap-2">
              <span>AlphaSync Copied Trade History</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono-nums font-bold badge-profit">
                {history.length}
              </span>
            </h3>
            <p className="text-xs text-theme-muted mt-0.5">
              Completed and closed trades mirrored on Account #{account.login}.
            </p>
          </div>

          {history.length > 0 && (
            <div className="flex items-center gap-4 text-xs font-mono-nums">
              <div>
                <span className="text-[10px] text-theme-muted uppercase font-bold block">Total Copied Profit</span>
                <span className={`text-sm font-black ${totalCopiedProfit >= 0 ? 'text-profit' : 'text-loss'}`}>
                  {totalCopiedProfit >= 0 ? `+$${totalCopiedProfit.toFixed(2)}` : `-$${Math.abs(totalCopiedProfit).toFixed(2)}`}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-theme-muted uppercase font-bold block">Win Rate</span>
                <span className="text-sm font-black text-profit">{winRate}%</span>
              </div>
            </div>
          )}
        </div>

        {history.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                  <th className="py-2.5 font-bold">Ticket</th>
                  <th className="py-2.5 font-bold">Trader</th>
                  <th className="py-2.5 font-bold">Symbol</th>
                  <th className="py-2.5 font-bold">Type</th>
                  <th className="py-2.5 font-bold">Volume</th>
                  <th className="py-2.5 font-bold">Open Price</th>
                  <th className="py-2.5 font-bold">Close Price</th>
                  <th className="py-2.5 font-bold text-right">Profit (USD)</th>
                  <th className="py-2.5 font-bold text-right">Closed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-subtle font-mono-nums">
                {history.map((h) => {
                  const isProfit = h.profit >= 0;
                  return (
                    <tr key={h.id || h.ticket} className="hover:bg-[var(--bg-elevated)] transition-colors">
                      <td className="py-3 text-theme-muted">#{h.ticket}</td>
                      <td className="py-3 font-bold text-theme-primary font-sans">{h.traderName}</td>
                      <td className="py-3 font-extrabold text-theme-primary">{h.symbol}</td>
                      <td className="py-3">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${h.type === 'BUY' ? 'badge-profit' : 'badge-loss'}`}>
                          {h.type}
                        </span>
                      </td>
                      <td className="py-3 text-theme-primary">{h.lots}</td>
                      <td className="py-3 text-theme-muted">{h.openPrice}</td>
                      <td className="py-3 text-theme-primary">{h.closePrice}</td>
                      <td className={`py-3 text-right font-extrabold ${isProfit ? 'text-profit' : 'text-loss'}`}>
                        {isProfit ? `+$${h.profit.toFixed(2)}` : `-$${Math.abs(h.profit).toFixed(2)}`}
                      </td>
                      <td className="py-3 text-right text-theme-muted text-[11px] font-sans">
                        {h.closeTime ? h.closeTime.slice(5, 16) : 'Closed'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 surface-elevated rounded-xl text-xs text-theme-muted">
            <Clock className="w-6 h-6 mx-auto mb-2 text-theme-muted" />
            <p className="font-semibold text-theme-primary">No closed trades recorded yet</p>
            <p className="text-[11px] mt-0.5">As mirrored positions reach take-profit or stop-loss, history will populate here.</p>
          </div>
        )}
      </div>

      {/* ── MODAL: EDIT CREDENTIALS ── */}
      {isEditing && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="surface-card w-full max-w-lg rounded-2xl p-6 border border-theme-subtle space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-profit" />
                <h3 className="text-base font-bold text-theme-primary">
                  Update Account #{account.login} Credentials
                </h3>
              </div>
              <button
                onClick={() => setIsEditing(false)}
                className="p-1 rounded-lg text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-3.5 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            {editSuccess && (
              <div className="p-3.5 rounded-xl badge-profit text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{editSuccess}</span>
              </div>
            )}

            <form onSubmit={handleUpdateAccount} className="space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                  Account Name / Nickname
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary focus:outline-none focus:border-profit"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                  MT5 Broker Server
                </label>
                <input
                  type="text"
                  required
                  value={editServer}
                  onChange={(e) => setEditServer(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-profit"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    Account Login ID
                  </label>
                  <input
                    type="text"
                    required
                    value={editLogin}
                    onChange={(e) => setEditLogin(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-profit"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                    Trading Password (Optional)
                  </label>
                  <input
                    type="password"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="Leave blank to keep existing"
                    className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary focus:outline-none focus:border-profit"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-muted hover:text-theme-primary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {editSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Save Updates
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AccountDetailPage({ params }: PageProps) {
  const router = useRouter();

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="copier-mt5"
          setCurrentTab={(tab) => {
            if (tab === 'copier-mt5') return;
            router.push('/dashboard');
          }}
        />
      </Suspense>
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Suspense fallback={<div className="surface-card rounded-2xl p-16 text-center text-xs text-theme-muted">Loading account...</div>}>
            <AccountDetailsContent paramsPromise={params} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
