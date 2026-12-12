'use client';

import React, { Suspense } from 'react';
import AuthView from '@/components/auth/AuthView';
import { PholloLoader } from '@/components/ui';

export default function SignupPage() {
  return (
    <Suspense fallback={<PholloLoader />}>
      <AuthView defaultMode="register" />
    </Suspense>
  );
}
