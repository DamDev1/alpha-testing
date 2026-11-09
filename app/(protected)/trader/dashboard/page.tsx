'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import TraderPortal from '@/components/trader/TraderPortal';
import { Spinner } from '@/components/ui';

export default function TraderDashboardPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      if (user.role === 'ADMIN') {
        router.replace('/admin');
      } else if (user.role !== 'TRADER') {
        router.replace('/copier/dashboard');
      }
    }
  }, [user, isLoading, router]);

  if (isLoading || !user || user.role !== 'TRADER') {
    return (
      <div className="min-h-screen surface-base flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return <TraderPortal />;
}

