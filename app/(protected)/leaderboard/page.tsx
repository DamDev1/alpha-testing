import React, { Suspense } from 'react';
import LeaderboardView from '@/components/leaderboard/LeaderboardView';
import { PholloLoader } from '@/components/ui';

export default function LeaderboardPage() {
  return (
    <Suspense fallback={<PholloLoader />}>
      <LeaderboardView />
    </Suspense>
  );
}
