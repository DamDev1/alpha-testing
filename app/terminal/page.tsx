'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import BottomNav from '@/components/BottomNav';
import MarketplaceView from '@/components/MarketplaceView';
import LiveTradesDashboard from '@/components/LiveTradesDashboard';
import TraderPortalView from '@/components/TraderPortalView';
import AdminPortalView from '@/components/AdminPortalView';
import CopyDrawer from '@/components/CopyDrawer';
import { TraderStrategy } from '@/types';

export default function TerminalPage() {
  const [currentTab, setCurrentTab] = useState<'marketplace' | 'live-trades' | 'trader-portal' | 'admin'>('marketplace');
  const [selectedStrategyForCopy, setSelectedStrategyForCopy] = useState<TraderStrategy | null>(null);
  const [isCopyDrawerOpen, setIsCopyDrawerOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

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

  const handleCopySuccess = () => {
    setCurrentTab('live-trades');
  };

  return (
    <div className="min-h-screen flex flex-col surface-base text-theme-primary transition-colors font-sans">
      
      {/* Top Navbar */}
      <Navbar 
        currentTab={currentTab} 
        setCurrentTab={setCurrentTab}
        theme={theme}
        toggleTheme={toggleTheme}
      />

      {/* Main Content View */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-20 pb-24 md:pb-12">
        {currentTab === 'marketplace' && (
          <MarketplaceView
            onSelectStrategyForCopy={handleOpenCopy}
            onNavigateToTraderPortal={() => setCurrentTab('trader-portal')}
          />
        )}

        {currentTab === 'live-trades' && (
          <LiveTradesDashboard />
        )}

        {currentTab === 'trader-portal' && (
          <TraderPortalView />
        )}

        {currentTab === 'admin' && (
          <AdminPortalView />
        )}
      </main>

      {/* Copy Subscription Modal */}
      <CopyDrawer
        strategy={selectedStrategyForCopy}
        isOpen={isCopyDrawerOpen}
        onClose={() => setIsCopyDrawerOpen(false)}
        onSuccess={handleCopySuccess}
      />

      {/* Mobile Bottom Navigation */}
      <BottomNav currentTab={currentTab} setCurrentTab={setCurrentTab} />

      {/* Regulatory Footer */}
      <footer className="border-t border-theme-subtle bg-[var(--bg-surface)] py-6 px-4 sm:px-6 text-[11px] text-theme-muted">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <span className="font-bold text-theme-primary">AlphaSync Engine &copy; 2026</span>
            <span>•</span>
            <span>MT5 MetaApi Cloud Gateway</span>
            <span>•</span>
            <span>Flutterwave Settlements</span>
          </div>
          <div className="text-theme-muted max-w-xl">
            Leveraged financial derivative trading involves significant risk of loss. Past performance does not guarantee future results.
          </div>
        </div>
      </footer>

    </div>
  );
}
