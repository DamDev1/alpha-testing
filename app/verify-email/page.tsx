import React, { Suspense } from 'react';
import VerifyEmailView from '@/components/auth/VerifyEmailView';
import { PholloLoader } from '@/components/ui';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<PholloLoader />}>
      <VerifyEmailView />
    </Suspense>
  );
}
