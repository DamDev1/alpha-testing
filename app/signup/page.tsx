'use client';

import React, { Suspense } from 'react';
import AuthView from '@/components/auth/AuthView';

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F0]" />}>
      <AuthView defaultMode="register" />
    </Suspense>
  );
}
