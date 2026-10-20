'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { 
  Activity, 
  Layers, 
  Zap, 
  TrendingUp, 
  LogOut, 
  Sun, 
  Moon, 
  X,
  Flame,
  Radio
} from 'lucide-react';

export type TerminalTab = 'marketplace' | 'pulse' | 'live-trades' | 'trader-portal';

interface NavbarProps {
  currentTab: TerminalTab;
  setCurrentTab: (tab: TerminalTab) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

export default function Navbar({ currentTab, setCurrentTab, theme, toggleTheme }: NavbarProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const { openPositions, alert, clearAlert } = useTrading();

  const activePositionsCount = openPositions.length;

  return (
    <>
      {/* Toast Alert */}
      {alert && (
        <div 
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-lg w-[92%] px-4 py-3 rounded-xl shadow-2xl flex items-center justify-between text-xs backdrop-blur-md border ${
            alert.type === 'error'
              ? 'badge-loss'
              : alert.type === 'success'
              ? 'badge-profit'
              : alert.type === 'warning'
              ? 'badge-warning'
              : 'surface-elevated text-theme-primary'
          }`}
        >
          <span className="font-medium pr-2">{alert.message}</span>
          <button onClick={clearAlert} className="p-1 hover:opacity-75 rounded-md cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Header */}
      <header className="fixed top-0 left-0 right-0 z-40 w-full border-b border-theme-subtle bg-[var(--bg-surface)]/95 backdrop-blur-md transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          
          {/* Brand */}
          <div 
            onClick={() => setCurrentTab('marketplace')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg btn-cta flex items-center justify-center font-black text-xs shadow-md">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-black text-sm tracking-tight text-theme-primary">
                AlphaSync
              </span>
              <span className="text-[10px] font-mono-nums font-bold uppercase text-profit">
                FOMO
              </span>
            </div>
          </div>

          {/* FOMO Interactive Tabs (Admin Removed) */}
          <nav className="hidden md:flex items-center gap-1.5">
            <button
              onClick={() => setCurrentTab('marketplace')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                currentTab === 'marketplace'
                  ? 'btn-cta shadow-sm'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              Discover Alphas
            </button>

            <button
              onClick={() => setCurrentTab('pulse')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer relative ${
                currentTab === 'pulse'
                  ? 'btn-cta shadow-sm'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-profit animate-pulse" />
              The Pulse
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono-nums font-bold badge-profit">
                LIVE
              </span>
            </button>

            <button
              onClick={() => setCurrentTab('live-trades')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                currentTab === 'live-trades'
                  ? 'btn-cta shadow-sm'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              My Copier
              {activePositionsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono-nums font-bold badge-profit">
                  {activePositionsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setCurrentTab('trader-portal')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                currentTab === 'trader-portal'
                  ? 'btn-cta shadow-sm'
                  : 'text-theme-muted hover:text-theme-primary'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Provider Portal
            </button>
          </nav>

          {/* User Auth & Theme Toggle */}
          <div className="flex items-center gap-2.5">
            
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="p-1.5 rounded-xl border border-theme-subtle text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-warning" /> : <Moon className="w-3.5 h-3.5 text-theme-primary" />}
            </button>

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-xs font-bold text-theme-primary leading-tight">
                    {user.name}
                  </span>
                  <span className="text-[10px] font-mono text-profit">
                    [{user.role}]
                  </span>
                </div>
                <button
                  onClick={logout}
                  title="Sign Out"
                  className="p-1.5 rounded-xl border border-theme-subtle text-theme-muted hover:text-loss transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-3 py-1.5 text-xs font-semibold text-theme-secondary hover:text-theme-primary"
                >
                  Sign In
                </Link>
                <Link
                  href="/signup"
                  className="px-3.5 py-1.5 rounded-xl btn-cta text-xs font-bold shadow-sm"
                >
                  Sign Up
                </Link>
              </div>
            )}

          </div>

        </div>
      </header>
    </>
  );
}
