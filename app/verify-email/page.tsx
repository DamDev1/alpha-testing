import React, { Suspense } from 'react';
import VerifyEmailView from '@/components/auth/VerifyEmailView';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-alpha-white" />}>
      <VerifyEmailView />
    </Suspense>
  );
}
