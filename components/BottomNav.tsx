'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { Layers, Zap, TrendingUp, ShieldCheck } from 'lucide-react';

interface BottomNavProps {
  currentTab: 'marketplace' | 'live-trades' | 'trader-portal' | 'admin';
  setCurrentTab: (tab: 'marketplace' | 'live-trades' | 'trader-portal' | 'admin') => void;
}

export default function BottomNav({ currentTab, setCurrentTab }: BottomNavProps) {
  const { strategies, openPositions } = useTrading();
  const pendingCount = strategies.filter((s) => s.verifiedStatus === 'PENDING_REVIEW').length;
  const activeCount = openPositions.length;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-theme-subtle px-3 py-2">
      <div className="grid grid-cols-4 items-center gap-1">
        
        {/* Marketplace */}
        <button
          onClick={() => setCurrentTab('marketplace')}
          className={`flex flex-col items-center justify-center py-1 transition-all ${
            currentTab === 'marketplace'
              ? 'text-theme-primary font-bold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span className="text-[10px] mt-1 tracking-tight">Market</span>
        </button>

        {/* Live Trades */}
        <button
          onClick={() => setCurrentTab('live-trades')}
          className={`flex flex-col items-center justify-center py-1 transition-all relative ${
            currentTab === 'live-trades'
              ? 'text-profit font-bold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <Zap className="w-4 h-4" />
          {activeCount > 0 && (
            <span className="absolute top-0 right-3 px-1 rounded-full text-[8px] font-mono-nums font-bold badge-profit">
              {activeCount}
            </span>
          )}
          <span className="text-[10px] mt-1 tracking-tight">Copier</span>
        </button>

        {/* Trader Portal */}
        <button
          onClick={() => setCurrentTab('trader-portal')}
          className={`flex flex-col items-center justify-center py-1 transition-all ${
            currentTab === 'trader-portal'
              ? 'text-theme-primary font-bold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span className="text-[10px] mt-1 tracking-tight">Provider</span>
        </button>

        {/* Admin Review */}
        <button
          onClick={() => setCurrentTab('admin')}
          className={`flex flex-col items-center justify-center py-1 transition-all relative ${
            currentTab === 'admin'
              ? 'text-warning font-bold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          {pendingCount > 0 && (
            <span className="absolute top-0 right-3 px-1 rounded-full text-[8px] font-mono-nums font-bold badge-warning">
              {pendingCount}
            </span>
          )}
          <span className="text-[10px] mt-1 tracking-tight">Admin</span>
        </button>

      </div>
    </div>
  );
}
