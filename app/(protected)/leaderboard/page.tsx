import React, { Suspense } from 'react';
import LeaderboardView from '@/components/leaderboard/LeaderboardView';
import { Spinner } from '@/components/ui';

export default function LeaderboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen surface-base flex items-center justify-center">
          <Spinner size="lg" variant="profit" />
        </div>
      }
    >
      <LeaderboardView />
    </Suspense>
  );
}
