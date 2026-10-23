'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import { TraderStrategy } from '@/types';
import { BENCHMARK_STRATEGIES } from '@/lib/traderData';
import {
  Users,
  Search,
  Zap,
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ChevronRight,
  ExternalLink,
  Award,
  Filter,
  DollarSign,
  Layers,
  Sparkles,
} from 'lucide-react';

export default function BrowseTradersPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { strategies } = useTrading();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRisk, setSelectedRisk] = useState<'all' | 'low' | 'medium' | 'high'>('all');
  const [sortBy, setSortBy] = useState<'gain' | 'winrate' | 'copiers'>('gain');

  // Subscribe Drawer state
  const [selectedStrategyForSubscribe, setSelectedStrategyForSubscribe] = useState<TraderStrategy | null>(null);
  const [isSubscribeDrawerOpen, setIsSubscribeDrawerOpen] = useState(false);

  // Combine DB strategies with verified benchmark strategies
  const dbVerified = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');
  const allStrategies = dbVerified.length > 0 ? dbVerified : BENCHMARK_STRATEGIES;

  // Filter
  const filtered = allStrategies.filter((s) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      s.strategyTitle.toLowerCase().includes(q) ||
      s.traderName.toLowerCase().includes(q) ||
      (s.description && s.description.toLowerCase().includes(q));

    if (!matchesSearch) return false;

    if (selectedRisk === 'low') return (s.drawdownPercent || 0) <= 8;
    if (selectedRisk === 'medium') return (s.drawdownPercent || 0) > 8 && (s.drawdownPercent || 0) <= 15;
    if (selectedRisk === 'high') return (s.drawdownPercent || 0) > 15 || (s.gainPercent || 0) > 40;
    return true;
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'winrate') return (b.winRatePercent || 0) - (a.winRatePercent || 0);
    if (sortBy === 'copiers') return (b.activeCopiers || 0) - (a.activeCopiers || 0);
    return (b.gainPercent || 0) - (a.gainPercent || 0);
  });

  const handleOpenSubscribe = (strat: TraderStrategy) => {
    setSelectedStrategyForSubscribe(strat);
    setIsSubscribeDrawerOpen(true);
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="browse"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">Browse Traders</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/my-subscription"
              className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors"
            >
              <DollarSign className="w-3.5 h-3.5 text-profit" />
              <span>My Subscriptions</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                    Verified Master Traders
                  </h1>
                  <p className="text-xs text-theme-muted mt-0.5">
                    Audited MetaTrader 5 track records with automated cloud trade mirroring.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Verified Traders</span>
                <span className="text-base font-black font-mono-nums text-theme-primary">
                  {allStrategies.length} Audited
                </span>
              </div>
              <div className="surface-elevated px-4 py-2.5 rounded-xl border border-theme-subtle">
                <span className="text-[10px] uppercase font-bold text-theme-muted block">Cloud Execution</span>
                <span className="text-xs font-bold text-profit flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-profit animate-pulse" />
                  0.02s Replicating
                </span>
              </div>
            </div>
          </div>

          {/* ── SEARCH & FILTER CONTROLS ── */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-theme-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by trader name, pair, strategy..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--profit)] transition-colors"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {/* Risk Filter */}
              <div className="inline-flex rounded-xl p-1 bg-[var(--bg-elevated)] border border-theme-subtle shrink-0">
                {(['all', 'low', 'medium', 'high'] as const).map((risk) => (
                  <button
                    key={risk}
                    onClick={() => setSelectedRisk(risk)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-all cursor-pointer ${
                      selectedRisk === risk
                        ? 'bg-[var(--profit)] text-black font-extrabold shadow-sm'
                        : 'text-theme-muted hover:text-theme-primary'
                    }`}
                  >
                    {risk === 'all' ? 'All Risk' : `${risk} Risk`}
                  </button>
                ))}
              </div>

              {/* Sort selector */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3 py-2 rounded-xl surface-elevated border border-theme-subtle text-xs font-bold text-theme-primary focus:outline-none focus:border-[var(--profit)] cursor-pointer"
              >
                <option value="gain">Highest Gain %</option>
                <option value="winrate">Highest Win Rate</option>
                <option value="copiers">Most Copiers</option>
              </select>
            </div>
          </div>

          {/* ── TRADERS GRID ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sorted.map((strat) => (
              <div
                key={strat.id}
                className="surface-card rounded-2xl p-5 border border-theme-subtle hover:border-[var(--profit)]/50 transition-all flex flex-col justify-between group shadow-sm"
              >
                <div>
                  {/* Top: Avatar, Name & Live badge */}
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-base text-black shrink-0 shadow-md">
                        {strat.traderName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-extrabold text-base text-theme-primary">
                            {strat.traderName}
                          </h3>
                          <span className="badge-profit px-2 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            Audited
                          </span>
                        </div>
                        <p className="text-xs text-theme-muted mt-0.5">
                          {strat.strategyTitle}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-theme-muted uppercase font-bold block">Monthly Fee</span>
                      <span className="text-base font-black text-theme-primary font-mono-nums">
                        ${strat.monthlyPrice || 49}
                        <span className="text-xs font-normal text-theme-muted">/mo</span>
                      </span>
                    </div>
                  </div>

                  {/* Description snippet */}
                  <p className="text-xs text-theme-secondary line-clamp-2 mb-4 leading-relaxed">
                    {strat.description || 'Systematic multi-pair algorithmic trading strategy focusing on risk-managed momentum and tight stop-loss parameters.'}
                  </p>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 py-3 border-y border-theme-subtle font-mono-nums mb-4">
                    <div className="surface-elevated p-2.5 rounded-xl text-center">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">All-time Gain</span>
                      <span className="text-sm font-black text-profit block mt-0.5">
                        +{strat.gainPercent || 28.4}%
                      </span>
                    </div>
                    <div className="surface-elevated p-2.5 rounded-xl text-center">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">Win Rate</span>
                      <span className="text-sm font-black text-profit block mt-0.5">
                        {strat.winRatePercent || 74}%
                      </span>
                    </div>
                    <div className="surface-elevated p-2.5 rounded-xl text-center">
                      <span className="text-[10px] uppercase font-bold text-theme-muted block">Max Drawdown</span>
                      <span className="text-sm font-black text-loss block mt-0.5">
                        {strat.drawdownPercent || 6.8}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-theme-muted font-mono-nums flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-profit" />
                    <strong>{strat.activeCopiers || 12}</strong> active copiers
                  </span>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/dashboard/traders/${strat.id}`}
                      className="px-3 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1 transition-colors"
                    >
                      <span>Analytics</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>

                    <button
                      onClick={() => handleOpenSubscribe(strat)}
                      className="btn-cta px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Copy Strategy</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {sorted.length === 0 && (
            <div className="text-center py-16 surface-card rounded-2xl border border-theme-subtle space-y-2">
              <Users className="w-10 h-10 text-theme-muted mx-auto mb-2" />
              <p className="text-sm font-bold text-theme-primary">No traders matching your search</p>
              <p className="text-xs text-theme-muted">Try clearing your filters or search keywords.</p>
            </div>
          )}
        </div>
      </main>

      {/* ── SUBSCRIBE DRAWER MODAL ── */}
      {selectedStrategyForSubscribe && (
        <SubscribeDrawer
          strategy={selectedStrategyForSubscribe}
          isOpen={isSubscribeDrawerOpen}
          onClose={() => {
            setIsSubscribeDrawerOpen(false);
            setSelectedStrategyForSubscribe(null);
          }}
          onSuccess={() => {
            router.push('/my-subscription');
          }}
        />
      )}
    </div>
  );
}
