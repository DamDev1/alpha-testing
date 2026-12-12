import React, { Suspense } from 'react';
import ForgotPasswordView from '@/components/auth/ForgotPasswordView';
import { PholloLoader } from '@/components/ui';

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<PholloLoader />}>
      <ForgotPasswordView />
    </Suspense>
  );
}
