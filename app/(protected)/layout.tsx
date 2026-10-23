'use client';

import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  // Show smooth loader while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen surface-base flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--border-subtle)] border-t-[var(--profit)] animate-spin" />
      </div>
    );
  }

  // Not authenticated, hold until redirect completes
  if (!user) {
    return null;
  }

  return <>{children}</>;
}
