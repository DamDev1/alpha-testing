'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function TerminalRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard');
  }, [router]);

  return (
    <div className="min-h-screen surface-base flex items-center justify-center text-xs text-theme-muted">
      Redirecting to your dashboard...
    </div>
  );
}
