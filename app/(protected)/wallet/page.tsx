import React, { Suspense } from 'react';
import WalletView from '@/components/wallet/WalletView';
import { PholloLoader } from '@/components/ui';

export default function WalletPage() {
  return (
    <Suspense fallback={<PholloLoader />}>
      <WalletView />
    </Suspense>
  );
}
