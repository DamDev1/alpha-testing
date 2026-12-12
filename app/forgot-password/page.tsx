import React, { Suspense } from 'react';
import ForgotPasswordView from '@/components/auth/ForgotPasswordView';

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F0]" />}>
      <ForgotPasswordView />
    </Suspense>
  );
}
