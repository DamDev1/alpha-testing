'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import {
  Activity,
  TrendingUp,
  DollarSign,
  Users,
  Zap,
  Server,
  XCircle,
} from 'lucide-react';

interface CopierOverviewProps {
  onNavigate: (tab: 'browse' | 'subscriptions' | 'trades' | 'copier-mt5') => void;
}

export default function CopierOverview({ onNavigate }: CopierOverviewProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { subscriptions, openPositions } = useTrading();

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const totalFloating = openPositions.reduce((sum, p) => sum + p.floatingProfit, 0);
  const totalMonthlySpend = activeSubs.reduce((sum, s) => sum + s.monthlyPrice, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-black tracking-tight text-theme-primary">
          Welcome back, {user?.name?.split(' ')[0] || 'Trader'}
        </h1>
        <p className="text-sm text-theme-muted mt-1">
          Here's a summary of your copy trading activity.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Active Subscriptions"
          value={activeSubs.length.toString()}
          icon={<Users className="w-5 h-5 text-profit" />}
          color="profit"
        />
        <StatCard
          label="Open Trades"
          value={openPositions.length.toString()}
          icon={<Activity className="w-5 h-5 text-cyan" />}
          color="cyan"
        />
        <StatCard
          label="Floating P/L"
          value={totalFloating >= 0 ? `+$${totalFloating.toFixed(2)}` : `-$${Math.abs(totalFloating).toFixed(2)}`}
          icon={<TrendingUp className="w-5 h-5 text-profit" />}
          color={totalFloating >= 0 ? 'profit' : 'loss'}
        />
        <StatCard
          label="Monthly Spend"
          value={`$${totalMonthlySpend}`}
          icon={<DollarSign className="w-5 h-5 text-warning" />}
          color="warning"
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <QuickAction
          title="My MT5 Accounts"
          description="View your connected MT5 accounts, live balances, and master strategies."
          icon={<Server className="w-5 h-5 text-profit" />}
          onClick={() => router.push('/my-mt5-accounts')}
        />
        <QuickAction
          title="Browse Traders"
          description="Find and subscribe to verified MT5 traders."
          icon={<Users className="w-5 h-5 text-cyan" />}
          onClick={() => onNavigate('browse')}
        />
        <QuickAction
          title="My Subscriptions"
          description={`You have ${activeSubs.length} active subscription${activeSubs.length !== 1 ? 's' : ''}.`}
          icon={<DollarSign className="w-5 h-5 text-warning" />}
          onClick={() => onNavigate('subscriptions')}
        />
        <QuickAction
          title="Live Trades"
          description={`${openPositions.length} trade${openPositions.length !== 1 ? 's' : ''} currently running.`}
          icon={<Activity className="w-5 h-5 text-profit" />}
          onClick={() => onNavigate('trades')}
        />
      </div>

      {/* Active Subscriptions Preview */}
      {activeSubs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-theme-primary">Active Subscriptions</h2>
          {activeSubs.map((sub) => (
            <div
              key={sub.id}
              className="surface-card rounded-xl p-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg badge-profit flex items-center justify-center font-black text-xs shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-sm font-bold text-theme-primary block">
                    {sub.traderName}
                  </span>
                  <span className="text-xs text-theme-muted">
                    {sub.strategyTitle} • {sub.lotSize} Lots
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-sm font-bold font-mono-nums text-profit">
                  ${sub.monthlyPrice}/mo
                </span>
                <span className="text-[10px] text-theme-muted block">
                  Expires {sub.expiryDate}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state if no subscriptions */}
      {activeSubs.length === 0 && (
        <div className="text-center py-16 surface-card rounded-2xl">
          <Server className="w-10 h-10 text-theme-muted mx-auto mb-3" />
          <p className="text-sm font-bold text-theme-primary">No active subscriptions</p>
          <p className="text-xs text-theme-muted mt-1 mb-4 max-w-sm mx-auto">
            Subscribe to a trader to start copying their MT5 trades automatically.
          </p>
          <button
            onClick={() => onNavigate('browse')}
            className="px-5 py-2.5 rounded-xl btn-cta text-sm font-bold cursor-pointer shadow-md"
          >
            Browse Traders
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Stat Card ── */
function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
}) {
  const badgeClass =
    color === 'profit'
      ? 'badge-profit'
      : color === 'cyan'
      ? 'badge-cyan'
      : color === 'loss'
      ? 'badge-loss'
      : 'badge-warning';

  return (
    <div className="surface-card rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase text-theme-muted">{label}</span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${badgeClass}`}>
          {icon}
        </div>
      </div>
      <span className="text-2xl font-black font-mono-nums text-theme-primary">{value}</span>
    </div>
  );
}

/* ── Quick Action Card ── */
function QuickAction({
  title,
  description,
  icon,
  onClick,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="text-left surface-card rounded-2xl p-5 hover:border-[var(--border-focus)] transition-all cursor-pointer group"
    >
      <div className="flex items-center gap-3 mb-2">
        {icon}
        <h3 className="text-sm font-bold text-theme-primary group-hover:text-profit transition-colors">
          {title}
        </h3>
      </div>
      <p className="text-xs text-theme-muted leading-relaxed">{description}</p>
    </button>
  );
}
