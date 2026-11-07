'use client';

import { useAuth } from '@/context/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Spinner } from '@/components/ui';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(pathname.startsWith('/admin') ? '/admin/login' : '/login');
    }
  }, [isLoading, user, router, pathname]);

  // Show smooth loader while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen surface-base flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // Not authenticated, hold until redirect completes
  if (!user) {
    return null;
  }

  return <>{children}</>;
}
