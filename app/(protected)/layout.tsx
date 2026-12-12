'use client';

import { useAuth } from '@/context/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { PholloLoader } from '@/components/ui';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const needsEmailVerification =
    Boolean(user && user.role !== 'ADMIN' && user.emailVerified === false);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace(pathname.startsWith('/admin') ? '/admin/login' : '/login');
    } else if (needsEmailVerification) {
      router.replace('/verify-email');
    }
  }, [isLoading, user, needsEmailVerification, router, pathname]);

  // Show smooth branded preloader while checking auth
  if (isLoading) {
    return <PholloLoader />;
  }

  // Not authenticated or unverified email, hold until redirect completes
  if (!user || needsEmailVerification) {
    return null;
  }

  return <>{children}</>;
}
