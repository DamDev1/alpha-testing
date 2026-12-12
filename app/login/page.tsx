'use client';

import React, { Suspense } from 'react';
import AuthView from '@/components/auth/AuthView';
import { PholloLoader } from '@/components/ui';

export default function LoginPage() {
  return (
    <Suspense fallback={<PholloLoader />}>
      <AuthView defaultMode="signin" />
    </Suspense>
  );
}
