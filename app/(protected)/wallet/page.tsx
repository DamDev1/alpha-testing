import React, { Suspense } from 'react';
import WalletView from '@/components/wallet/WalletView';
import { Spinner } from '@/components/ui';

export default function WalletPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen surface-base flex items-center justify-center">
          <Spinner size="lg" variant="profit" />
        </div>
      }
    >
      <WalletView />
    </Suspense>
  );
}
