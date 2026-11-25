import React, { Suspense } from 'react';
import MyStrategyView from '@/components/strategy/MyStrategyView';
import { Spinner } from '@/components/ui';

export default function MyStrategyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen surface-base flex items-center justify-center">
          <Spinner size="lg" variant="profit" />
        </div>
      }
    >
      <MyStrategyView />
    </Suspense>
  );
}
