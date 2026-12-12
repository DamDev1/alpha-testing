'use client';

import React, { Suspense, use } from 'react';
import LeaderProfileView from '@/components/traders/LeaderProfileView';
import { Spinner } from '@/components/ui';

interface PageProps {
  params: Promise<{ id: string }>;
}

function LeaderProfileRouteContent({ paramsPromise }: { paramsPromise: Promise<{ id: string }> }) {
  const { id } = use(paramsPromise);
  return <LeaderProfileView traderId={id} />;
}

export default function TraderProfilePage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center">
          <Spinner size="lg" />
        </div>
      }
    >
      <LeaderProfileRouteContent paramsPromise={params} />
    </Suspense>
  );
}
