'use client';

import React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from '@/lib/queryClient';
import { AuthProvider } from '@/context/AuthContext';
import { TradingProvider } from '@/context/TradingContext';
import { ThemeProvider } from '@/context/ThemeContext';
import PlatformAnnouncementBanner from '@/components/common/PlatformAnnouncementBanner';

export default function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TradingProvider>
            <PlatformAnnouncementBanner />
            {children}
          </TradingProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

