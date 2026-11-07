'use client';

import React from 'react';
import LandingHeader from '@/components/landing/LandingHeader';
import HeroSection from '@/components/landing/HeroSection';
import HowItWorks from '@/components/landing/HowItWorks';
import UserTypesSection from '@/components/landing/UserTypesSection';
import FinalCTA from '@/components/landing/FinalCTA';
import Footer from '@/components/landing/Footer';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-alpha-white text-alpha-navy">
      <LandingHeader />
      <main className="pt-16">
        <HeroSection />
        <HowItWorks />
        <UserTypesSection />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
