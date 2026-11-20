'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { Zap, X } from 'lucide-react';

export default function LiveReplicationToast() {
  const { activeToast, clearActiveToast } = useTrading();

  if (!activeToast) return null;

  return (
    <div className="fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:max-w-sm sm:w-full z-50 animate-fade-in-up">
      <div className="surface-card rounded-2xl p-4 border border-profit shadow-2xl backdrop-blur-lg bg-[var(--bg-elevated)]/95 text-theme-primary space-y-2.5">
        
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="w-6 h-6 shrink-0 rounded-lg bg-[var(--profit)] text-black flex items-center justify-center font-black animate-pulse">
              <Zap className="w-3.5 h-3.5 fill-black" />
            </div>
            <span className="text-xs font-bold text-profit uppercase tracking-wider truncate">
              {activeToast.title}
            </span>
          </div>

          <button
            type="button"
            onClick={clearActiveToast}
            aria-label="Dismiss notification"
            className="shrink-0 p-1.5 rounded-lg text-theme-muted hover:text-theme-primary hover:bg-black/20 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Message */}
        <div className="text-xs text-theme-primary font-medium leading-relaxed sm:pl-8">
          <p>{activeToast.message}</p>
        </div>

        {/* Footer badge */}
        <div className="sm:pl-8 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[10px] text-theme-muted font-mono-nums pt-1 border-t border-theme-subtle">
          <span className="flex items-center gap-1 text-profit">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--profit)] animate-ping" />
            Copied to your MT5 account
          </span>
          <span>{activeToast.timestamp}</span>
        </div>

      </div>
    </div>
  );
}
