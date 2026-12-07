'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useCopierAccounts, queryKeys } from '@/lib/queries';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Input, Modal } from '@/components/ui';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { SyncAgentItem } from '@/types';
import {
  Server,
  Plus,
  Zap,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Lock,
  Bot,
  ChevronRight,
} from 'lucide-react';

interface CopierAccountItem {
  id: string;
  accountName: string;
  server: string;
  login: string;
  balance: number;
  equity: number;
  marginFree?: number;
  currency?: string;
  leverage?: number;
  connectedTraderName?: string | null;
  connectedStrategyTitle?: string | null;
  status?: string;
  openPositionsCount: number;
  alphaSyncPositionsCount?: number;
}

export default function MyMT5AccountsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading: loading, refetch } = useCopierAccounts();
  const accounts = (data?.accounts || []) as CopierAccountItem[];
  const maxAllowed = data?.maxAllowed ?? 0;
  const agentPrice = data?.agentPrice ?? 10;
  const agents = (data?.agents || []) as SyncAgentItem[];
  const [refreshing, setRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  // Add new account modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newServer, setNewServer] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Buy / Renew Sync Agent modal state
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [renewTarget, setRenewTarget] = useState<SyncAgentItem | null>(null);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!newServer.trim() || !newLogin.trim() || !newPassword.trim()) {
      setFormError('Please fill in server, login, and trading password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/copier/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mt5Server: newServer.trim(),
          mt5Login: newLogin.trim(),
          mt5MasterPassword: newPassword.trim(),
          accountName: newName.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.upgradeRequired || data.agentRequired) {
          setShowAddModal(false);
          setRenewTarget(null);
          setShowAgentModal(true);
        }
        setFormError(data.error || 'Failed to connect MT5 account.');
        setSubmitting(false);
        return;
      }

      setFormSuccess(data.message || 'Account connected successfully!');
      setTimeout(async () => {
        setShowAddModal(false);
        setNewServer('');
        setNewLogin('');
        setNewPassword('');
        setNewName('');
        setFormSuccess('');
        await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const accountCount = accounts.length;
  const canAddMore = accountCount < maxAllowed;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="copier-mt5"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold shrink-0"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs shrink-0">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">My MT5 Accounts</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={handleManualRefresh}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-profit' : ''}`} />
              <span className="hidden sm:inline">{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER & CAPACITY ── */}
          <div className="surface-card rounded-2xl p-4 sm:p-6 border border-theme-subtle flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Server className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                    My MT5 Copier Accounts
                  </h1>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Manage your connected trading accounts and view mirrored execution details.
                  </p>
                </div>
              </div>
            </div>

            {/* Sync Agents & Buy CTA */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 border-t md:border-t-0 md:border-l border-theme-subtle pt-4 md:pt-0 md:pl-6 shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-extrabold text-theme-muted">Sync Agents</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono-nums bg-profit/15 text-profit border border-profit/30">
                    {accountCount} / {maxAllowed} Active
                  </span>
                </div>
                {/* Progress bar */}
                <div className="w-full sm:w-36 h-2 rounded-full bg-[var(--bg-elevated)] mt-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-profit to-cyan transition-all"
                    style={{
                      width: `${maxAllowed > 0 ? Math.min(100, (accountCount / maxAllowed) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>

              <button
                onClick={() => {
                  setRenewTarget(null);
                  setShowAgentModal(true);
                }}
                className="w-full sm:w-auto px-3.5 py-2 rounded-xl surface-elevated text-xs font-bold text-cyan hover:bg-cyan/10 border border-cyan/30 transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>Buy Sync Agent (${agentPrice.toFixed(0)}/mo)</span>
              </button>
            </div>
          </div>

          {/* ── ACTIVE & EXPIRED SYNC AGENTS STRIP ── */}
          {agents.length > 0 && (
            <div className="surface-card rounded-2xl p-4 border border-theme-subtle flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-theme-primary">
                <Bot className="w-4 h-4 text-cyan shrink-0" />
                <span>Your Sync Agent Licenses ({agents.filter((a) => a.status === 'ACTIVE').length} Active)</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {agents.map((ag) => {
                  const isActive = ag.status === 'ACTIVE';
                  return (
                    <div
                      key={ag.id}
                      className={`px-3 py-1.5 rounded-xl border text-[11px] flex items-center gap-2 ${
                        isActive
                          ? 'bg-profit/10 border-profit/30 text-theme-primary'
                          : 'bg-loss/10 border-loss/30 text-loss'
                      }`}
                    >
                      <span className="font-bold">{ag.label}</span>
                      <span className="text-theme-muted font-mono-nums">
                        {isActive ? 'Exp ' : 'Expired '}
                        {new Date(ag.expiryDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRenewTarget(ag);
                          setShowAgentModal(true);
                        }}
                        className="font-bold text-cyan hover:underline cursor-pointer"
                      >
                        Renew
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── ACCOUNTS GRID ── */}
          {loading ? (
            <div className="surface-card rounded-2xl p-16 border border-theme-subtle text-center text-xs text-theme-muted flex items-center justify-center gap-3">
              <RefreshCw className="w-5 h-5 animate-spin text-profit" />
              <span>Loading your connected MT5 accounts...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Existing Account Cards */}
              {accounts.map((acc) => (
                <Link
                  key={acc.id}
                  href={`/my-mt5-accounts/${acc.id}`}
                  className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--profit)]/50 hover:shadow-lg transition-all flex flex-col justify-between group cursor-pointer block relative overflow-hidden"
                >
                  {/* Top Header */}
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-profit animate-pulse" />
                        <span className="text-[11px] uppercase font-extrabold tracking-wider text-profit">
                          Online • Synced
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-nums px-2 py-0.5 rounded-full surface-elevated text-theme-muted font-bold">
                        1:{acc.leverage || 500}
                      </span>
                    </div>

                    <h2 className="text-lg font-black text-theme-primary font-mono-nums group-hover:text-profit transition-colors">
                      #{acc.login}
                    </h2>
                    <p className="text-xs text-theme-muted font-mono-nums">
                      {acc.server}
                    </p>

                    {/* Connected Master Trader Badge */}
                    <div className="mt-3.5 p-2.5 rounded-xl bg-[var(--bg-elevated)] border border-theme-subtle flex items-center gap-2 text-xs">
                      <Zap className="w-3.5 h-3.5 text-profit shrink-0" />
                      <div className="truncate">
                        <span className="text-[10px] text-theme-muted block font-semibold uppercase">Connected Master</span>
                        <span className="font-bold text-theme-primary truncate block">
                          {acc.connectedTraderName || 'No Strategy Assigned'}
                        </span>
                      </div>
                    </div>

                    {/* Financial Metrics */}
                    <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-theme-subtle">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-theme-muted block">Balance</span>
                        <span className="text-base font-black font-mono-nums text-theme-primary">
                          ${acc.balance?.toFixed(2) || '0.00'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-theme-muted block">Live Equity</span>
                        <span
                          className={`text-base font-black font-mono-nums ${
                            (acc.equity || 0) >= (acc.balance || 0) ? 'text-profit' : 'text-loss'
                          }`}
                        >
                          ${acc.equity?.toFixed(2) || '0.00'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Bottom Link */}
                  <div className="mt-4 pt-3 border-t border-theme-subtle flex items-center justify-between text-xs font-bold text-profit">
                    <span>
                      {acc.openPositionsCount} Open Trade{acc.openPositionsCount !== 1 ? 's' : ''}
                    </span>
                    <span className="flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      View Account Details <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}

              {/* Add Account Card (Sync Agent Available) */}
              {canAddMore && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="surface-card rounded-2xl p-6 border-2 border-dashed border-theme-subtle hover:border-profit/50 text-center flex flex-col items-center justify-center gap-3 transition-all cursor-pointer min-h-[260px] group"
                >
                  <div className="w-12 h-12 rounded-2xl bg-profit/10 text-profit flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Plus className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-theme-primary">
                      Connect MT5 Account
                    </h2>
                    <p className="text-xs text-theme-muted mt-1 max-w-[210px] mx-auto">
                      Sync Agent {accountCount + 1} of {maxAllowed} ready. Link an MT5 account to copy a Real Trader.
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-profit mt-1">
                    + Connect Account
                  </span>
                </button>
              )}

              {/* Buy Sync Agent Card (0 Free Agents — Must Purchase Before Connecting) */}
              {!canAddMore && (
                <div className="surface-card rounded-2xl p-6 border border-theme-subtle bg-[var(--bg-surface)]/60 text-center flex flex-col items-center justify-center gap-3 min-h-[260px]">
                  <div className="w-12 h-12 rounded-2xl bg-warning/10 text-warning flex items-center justify-center">
                    <Lock className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-theme-primary">
                      {maxAllowed === 0
                        ? 'No Active Sync Agents (0/0)'
                        : `All Sync Agents In Use (${accountCount}/${maxAllowed})`}
                    </h2>
                    <p className="text-xs text-theme-muted mt-1 max-w-[230px] mx-auto">
                      {maxAllowed === 0
                        ? `Buy a Sync Agent ($${agentPrice.toFixed(0)}/mo) to run your MT5 account 24/7 in the cloud.`
                        : `Each Sync Agent runs 1 MT5 account. Buy another Sync Agent ($${agentPrice.toFixed(0)}/mo) to connect more.`}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setRenewTarget(null);
                      setShowAgentModal(true);
                    }}
                    className="px-4 py-2 rounded-xl btn-cta text-xs font-bold cursor-pointer shadow-md inline-flex items-center gap-1.5"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    {maxAllowed === 0
                      ? `Buy Sync Agent ($${agentPrice.toFixed(0)}/mo)`
                      : `Buy Another Agent ($${agentPrice.toFixed(0)}/mo)`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ── MODAL: CONNECT NEW ACCOUNT ── */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title={
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-profit" />
            <span>Connect New MT5 Account ({accountCount + 1}/{maxAllowed})</span>
          </div>
        }
        description="We check your login with your broker, then store it encrypted."
        size="md"
      >
        <div className="space-y-4">
          {formError && (
            <div className="p-3.5 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div className="p-3.5 rounded-xl badge-profit text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <form onSubmit={handleCreateAccount} className="space-y-4">
            <Input
              label="Account Nickname (Optional)"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Scalping Account 2"
            />

            <Input
              label="MT5 Broker Server"
              type="text"
              required
              value={newServer}
              onChange={(e) => setNewServer(e.target.value)}
              placeholder="e.g. JustMarkets-Demo3 or Exness-Real14"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="Account Login ID"
                type="text"
                required
                value={newLogin}
                onChange={(e) => setNewLogin(e.target.value)}
                placeholder="e.g. 1200488066"
              />

              <Input
                label="Trading Password"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
              />
            </div>

            <div className="p-3 rounded-xl surface-elevated text-xs text-theme-muted flex items-start gap-2">
              <Lock className="w-4 h-4 text-profit shrink-0 mt-0.5" />
              <span>Direct execution credentials required for copy trading orders.</span>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAddModal(false)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={submitting}
                leftIcon={!submitting ? <CheckCircle2 className="w-3.5 h-3.5" /> : undefined}
                className="w-full sm:w-auto"
              >
                {submitting ? 'Authenticating on Broker...' : 'Verify & Add Account'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      {/* ── MODAL: BUY / RENEW MONTHLY SYNC AGENT ── */}
      <BuySyncAgentModal
        isOpen={showAgentModal}
        onClose={() => {
          setShowAgentModal(false);
          setRenewTarget(null);
        }}
        agentPrice={agentPrice}
        renewTarget={renewTarget}
        onPurchased={() => {
          if (!renewTarget) {
            setShowAddModal(true);
          }
        }}
      />
    </div>
  );
}
