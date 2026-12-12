import React, { Suspense } from 'react';
import MyStrategyView from '@/components/strategy/MyStrategyView';
import { PholloLoader } from '@/components/ui';

export default function MyStrategyPage() {
  return (
    <Suspense fallback={<PholloLoader />}>
      <MyStrategyView />
    </Suspense>
  );
}
