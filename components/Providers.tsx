'use client';

import React from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { TradingProvider } from '@/context/TradingContext';

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <TradingProvider>
        {children}
      </TradingProvider>
    </AuthProvider>
  );
}
