'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import AdminPortalView from '@/components/AdminPortalView';

export default function AdminVerificationPage() {
  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="overview" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">Admin Verification Center</span>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <AdminPortalView />
        </div>
      </main>
    </div>
  );
}

