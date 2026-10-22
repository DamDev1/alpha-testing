'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { Zap, X, ArrowUpRight, ArrowDownRight, CheckCircle2, ShieldCheck } from 'lucide-react';

export default function LiveReplicationToast() {
  const { activeToast, clearActiveToast } = useTrading();

  if (!activeToast) return null;

  const isProfit = (activeToast.profit || 0) >= 0;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full animate-fade-in-up">
      <div className="surface-card rounded-2xl p-4 border border-profit shadow-2xl backdrop-blur-lg bg-[var(--bg-elevated)]/95 text-theme-primary space-y-2.5">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[var(--profit)] text-black flex items-center justify-center font-black animate-pulse">
              <Zap className="w-3.5 h-3.5 fill-black" />
            </div>
            <span className="text-xs font-bold text-profit uppercase tracking-wider">
              {activeToast.title}
            </span>
          </div>

          <button
            onClick={clearActiveToast}
            className="p-1 rounded-lg text-theme-muted hover:text-theme-primary hover:bg-black/20 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Message */}
        <div className="text-xs text-theme-primary font-medium leading-relaxed pl-8">
          <p>{activeToast.message}</p>
        </div>

        {/* Footer badge */}
        <div className="pl-8 flex items-center justify-between text-[10px] text-theme-muted font-mono-nums pt-1 border-t border-theme-subtle">
          <span className="flex items-center gap-1 text-profit">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--profit)] animate-ping" />
            MT5 Execution: 14ms Latency
          </span>
          <span>{activeToast.timestamp}</span>
        </div>

      </div>
    </div>
  );
}
