'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import TraderPortal from '@/components/trader/TraderPortal';
import CopierPortal from '@/components/copier/CopierPortal';
import { Spinner } from '@/components/ui';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user?.role === 'ADMIN') {
      router.replace('/admin');
    }
  }, [user, isLoading, router]);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen surface-base flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (user.role === 'ADMIN') {
    return null;
  }

  if (user.role === 'TRADER') {
    return <TraderPortal />;
  }

  return <CopierPortal />;
}
