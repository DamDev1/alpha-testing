'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Activity, Sun, Moon, ArrowRight } from 'lucide-react';

interface LandingHeaderProps {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

export default function LandingHeader({ theme, toggleTheme }: LandingHeaderProps) {
  const { isAuthenticated, user } = useAuth();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-theme-subtle bg-[var(--bg-surface)]/90 backdrop-blur-md transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg btn-cta flex items-center justify-center font-black text-xs">
            MT5
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-bold text-base tracking-tight text-theme-primary">
              AlphaSync
            </span>
            <span className="text-[10px] font-mono-nums font-semibold uppercase text-theme-muted">
              CopyTrading
            </span>
          </div>
        </Link>

        {/* Section Links */}
        <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-theme-secondary">
          <a href="#how-it-works" className="hover:text-theme-primary transition-colors">
            How It Works
          </a>
          <a href="#copiers" className="hover:text-theme-primary transition-colors">
            For Copiers
          </a>
          <a href="#traders" className="hover:text-theme-primary transition-colors">
            For Strategy Providers
          </a>
          <a href="#calculator" className="hover:text-theme-primary transition-colors">
            Earnings Calculator
          </a>
          <a href="#security" className="hover:text-theme-primary transition-colors">
            Option A Safety
          </a>
          <a href="#faq" className="hover:text-theme-primary transition-colors">
            FAQ
          </a>
        </nav>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          
          {/* Theme Switcher */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="p-2 rounded-lg border border-theme-subtle text-theme-secondary hover:text-theme-primary transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4 text-theme-primary" />}
          </button>

          {isAuthenticated && user ? (
            <Link
              href="/terminal"
              className="px-4 py-2 rounded-xl btn-cta text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
            >
              Open Terminal
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-2 text-xs font-semibold text-theme-secondary hover:text-theme-primary transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/terminal"
                className="px-4 py-2 rounded-xl btn-cta text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
              >
                Launch App
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

        </div>

      </div>
    </header>
  );
}
