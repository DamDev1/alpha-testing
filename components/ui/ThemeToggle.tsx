'use client';

import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
}

export default function ThemeToggle({ showLabel = false, className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`inline-flex items-center justify-center gap-2 rounded-lg border border-alpha-border bg-alpha-white px-2.5 py-1.5 text-xs font-semibold text-alpha-navy hover:bg-alpha-border/40 transition-colors cursor-pointer ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="w-4 h-4 text-alpha-orange shrink-0" />
          {showLabel && <span>Light Mode</span>}
        </>
      ) : (
        <>
          <Moon className="w-4 h-4 text-alpha-navy shrink-0" />
          {showLabel && <span>Dark Mode</span>}
        </>
      )}
    </button>
  );
}

