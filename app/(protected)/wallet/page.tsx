import React, { Suspense } from 'react';
import WalletView from '@/components/wallet/WalletView';
import { Spinner } from '@/components/ui';

export default function WalletPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <WalletView />
    </Suspense>
  );
}
