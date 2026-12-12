'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import LandingHeader from '@/components/landing/LandingHeader';
import HeroSection from '@/components/landing/HeroSection';
import HowItWorks from '@/components/landing/HowItWorks';
import UserTypesSection from '@/components/landing/UserTypesSection';
import LeadersShowcase from '@/components/landing/LeadersShowcase';
import SafetyFaqSection from '@/components/landing/SafetyFaqSection';
import FinalCTA from '@/components/landing/FinalCTA';
import Footer from '@/components/landing/Footer';

export default function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <LandingHeader />
        <main className="overflow-x-clip">
          <HeroSection />
          <HowItWorks />
          <UserTypesSection />
          <LeadersShowcase />
          <SafetyFaqSection />
          <FinalCTA />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
