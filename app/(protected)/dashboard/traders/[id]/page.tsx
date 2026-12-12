'use client';

import React, { Suspense, use } from 'react';
import LeaderProfileView from '@/components/traders/LeaderProfileView';
import { PholloLoader } from '@/components/ui';

interface PageProps {
  params: Promise<{ id: string }>;
}

function LeaderProfileRouteContent({ paramsPromise }: { paramsPromise: Promise<{ id: string }> }) {
  const { id } = use(paramsPromise);
  return <LeaderProfileView traderId={id} />;
}

export default function TraderProfilePage({ params }: PageProps) {
  return (
    <Suspense fallback={<PholloLoader />}>
      <LeaderProfileRouteContent paramsPromise={params} />
    </Suspense>
  );
}
