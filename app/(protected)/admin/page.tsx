'use client';

import React, { useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import AdminPortalView from '@/components/AdminPortalView';
import { Spinner, Badge } from '@/components/ui';
import { ShieldCheck } from 'lucide-react';

export default function AdminVerificationPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login');
      } else if (user.role !== 'ADMIN') {
        // Strictly block Real Traders and Copy Traders from viewing the Admin Dashboard
        router.replace('/dashboard');
      }
    }
  }, [user, isLoading, router]);

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center gap-3 text-xs text-theme-muted">
        <Spinner size="lg" />
        <span>Verifying Admin authorization...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="overview" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold text-theme-primary">Admin Verification Portal</span>
          </div>

          <Badge variant="warning" size="xs" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
            Authenticated System Admin
          </Badge>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <AdminPortalView />
        </div>
      </main>
    </div>
  );
}
