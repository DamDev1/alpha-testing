'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { OpenTradePosition, TradeHistoryItem } from '@/types';
import {
  Server,
  Lock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Zap,
  ArrowRight,
  TrendingUp,
  Activity,
  Layers,
  DollarSign,
  Clock,
  User,
  Sliders,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
  Eye,
  Check,
} from 'lucide-react';

const POPULAR_SERVERS = [
  'JustMarkets-Demo3',
  'Exness-Real14',
  'ICMarkets-Live02',
  'FTMO-Server01',
  'ForexTime-Live',
];

interface ConnectedTraderInfo {
  subscriptionId: string;
  strategyId: string;
  traderName: string;
  strategyTitle: string;
  lotSizingMode: 'PROPORTIONAL' | 'FIXED';
  lotMultiplier: number;
  lotSize: number;
  emergencyStopEquity: number;
  maxOpenTrades: number;
  expiryDate?: string;
}

interface ConnectedAccount {
  server: string;
  login: string;
  balance?: number;
  equity?: number;
  marginFree?: number;
  margin?: number;
  currency?: string;
  leverage?: number;
  connectedAt?: string;
  connectedTrader?: ConnectedTraderInfo | null;
}

export default function CopierMT5Setup() {
  const { user } = useAuth();

  // Connected Account & Metrics
  const [connectedAccount, setConnectedAccount] = useState<ConnectedAccount | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Form states for re-connecting
  const [server, setServer] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  // Positions & History
  const [positions, setPositions] = useState<OpenTradePosition[]>([]);
  const [history, setHistory] = useState<TradeHistoryItem[]>([]);
  
  // Filter toggle: 'alphasync' vs 'all' (Requested by user)
  const [filterScope, setFilterScope] = useState<'alphasync' | 'all'>('alphasync');

  const fetchAccountAndTrades = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      // 1. Fetch Account Status & Live Balance
      const accRes = await fetch('/api/copier/connect-mt5');
      if (accRes.ok) {
        const accData = await accRes.json();
        if (accData.isConnected && accData.account) {
          setConnectedAccount(accData.account);
        }
      }

      // 2. Fetch Live Positions (AlphaSync + Manual) and History
      const tradesRes = await fetch('/api/copier/trades');
      if (tradesRes.ok) {
        const tradesData = await tradesRes.json();
        if (tradesData.positions && Array.isArray(tradesData.positions)) {
          setPositions(tradesData.positions);
        }
        if (tradesData.history && Array.isArray(tradesData.history)) {
          setHistory(tradesData.history);
        }
      }
    } catch (e) {
      console.error('Failed to sync copier account data', e);
    } finally {
      setLoadingInitial(false);
      if (isManualRefresh) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchAccountAndTrades();

    // Continuous 4-second refresh cycle for real-time trade copying & balance sync
    const interval = setInterval(() => {
      fetchAccountAndTrades();
    }, 4000);

    return () => clearInterval(interval);
  }, [fetchAccountAndTrades]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!server.trim() || !login.trim() || !password.trim()) {
      setErrorMsg('Please enter your MT5 Broker Server, Account Login ID, and Master Password.');
      return;
    }

    setConnecting(true);

    try {
      const res = await fetch('/api/copier/connect-mt5', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mt5Server: server.trim(),
          mt5Login: login.trim(),
          mt5MasterPassword: password.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(
          data.error ||
            `Failed to authenticate on broker server '${server}'. Please check your Login ID and Master Password.`
        );
        setConnecting(false);
        return;
      }

      setConnectedAccount(data.account);
      setSuccessMsg(data.message || 'Connected and verified successfully!');
      setPassword('');
      setIsEditing(false);
      setConnecting(false);
      fetchAccountAndTrades(true);
    } catch (err: unknown) {
      setConnecting(false);
      const msg = err instanceof Error ? err.message : 'Connection failed. Please check your network.';
      setErrorMsg(msg);
    }
  };

  if (loadingInitial) {
    return (
      <div className="surface-card rounded-2xl p-12 border border-theme-subtle flex items-center justify-center gap-3 text-xs text-theme-muted">
        <RefreshCw className="w-5 h-5 animate-spin text-profit" />
        <span className="font-semibold text-sm">Syncing with MetaTrader 5 terminal...</span>
      </div>
    );
  }

  // Filter positions based on user's active toggle
  const alphaSyncPositions = positions.filter((p) => p.isAlphaSync !== false);
  const displayedPositions = filterScope === 'alphasync' ? alphaSyncPositions : positions;

  // Calculate live floating PnL
  const totalFloating = positions.reduce((sum, p) => sum + (p.floatingProfit || 0), 0);
  const alphaSyncFloating = alphaSyncPositions.reduce((sum, p) => sum + (p.floatingProfit || 0), 0);

  // Closed trade history stats
  const totalCopiedProfit = history.reduce((sum, h) => sum + (h.profit || 0), 0);
  const profitableTradesCount = history.filter((h) => h.profit > 0).length;
  const winRate = history.length > 0 ? Math.round((profitableTradesCount / history.length) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl">
      {/* ── TOP HEADER BAR ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black tracking-tight text-theme-primary">
              My MT5 Copier Account
            </h1>
            {connectedAccount && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-profit/15 text-profit border border-profit/30 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-profit animate-pulse" />
                Live MT5 Sync
              </span>
            )}
          </div>
          <p className="text-sm text-theme-muted mt-1">
            Real-time broker balance, connected master strategy, and trade execution filters.
          </p>
        </div>

        {connectedAccount && (
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => fetchAccountAndTrades(true)}
              disabled={refreshing}
              className="px-3.5 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Refresh Balance'}</span>
            </button>
            <button
              onClick={() => {
                setServer(connectedAccount.server);
                setLogin(connectedAccount.login);
                setIsEditing(!isEditing);
              }}
              className="px-3.5 py-2 rounded-xl surface-card text-xs font-bold text-theme-muted hover:text-theme-primary border border-theme-subtle transition-colors cursor-pointer"
            >
              {isEditing ? 'Cancel Edit' : 'Edit Credentials'}
            </button>
          </div>
        )}
      </div>

      {/* ── NOT CONNECTED BANNER ── */}
      {!connectedAccount && !isEditing && (
        <div className="surface-card rounded-2xl p-8 border border-theme-subtle text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-profit/10 border border-profit/20 flex items-center justify-center mx-auto text-profit">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-theme-primary">No MT5 Account Connected Yet</h2>
            <p className="text-xs text-theme-muted max-w-md mx-auto mt-1">
              Connect your MetaTrader 5 account so our 24/7 background worker can mirror trades from your subscribed strategies directly to your broker.
            </p>
          </div>
          <button
            onClick={() => setIsEditing(true)}
            className="px-6 py-2.5 rounded-xl btn-cta text-xs font-bold shadow-md cursor-pointer inline-flex items-center gap-2"
          >
            <Zap className="w-4 h-4" />
            Connect My MT5 Account Now
          </button>
        </div>
      )}

      {/* ── CONNECTED ACCOUNT OVERVIEW CARDS ── */}
      {connectedAccount && (
        <div className="space-y-6">
          {/* Financial Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Balance */}
            <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-wider font-bold text-theme-muted">
                  Available Balance
                </span>
                <Wallet className="w-4 h-4 text-profit" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary">
                  ${(connectedAccount.balance ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs text-theme-muted font-bold">{connectedAccount.currency || 'USD'}</span>
              </div>
              <span className="text-[10px] text-theme-muted mt-1 block">Realized broker cash</span>
            </div>

            {/* Live Equity */}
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
                    (connectedAccount.equity ?? 0) >= (connectedAccount.balance ?? 0) ? 'text-profit' : 'text-loss'
                  }`}
                >
                  ${(connectedAccount.equity ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs text-theme-muted font-bold">{connectedAccount.currency || 'USD'}</span>
              </div>
              <span className="text-[10px] text-theme-muted mt-1 block">Balance + floating P/L</span>
            </div>

            {/* Free Margin */}
            <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-wider font-bold text-theme-muted">
                  Free Margin
                </span>
                <Layers className="w-4 h-4 text-warning" />
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary">
                  ${(connectedAccount.marginFree ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs text-theme-muted font-bold">{connectedAccount.currency || 'USD'}</span>
              </div>
              <span className="text-[10px] text-theme-muted mt-1 block">
                Margin Used: ${connectedAccount.margin?.toFixed(2) || '0.00'}
              </span>
            </div>

            {/* Broker Account Info */}
            <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] uppercase tracking-wider font-bold text-theme-muted">
                  Broker Terminal
                </span>
                <Server className="w-4 h-4 text-profit" />
              </div>
              <div className="text-base font-bold font-mono-nums text-theme-primary truncate">
                #{connectedAccount.login}
              </div>
              <div className="text-xs text-theme-muted font-mono-nums truncate mt-0.5">
                {connectedAccount.server}
              </div>
              <span className="text-[10px] text-profit font-semibold mt-1 block">
                Leverage 1:{connectedAccount.leverage || 500}
              </span>
            </div>
          </div>

          {/* ── CONNECTED MASTER TRADER CARD ── */}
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
                      ACTIVE COPIER
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-theme-primary mt-0.5">
                    {connectedAccount.connectedTrader?.traderName || 'John Ade'}
                    <span className="text-xs text-theme-muted font-normal ml-2">
                      ({connectedAccount.connectedTrader?.strategyTitle || 'Master Scalping Strategy'})
                    </span>
                  </h2>
                </div>
              </div>

              {connectedAccount.connectedTrader?.expiryDate && (
                <div className="text-right">
                  <span className="text-[10px] text-theme-muted block font-semibold uppercase">Subscription Valid Until</span>
                  <span className="text-xs font-bold font-mono-nums text-theme-primary">
                    {new Date(connectedAccount.connectedTrader.expiryDate).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>

            {/* Active Risk Setting Chips */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center gap-3">
                <Sliders className="w-4 h-4 text-profit shrink-0" />
                <div>
                  <span className="text-[10px] text-theme-muted uppercase font-bold block">Lot Sizing Mode</span>
                  <span className="font-bold text-theme-primary font-mono-nums">
                    {connectedAccount.connectedTrader?.lotSizingMode === 'FIXED'
                      ? `Fixed ${connectedAccount.connectedTrader.lotSize} Lots`
                      : `Proportional (${connectedAccount.connectedTrader?.lotMultiplier || 1.0}x multiplier)`}
                  </span>
                </div>
              </div>

              <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-warning shrink-0" />
                <div>
                  <span className="text-[10px] text-theme-muted uppercase font-bold block">Emergency Equity Stop</span>
                  <span className="font-bold text-theme-primary font-mono-nums">
                    ${connectedAccount.connectedTrader?.emergencyStopEquity || 10} floor
                  </span>
                </div>
              </div>

              <div className="surface-elevated rounded-xl p-3 border border-theme-subtle flex items-center gap-3">
                <Activity className="w-4 h-4 text-cyan shrink-0" />
                <div>
                  <span className="text-[10px] text-theme-muted uppercase font-bold block">Concurrent Limit</span>
                  <span className="font-bold text-theme-primary font-mono-nums">
                    Max {connectedAccount.connectedTrader?.maxOpenTrades || 3} Open Trades
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ── LIVE OPEN TRADES WITH REQUESTED TOGGLE ── */}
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
                  Positions running on your MT5 terminal with live broker P/L.
                </p>
              </div>

              {/* ── THE TOGGLE (AlphaSync vs All Trades) ── */}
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

            {/* Positions List */}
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
                        {/* BUY / SELL Indicator */}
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

                            {/* Badge identifying trade source */}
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

                      {/* Profit / Loss */}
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
                    : 'No open trades running on your MT5 account'}
                </p>
                <p className="text-[11px] text-theme-muted mt-0.5">
                  When your connected master trader executes a new position, it will replicate here automatically.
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
                  Completed and closed trades mirrored from master traders.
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
        </div>
      )}

      {/* ── CONNECTION / EDIT FORM ── */}
      {(!connectedAccount || isEditing) && (
        <form onSubmit={handleConnect} className="surface-card rounded-2xl p-6 border border-theme-subtle space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
            <div className="flex items-center gap-2">
              <Server className="w-5 h-5 text-profit" />
              <h2 className="text-sm font-bold text-theme-primary">
                {isEditing ? 'Update MT5 Copier Credentials' : 'Connect MT5 Account'}
              </h2>
            </div>
            {isEditing && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setIsEditing(false);
                }}
                className="text-xs text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2.5 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-xl badge-profit text-xs font-semibold flex items-center gap-2.5 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* MT5 Broker Server */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                MT5 Broker / Server Name
              </label>
              <div className="flex gap-1">
                {POPULAR_SERVERS.slice(0, 3).map((ps) => (
                  <button
                    key={ps}
                    type="button"
                    onClick={() => setServer(ps)}
                    className="text-[9px] px-1.5 py-0.5 rounded surface-elevated text-theme-muted hover:text-profit transition-colors font-mono-nums cursor-pointer"
                  >
                    {ps.split('-')[0]}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              required
              value={server}
              onChange={(e) => setServer(e.target.value)}
              placeholder="e.g. JustMarkets-Demo3 or Exness-Real14"
              className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors font-mono-nums"
            />
          </div>

          {/* Login ID and Master Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                MT5 Account Login ID
              </label>
              <input
                type="text"
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="e.g. 1200488066"
                className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                MT5 Master Trading Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl surface-elevated border border-profit/20 text-xs text-theme-muted flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-profit shrink-0 mt-0.5" />
            <span>
              <strong>Secure Broker Handshake:</strong> Your trading password is verified with the broker and encrypted with <strong>256-bit AES-GCM</strong>.
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={connecting}
            className="w-full py-3.5 rounded-xl btn-cta text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
          >
            {connecting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Authenticating on Broker Server...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {isEditing ? 'Verify & Update Copier Account' : 'Verify & Connect Copier Account'}
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
