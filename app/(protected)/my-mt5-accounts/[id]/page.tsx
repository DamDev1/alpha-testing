'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import Link from 'next/link';
import { MotionConfig, motion } from 'framer-motion';
import { useCopierAccount, useUpdateCopierAccount } from '@/lib/queries';
import CopierTopNav from '@/components/copier/CopierTopNav';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { Modal, Spinner } from '@/components/ui';
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Eye,
  Layers,
  RefreshCw,
  Server,
  ShieldCheck,
  Sliders,
  TrendingUp,
  User,
  Wallet,
  Zap,
} from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

function AccountDetailsContent({ paramsPromise }: { paramsPromise: Promise<{ id: string }> }) {
  const resolvedParams = use(paramsPromise);
  const accountId = resolvedParams.id;

  const { data, isLoading: loading, refetch } = useCopierAccount(accountId);
  const account = data?.account;
  const positions = data?.positions || [];
  const history = data?.history || [];

  const updateMutation = useUpdateCopierAccount(accountId);

  const [refreshing, setRefreshing] = useState(false);
  const [filterScope, setFilterScope] = useState<'alphasync' | 'all'>('alphasync');

  // Edit credentials modal
  const [isEditing, setIsEditing] = useState(false);
  const [editServer, setEditServer] = useState('');
  const [editLogin, setEditLogin] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editName, setEditName] = useState('');
  const editSubmitting = updateMutation.isPending;
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  useEffect(() => {
    if (account) {
      queueMicrotask(() => {
        setEditServer(account.server || '');
        setEditLogin(account.login || '');
        setEditName(account.accountName || '');
      });
    }
  }, [account]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');
    setEditSuccess('');

    try {
      await updateMutation.mutateAsync({
        accountName: editName.trim(),
        mt5Server: editServer.trim(),
        mt5Login: editLogin.trim(),
        mt5MasterPassword: editPassword.trim() || undefined,
      });

      setEditSuccess('Account credentials updated!');
      setTimeout(() => {
        setIsEditing(false);
        setEditPassword('');
        setEditSuccess('');
      }, 900);
    } catch (err: unknown) {
      setEditError(err instanceof Error ? err.message : 'Network error.');
    }
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white p-16 text-xs text-[#6B726D]">
        <Spinner size="md" />
        <span className="font-semibold">Syncing MT5 agent settings...</span>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-[#E7E1D3] bg-white p-10 text-center space-y-4">
        <AlertCircle className="mx-auto size-10 text-[#C93B2B]" />
        <h2 className="text-lg font-extrabold text-[#111614]">MT5 account not found</h2>
        <p className="text-xs text-[#6B726D]">
          This account does not exist or has been removed.
        </p>
        <Link
          href="/my-mt5-accounts"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0B5B37] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#09472B]"
        >
          <ArrowLeft className="size-3.5" />
          <span>Back to My agents</span>
        </Link>
      </div>
    );
  }

  const alphaSyncPositions = positions.filter((p) => p.isAlphaSync !== false);
  const displayedPositions = filterScope === 'alphasync' ? alphaSyncPositions : positions;

  const totalCopiedProfit = history.reduce((sum, h) => sum + (h.profit || 0), 0);
  const profitableTradesCount = history.filter((h) => h.profit > 0).length;
  const winRate =
    history.length > 0 ? Math.round((profitableTradesCount / history.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <Link
            href="/my-mt5-accounts"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#0B5B37] hover:text-[#08462A]"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to My agents</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono-nums text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
              Account #{account.login}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F4EC] px-3 py-1 text-xs font-bold text-[#0B5B37]">
              <span className="size-2 rounded-full bg-[#16A34A]" />
              Live MT5 sync
            </span>
          </div>
          <p className="mt-1 truncate text-xs text-[#6B726D]">
            {account.server}
            {account.accountName ? ` · ${account.accountName}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/45 hover:text-[#0B5B37] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => setIsEditing(true)}
            className="inline-flex h-10 items-center rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
          >
            Edit MT5 credentials
          </motion.button>
        </div>
      </div>

      {/* 4 Financial Metric Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B726D]">
            <span>Balance</span>
            <Wallet className="size-4 text-[#0B5B37]" />
          </div>
          <p className="mt-2 font-display font-mono-nums text-2xl font-extrabold text-[#111614] sm:text-3xl">
            $
            {(account.balance ?? 0).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <span className="mt-1 block text-[11px] text-[#7A827D]">
            {account.currency || 'USD'} realized cash
          </span>
        </div>

        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B726D]">
            <span>Live equity</span>
            <TrendingUp className="size-4 text-[#0B5B37]" />
          </div>
          <p
            className={`mt-2 font-display font-mono-nums text-2xl font-extrabold sm:text-3xl ${
              (account.equity ?? 0) >= (account.balance ?? 0)
                ? 'text-[#0B5B37]'
                : 'text-[#C93B2B]'
            }`}
          >
            $
            {(account.equity ?? 0).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <span className="mt-1 block text-[11px] text-[#7A827D]">
            Balance + floating P&amp;L
          </span>
        </div>

        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B726D]">
            <span>Free margin</span>
            <Layers className="size-4 text-[#9A6B16]" />
          </div>
          <p className="mt-2 font-display font-mono-nums text-2xl font-extrabold text-[#111614] sm:text-3xl">
            $
            {(account.marginFree ?? 0).toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
          <span className="mt-1 block font-mono-nums text-[11px] text-[#7A827D]">
            Used: ${account.margin?.toFixed(2) || '0.00'}
          </span>
        </div>

        <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs sm:p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#6B726D]">
            <span>Terminal</span>
            <Server className="size-4 text-[#0B5B37]" />
          </div>
          <p className="mt-2 truncate font-mono-nums text-lg font-extrabold text-[#111614]">
            #{account.login}
          </p>
          <span className="mt-0.5 block truncate text-xs text-[#6B726D]">
            {account.server}
          </span>
          <span className="mt-1 block font-mono-nums text-[11px] font-bold text-[#0B5B37]">
            Leverage 1:{account.leverage || 500}
          </span>
        </div>
      </div>

      {/* Connected Leader & Risk Controls */}
      <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#EFEAE0] pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
              <Zap className="size-4" />
            </span>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B5B37]">
                Connected leader
              </span>
              <h2 className="text-base font-extrabold text-[#111614]">
                {account.connectedTrader?.traderName || 'No leader assigned'}
                {account.connectedTrader?.strategyTitle && (
                  <span className="ml-2 text-xs font-medium text-[#6B726D]">
                    · {account.connectedTrader.strategyTitle}
                  </span>
                )}
              </h2>
            </div>
          </div>

          {account.connectedTrader?.expiryDate ? (
            <div className="text-left sm:text-right">
              <span className="block text-[11px] font-medium text-[#6B726D]">
                Subscription active until
              </span>
              <span className="font-mono-nums text-xs font-extrabold text-[#111614]">
                {new Date(account.connectedTrader.expiryDate).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
          ) : (
            <Link
              href="/browse-traders"
              className="inline-flex h-9 items-center justify-center rounded-full bg-[#0B5B37] px-4 text-xs font-bold text-white hover:bg-[#09472B]"
            >
              Pick a leader
            </Link>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl bg-[#FAF7F0] p-3.5 text-xs">
            <Sliders className="size-4 shrink-0 text-[#0B5B37]" />
            <div>
              <span className="block text-[11px] font-medium text-[#6B726D]">Lot sizing</span>
              <span className="font-mono-nums font-extrabold text-[#111614]">
                {account.connectedTrader?.lotSizingMode === 'FIXED'
                  ? `Fixed ${account.connectedTrader.lotSize} lots`
                  : `Proportional (${account.connectedTrader?.lotMultiplier || 1.0}x)`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-[#FAF7F0] p-3.5 text-xs">
            <ShieldCheck className="size-4 shrink-0 text-[#9A6B16]" />
            <div>
              <span className="block text-[11px] font-medium text-[#6B726D]">
                Equity stop floor
              </span>
              <span className="font-mono-nums font-extrabold text-[#111614]">
                ${account.connectedTrader?.emergencyStopEquity || 10}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-[#FAF7F0] p-3.5 text-xs">
            <Activity className="size-4 shrink-0 text-[#0B5B37]" />
            <div>
              <span className="block text-[11px] font-medium text-[#6B726D]">
                Max open trades
              </span>
              <span className="font-mono-nums font-extrabold text-[#111614]">
                {account.connectedTrader?.maxOpenTrades || 3} concurrent
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Live Positions */}
      <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#EFEAE0] pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-extrabold text-[#111614]">Live positions</h3>
            <p className="mt-0.5 text-xs text-[#6B726D]">
              Open trades running on MT5 #{account.login}
            </p>
          </div>

          <div className="inline-flex rounded-full bg-[#EDE7D7] p-1">
            <button
              type="button"
              onClick={() => setFilterScope('alphasync')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                filterScope === 'alphasync'
                  ? 'bg-[#0B5B37] text-white'
                  : 'text-[#4F5852] hover:text-[#111614]'
              }`}
            >
              <Zap className="size-3" />
              <span>AlphaSync ({alphaSyncPositions.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setFilterScope('all')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                filterScope === 'all'
                  ? 'bg-[#0B5B37] text-white'
                  : 'text-[#4F5852] hover:text-[#111614]'
              }`}
            >
              <Eye className="size-3" />
              <span>All trades ({positions.length})</span>
            </button>
          </div>
        </div>

        {displayedPositions.length > 0 ? (
          <div className="mt-4 space-y-2.5">
            {displayedPositions.map((pos) => {
              const isProfit = (pos.floatingProfit || 0) >= 0;
              const isAlphaSync = pos.isAlphaSync !== false;

              return (
                <div
                  key={pos.id || pos.ticket}
                  className="flex flex-col justify-between gap-3 rounded-2xl bg-[#FAF7F0] p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                        pos.type === 'BUY'
                          ? 'bg-[#E5F4EC] text-[#0B5B37]'
                          : 'bg-[#FDECEC] text-[#C93B2B]'
                      }`}
                    >
                      {pos.type === 'BUY' ? (
                        <ArrowUpRight className="size-5" />
                      ) : (
                        <ArrowDownRight className="size-5" />
                      )}
                    </span>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-nums text-sm font-extrabold text-[#111614]">
                          {pos.symbol}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            pos.type === 'BUY'
                              ? 'bg-[#E5F4EC] text-[#0B5B37]'
                              : 'bg-[#FDECEC] text-[#C93B2B]'
                          }`}
                        >
                          {pos.type} {pos.lots}
                        </span>
                        {isAlphaSync ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-[#0B5B37]">
                            <Zap className="size-2.5" />
                            {pos.traderName || 'AlphaSync'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-[#6B726D]">
                            <User className="size-2.5" />
                            Manual
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-mono-nums text-xs text-[#6B726D]">
                        Open {pos.openPrice} → {pos.currentPrice}
                        {pos.ticket ? ` · #${pos.ticket}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <span
                      className={`block font-mono-nums text-lg font-extrabold ${
                        isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                      }`}
                    >
                      {isProfit
                        ? `+$${(pos.floatingProfit || 0).toFixed(2)}`
                        : `-$${Math.abs(pos.floatingProfit || 0).toFixed(2)}`}
                    </span>
                    <span className="font-mono-nums text-[11px] text-[#7A827D]">
                      {pos.openTime ? pos.openTime.slice(11, 19) : 'Running'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-[#FAF7F0] px-4 py-10 text-center">
            <Activity className="mx-auto size-7 text-[#8A928C]" />
            <p className="mt-2 text-xs font-extrabold text-[#111614]">
              {filterScope === 'alphasync'
                ? 'No open copied trades right now'
                : 'No open trades on this MT5 account'}
            </p>
            <p className="mt-0.5 text-xs text-[#6B726D]">
              New trades from your leader will mirror here automatically.
            </p>
          </div>
        )}
      </section>

      {/* Closed Trade History */}
      <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#EFEAE0] pb-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-extrabold text-[#111614]">
              Copied trade history{' '}
              <span className="ml-1 rounded-full bg-[#E5F4EC] px-2.5 py-0.5 font-mono-nums text-xs font-bold text-[#0B5B37]">
                {history.length}
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-[#6B726D]">
              Closed orders mirrored on Account #{account.login}
            </p>
          </div>

          {history.length > 0 && (
            <div className="flex items-center gap-5 font-mono-nums text-xs">
              <div>
                <span className="block font-sans text-[11px] text-[#6B726D]">Total profit</span>
                <span
                  className={`text-sm font-extrabold ${
                    totalCopiedProfit >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                  }`}
                >
                  {totalCopiedProfit >= 0
                    ? `+$${totalCopiedProfit.toFixed(2)}`
                    : `-$${Math.abs(totalCopiedProfit).toFixed(2)}`}
                </span>
              </div>
              <div>
                <span className="block font-sans text-[11px] text-[#6B726D]">Win rate</span>
                <span className="text-sm font-extrabold text-[#111614]">{winRate}%</span>
              </div>
            </div>
          )}
        </div>

        {history.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFEAE0] text-[11px] font-bold text-[#6B726D]">
                  <th className="py-2.5 pr-3">Ticket</th>
                  <th className="py-2.5 pr-3">Leader</th>
                  <th className="py-2.5 pr-3">Symbol</th>
                  <th className="py-2.5 pr-3">Side</th>
                  <th className="py-2.5 pr-3">Lots</th>
                  <th className="py-2.5 pr-3">Entry → Exit</th>
                  <th className="py-2.5 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECE1] font-mono-nums">
                {history.map((h) => {
                  const isProfit = h.profit >= 0;
                  return (
                    <tr key={h.id || h.ticket} className="hover:bg-[#FAF7F0]">
                      <td className="py-3 pr-3 text-[#6B726D]">#{h.ticket}</td>
                      <td className="py-3 pr-3 font-sans font-bold text-[#111614]">
                        {h.traderName}
                      </td>
                      <td className="py-3 pr-3 font-extrabold text-[#111614]">{h.symbol}</td>
                      <td className="py-3 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                            h.type === 'BUY'
                              ? 'bg-[#E5F4EC] text-[#0B5B37]'
                              : 'bg-[#FDECEC] text-[#C93B2B]'
                          }`}
                        >
                          {h.type}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-[#111614]">{h.lots}</td>
                      <td className="py-3 pr-3 text-[#6B726D]">
                        {h.openPrice} → {h.closePrice}
                      </td>
                      <td
                        className={`py-3 text-right font-extrabold ${
                          isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                        }`}
                      >
                        {isProfit
                          ? `+$${h.profit.toFixed(2)}`
                          : `-$${Math.abs(h.profit).toFixed(2)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl bg-[#FAF7F0] px-4 py-8 text-center text-xs text-[#6B726D]">
            <Clock className="mx-auto mb-2 size-6 text-[#8A928C]" />
            <p className="font-extrabold text-[#111614]">No closed trades yet</p>
            <p className="mt-0.5">
              Completed trades will appear here as positions close on MT5.
            </p>
          </div>
        )}
      </section>

      {/* Edit Credentials Modal */}
      <Modal
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        title={`Update Account #${account.login}`}
        className="bg-[#FAF7F0] border-[#E7E1D3] text-[#111614]"
      >
        <form onSubmit={handleUpdateAccount} className="space-y-4 text-xs">
          {editError && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#F5C6C2] bg-[#FDF1F1] p-3 font-semibold text-[#C93B2B]">
              <AlertCircle className="size-4 shrink-0" />
              <span>{editError}</span>
            </div>
          )}

          {editSuccess && (
            <div className="flex items-center gap-2 rounded-2xl border border-[#BFE3CE] bg-[#E5F4EC] p-3 font-semibold text-[#0B5B37]">
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{editSuccess}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-bold text-[#111614]">
              Account nickname
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
            />
          </div>

          <div>
            <label className="mb-1.5 block font-bold text-[#111614]">
              MT5 broker server
            </label>
            <input
              type="text"
              required
              value={editServer}
              onChange={(e) => setEditServer(e.target.value)}
              className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-bold text-[#111614]">
                Account login ID
              </label>
              <input
                type="text"
                required
                value={editLogin}
                onChange={(e) => setEditLogin(e.target.value)}
                className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 font-mono-nums text-sm text-[#111614] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-bold text-[#111614]">
                Trading password (optional)
              </label>
              <input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Leave blank to keep existing"
                className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-sm text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none sm:text-xs"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-bold text-[#111614] hover:bg-[#F4EFE4] sm:w-auto cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editSubmitting}
              className="h-11 w-full rounded-full bg-[#0B5B37] px-6 text-xs font-extrabold text-white hover:bg-[#09472B] disabled:opacity-60 sm:w-auto cursor-pointer"
            >
              {editSubmitting ? 'Saving...' : 'Save updates'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function AccountDetailPage({ params }: PageProps) {
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          <Suspense
            fallback={
              <div className="flex items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white p-16 text-xs text-[#6B726D]">
                <Spinner size="md" />
                <span>Loading account...</span>
              </div>
            }
          >
            <AccountDetailsContent paramsPromise={params} />
          </Suspense>
        </main>

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
        <LiveReplicationToast />
      </div>
    </MotionConfig>
  );
}
