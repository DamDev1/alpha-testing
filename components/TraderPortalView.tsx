'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { 
  TrendingUp, 
  Shield, 
  CheckCircle2, 
  ArrowRight,
} from 'lucide-react';

export default function TraderPortalView() {
  const { user } = useAuth();
  const { strategies, registerStrategy } = useTrading();

  const [traderName, setTraderName] = useState(user?.name || '');
  const [strategyTitle, setStrategyTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mt5Server, setMt5Server] = useState('Exness-Real14');
  const [mt5Login, setMt5Login] = useState('');
  const [investorPassword, setInvestorPassword] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState<number>(40);
  const [payoutBank, setPayoutBank] = useState('Access Bank');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [gainPercent, setGainPercent] = useState<number>(35.4);
  const [drawdownPercent, setDrawdownPercent] = useState<number>(8.2);
  const [winRatePercent, setWinRatePercent] = useState<number>(70);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!traderName.trim() || !strategyTitle.trim() || !mt5Login.trim()) return;

    registerStrategy({
      traderName,
      strategyTitle,
      description,
      mt5Server,
      mt5Login,
      monthlyPrice,
      payoutBank,
      payoutAccount,
      gainPercent,
      drawdownPercent,
      winRatePercent,
    });

    setSubmitted(true);
  };

  return (
    <div className="space-y-6 pb-20 md:pb-12 max-w-4xl mx-auto">
      
      {/* Header */}
      <div className="border-b border-theme-subtle pb-5">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-theme-primary">
          Master Trader Hub
        </h1>
        <p className="text-xs text-theme-muted mt-1">
          Provide your MT5 Investor login to broadcast your trading signals. You receive 80% net payouts via Flutterwave.
        </p>
      </div>

      {/* Real Form to Register Strategy */}
      <div className="p-6 rounded-2xl surface-card space-y-6">
        
        {submitted ? (
          <div className="p-8 text-center space-y-3 badge-profit rounded-xl">
            <CheckCircle2 className="w-10 h-10 text-profit mx-auto" />
            <h3 className="text-sm font-bold text-theme-primary">
              Strategy Submitted for Admin Verification
            </h3>
            <p className="text-xs text-theme-muted max-w-md mx-auto">
              Per <strong>Option 1</strong>, the platform administrator must inspect and approve your strategy before it appears on the public marketplace. Switch to the <strong>Admin (Option 1)</strong> tab to approve it!
            </p>
            <button
              onClick={() => setSubmitted(false)}
              className="mt-2 px-4 py-2 rounded-xl btn-cta text-xs font-bold"
            >
              Submit Another Strategy
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  Trader / Brand Name
                </label>
                <input
                  type="text"
                  required
                  value={traderName}
                  onChange={(e) => setTraderName(e.target.value)}
                  placeholder="e.g. Samuel TradeMaster"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  Strategy Title
                </label>
                <input
                  type="text"
                  required
                  value={strategyTitle}
                  onChange={(e) => setStrategyTitle(e.target.value)}
                  placeholder="e.g. Gold London Breakout"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                Strategy Description & Rules
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe your trading style (instruments, average holding time, risk limits)..."
                className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>

            {/* Read-Only Investor Login Disclaimer */}
            <div className="p-3 rounded-xl surface-elevated text-xs text-theme-secondary flex items-start gap-2">
              <Shield className="w-4 h-4 text-profit shrink-0 mt-0.5" />
              <span>
                <strong>100% Read-Only Security:</strong> As a strategy provider, you enter your <strong>MT5 Investor Password</strong>. It only allows reading trade events. It cannot place trades or withdraw money from your account.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  MT5 Broker Server
                </label>
                <input
                  type="text"
                  required
                  value={mt5Server}
                  onChange={(e) => setMt5Server(e.target.value)}
                  placeholder="e.g. Exness-Real14"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  MT5 Account Login
                </label>
                <input
                  type="text"
                  required
                  value={mt5Login}
                  onChange={(e) => setMt5Login(e.target.value)}
                  placeholder="e.g. 8492011"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  MT5 Investor Password (Read-Only)
                </label>
                <input
                  type="password"
                  required
                  value={investorPassword}
                  onChange={(e) => setInvestorPassword(e.target.value)}
                  placeholder="Read-only password"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--border-focus)]"
                />
              </div>
            </div>

            {/* Performance Stats for Verification */}
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-theme-subtle">
              <div>
                <label className="block text-[10px] uppercase font-semibold text-theme-muted mb-1">
                  Past 30D Gain (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={gainPercent}
                  onChange={(e) => setGainPercent(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-theme-muted mb-1">
                  Max Drawdown (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={drawdownPercent}
                  onChange={(e) => setDrawdownPercent(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-semibold text-theme-muted mb-1">
                  Win Rate (%)
                </label>
                <input
                  type="number"
                  value={winRatePercent}
                  onChange={(e) => setWinRatePercent(parseInt(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Monthly Price & Payout Bank */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-theme-subtle">
              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  Monthly Subscription Fee ($)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-muted font-bold">$</span>
                  <input
                    type="number"
                    min="10"
                    max="500"
                    required
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(parseInt(e.target.value) || 10)}
                    className="w-full pl-7 pr-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums font-bold text-theme-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  Payout Bank (Flutterwave)
                </label>
                <input
                  type="text"
                  required
                  value={payoutBank}
                  onChange={(e) => setPayoutBank(e.target.value)}
                  placeholder="e.g. Access Bank"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                  Account Number
                </label>
                <input
                  type="text"
                  required
                  value={payoutAccount}
                  onChange={(e) => setPayoutAccount(e.target.value)}
                  placeholder="10-digit NUBAN"
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs font-mono-nums text-theme-primary focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="py-2.5 px-5 rounded-xl btn-cta text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              Submit Strategy for Admin Verification
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

          </form>
        )}

      </div>

    </div>
  );
}
