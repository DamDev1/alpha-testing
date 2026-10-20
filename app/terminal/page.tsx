'use client';

import React, { useState, useEffect } from 'react';
import Navbar, { TerminalTab } from '@/components/Navbar';
import BottomNav from '@/components/BottomNav';
import MarketplaceView from '@/components/MarketplaceView';
import PulseFeedView from '@/components/PulseFeedView';
import LiveTradesDashboard from '@/components/LiveTradesDashboard';
import TraderPortalView from '@/components/TraderPortalView';
import CopyDrawer from '@/components/CopyDrawer';
import { TraderStrategy } from '@/types';
import { useTrading } from '@/context/TradingContext';

export default function TerminalPage() {
  const [currentTab, setCurrentTab] = useState<TerminalTab>('marketplace');
  const [selectedStrategyForCopy, setSelectedStrategyForCopy] = useState<TraderStrategy | null>(null);
  const [isCopyDrawerOpen, setIsCopyDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const { strategies } = useTrading();

  useEffect(() => {
    const saved = localStorage.getItem('alphasync_theme') as 'dark' | 'light';
    if (saved) {
      setTheme(saved);
      document.documentElement.classList.toggle('dark', saved === 'dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('alphasync_theme', next);
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const handleOpenCopy = (strategy: TraderStrategy) => {
    setSelectedStrategyForCopy(strategy);
    setIsCopyDrawerOpen(true);
  };

  const handleQuickCopyFromPulse = (strategyTitle: string) => {
    const found = strategies.find((s) => s.strategyTitle.toLowerCase() === strategyTitle.toLowerCase()) || {
      id: `strat_${Date.now()}`,
      userId: 'trader_pulse',
      traderName: 'Alpha Pulse Provider',
      strategyTitle: strategyTitle,
      description: 'Audited institutional strategy with automated risk replication.',
      mt5Server: 'Exness-Real14',
      mt5Login: '8829410',
      monthlyPrice: 50,
      payoutBank: 'Bank',
      payoutAccount: '0000000000',
      verifiedStatus: 'VERIFIED' as const,
      isFeatured: true,
      createdAt: new Date().toISOString(),
      gainPercent: 245.0,
      winRatePercent: 82.0,
      drawdownPercent: 4.2,
      subscribersCount: 180,
    };

    setSelectedStrategyForCopy(found);
    setIsCopyDrawerOpen(true);
  };

  const handleCopySuccess = () => {
    setCurrentTab('live-trades');
  };

  return (
    <div className="min-h-screen flex flex-col surface-base text-theme-primary transition-colors font-sans">
      
      {/* Top Fixed Navbar */}
      <Navbar 
        currentTab={currentTab} 
        setCurrentTab={setCurrentTab}
        theme={theme}
        toggleTheme={toggleTheme}
      />

      {/* Main Content View with offset */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-20 pb-24 md:pb-12">
        {currentTab === 'marketplace' && (
          <MarketplaceView
            onSelectStrategyForCopy={handleOpenCopy}
            onNavigateToTraderPortal={() => setCurrentTab('trader-portal')}
          />
        )}

        {currentTab === 'pulse' && (
          <PulseFeedView
            onQuickCopy={handleQuickCopyFromPulse}
          />
        )}

        {currentTab === 'live-trades' && (
          <LiveTradesDashboard />
        )}

        {currentTab === 'trader-portal' && (
          <TraderPortalView />
        )}
      </main>

      {/* Interactive Copy Subscription Drawer (Lot Slider & Profit Calculator) */}
      <CopyDrawer
        strategy={selectedStrategyForCopy}
        isOpen={isCopyDrawerOpen}
        onClose={() => setIsCopyDrawerOpen(false)}
        onSuccess={handleCopySuccess}
      />

      {/* Mobile Floating Bottom Navigation Dock */}
      <BottomNav currentTab={currentTab} setCurrentTab={setCurrentTab} />

      {/* Institutional Footer */}
      <footer className="border-t border-theme-subtle bg-[var(--bg-surface)] py-6 px-4 sm:px-6 text-[11px] text-theme-muted">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <span className="font-bold text-theme-primary">AlphaSync FOMO &copy; 2026</span>
            <span>•</span>
            <span>MT5 MetaApi Real-time Cloud Engine</span>
            <span>•</span>
            <span className="text-profit font-mono-nums">Sub-20ms Replicating</span>
          </div>

          <div className="text-[10px] text-theme-muted">
            Strict Option A execution: Expired accounts close all copied positions at market price.
          </div>
        </div>
      </footer>

    </div>
  );
}
