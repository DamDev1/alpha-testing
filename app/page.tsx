'use client';

import React, { useState, useEffect } from 'react';
import LandingHeader from '@/components/landing/LandingHeader';
import HeroSection from '@/components/landing/HeroSection';
import DualTrackSection from '@/components/landing/DualTrackSection';
import SecurityArchitecture from '@/components/landing/SecurityArchitecture';
import TraderCalculator from '@/components/landing/TraderCalculator';
import FAQSection from '@/components/landing/FAQSection';
import LandingFooter from '@/components/landing/LandingFooter';

export default function LandingPage() {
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

  return (
    <div className="min-h-screen flex flex-col surface-base text-theme-primary transition-colors font-sans selection:bg-zinc-800">
      
      {/* Institutional Landing Navigation */}
      <LandingHeader theme={theme} toggleTheme={toggleTheme} />

      {/* Main Page Sections */}
      <main className="flex-1 pt-16">
        <HeroSection />
        <DualTrackSection />
        <TraderCalculator />
        <SecurityArchitecture />
        <FAQSection />
      </main>

      {/* Footer */}
      <LandingFooter />

    </div>
  );
}
