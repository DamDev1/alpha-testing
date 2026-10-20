'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { TerminalTab } from '@/components/Navbar';
import { Flame, Zap, Activity, TrendingUp } from 'lucide-react';

interface BottomNavProps {
  currentTab: TerminalTab;
  setCurrentTab: (tab: TerminalTab) => void;
}

export default function BottomNav({ currentTab, setCurrentTab }: BottomNavProps) {
  const { openPositions } = useTrading();
  const activeCount = openPositions.length;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-theme-subtle px-3 py-2">
      <div className="grid grid-cols-4 items-center gap-1">
        
        {/* Discover */}
        <button
          onClick={() => setCurrentTab('marketplace')}
          className={`flex flex-col items-center justify-center py-1 transition-all cursor-pointer ${
            currentTab === 'marketplace'
              ? 'text-profit font-extrabold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <Flame className="w-4 h-4" />
          <span className="text-[10px] mt-1 tracking-tight">Discover</span>
        </button>

        {/* The Pulse */}
        <button
          onClick={() => setCurrentTab('pulse')}
          className={`flex flex-col items-center justify-center py-1 transition-all relative cursor-pointer ${
            currentTab === 'pulse'
              ? 'text-profit font-extrabold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span className="absolute top-0 right-3 w-2 h-2 rounded-full bg-profit animate-ping" />
          <span className="text-[10px] mt-1 tracking-tight">Pulse</span>
        </button>

        {/* Live Copier */}
        <button
          onClick={() => setCurrentTab('live-trades')}
          className={`flex flex-col items-center justify-center py-1 transition-all relative cursor-pointer ${
            currentTab === 'live-trades'
              ? 'text-profit font-extrabold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <Activity className="w-4 h-4" />
          {activeCount > 0 && (
            <span className="absolute top-0 right-3 px-1 rounded-full text-[8px] font-mono-nums font-bold badge-profit">
              {activeCount}
            </span>
          )}
          <span className="text-[10px] mt-1 tracking-tight">Copier</span>
        </button>

        {/* Provider Portal */}
        <button
          onClick={() => setCurrentTab('trader-portal')}
          className={`flex flex-col items-center justify-center py-1 transition-all cursor-pointer ${
            currentTab === 'trader-portal'
              ? 'text-profit font-extrabold'
              : 'text-theme-muted hover:text-theme-primary'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span className="text-[10px] mt-1 tracking-tight">Provider</span>
        </button>

      </div>
    </div>
  );
}
