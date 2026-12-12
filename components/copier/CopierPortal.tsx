'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts } from '@/lib/queries';
import { TraderStrategy } from '@/types';
import { DashboardTab } from '@/components/dashboard/Sidebar';
import CopierTopNav from '@/components/copier/CopierTopNav';
import CopierOverview from '@/components/dashboard/CopierOverview';
import CopierMT5Setup from '@/components/dashboard/CopierMT5Setup';
import BrowseTraders from '@/components/dashboard/BrowseTraders';
import MySubscriptions from '@/components/dashboard/MySubscriptions';
import MyTrades from '@/components/dashboard/MyTrades';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import { AlertCircle, Bot, CheckCircle2, Info, X } from 'lucide-react';

export default function CopierPortal() {
  const router = useRouter();
  const { alert, clearAlert } = useTrading();
  const { data: accountsData, isLoading: accountsLoading, refetch: refetchAccounts } = useCopierAccounts();
  const maxAgents = typeof accountsData?.maxAllowed === 'number' ? accountsData.maxAllowed : 0;
  const agentPrice = accountsData?.agentPrice ?? 10;

  const [currentTab, setCurrentTab] = useState<DashboardTab>('overview');
  const [selectedStrategy, setSelectedStrategy] = useState<TraderStrategy | null>(null);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const hasPromptedAgentRef = useRef(false);

  useEffect(() => {
    if (!accountsLoading && accountsData !== undefined && maxAgents === 0 && !hasPromptedAgentRef.current) {
      hasPromptedAgentRef.current = true;
      setIsAgentModalOpen(true);
    }
  }, [accountsLoading, accountsData, maxAgents]);

  useEffect(() => {
    if (currentTab === 'copier-mt5') {
      router.push('/my-mt5-accounts');
    }
  }, [currentTab, router]);

  const handleOpenSubscribe = (strat: TraderStrategy) => {
    setSelectedStrategy(strat);
    setIsSubscribeOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-8">
          {/* Sync Agent Required Notice Banner */}
          <AnimatePresence initial={false}>
            {!accountsLoading && accountsData !== undefined && maxAgents === 0 && (
              <motion.div
                key="agent-required-banner"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] px-4 py-3 text-xs text-[#111614] shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-[#111614]">
                    <Bot className="size-4" />
                  </span>
                  <span className="min-w-0 break-words font-medium">
                    <strong>Sync Agent Required:</strong> Get a monthly Sync Agent (${agentPrice.toFixed(2)}/mo) before connecting MT5 or copying any leader.
                  </span>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setIsAgentModalOpen(true)}
                  className="shrink-0 rounded-full bg-[#0B5B37] px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#09472B] cursor-pointer"
                >
                  Get an agent (${agentPrice.toFixed(2)}/mo)
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* System Alert Banner */}
          <AnimatePresence initial={false}>
            {alert && (
              <motion.div
                key="system-alert"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#E6E2D8] bg-white px-4 py-3 text-xs font-medium text-[#111614] shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {alert.type === 'success' && (
                    <CheckCircle2 className="size-4 shrink-0 text-[#0B5B37]" />
                  )}
                  {(alert.type === 'error' || alert.type === 'warning') && (
                    <AlertCircle className="size-4 shrink-0 text-[#DC2626]" />
                  )}
                  {alert.type === 'info' && (
                    <Info className="size-4 shrink-0 text-[#0B5B37]" />
                  )}
                  <span className="min-w-0 break-words">{alert.message}</span>
                </div>
                <button
                  type="button"
                  onClick={clearAlert}
                  aria-label="Dismiss alert"
                  className="shrink-0 rounded-full p-1 text-[#6B726D] transition-colors hover:bg-[#FAF7F0] hover:text-[#111614] cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Copy Trader Content */}
          {currentTab === 'overview' && (
            <CopierOverview
              onNavigate={(tab) => setCurrentTab(tab as DashboardTab)}
              onOpenBuyAgent={() => setIsAgentModalOpen(true)}
              onSubscribeStrategy={handleOpenSubscribe}
            />
          )}

          {currentTab === 'copier-mt5' && <CopierMT5Setup />}

          {currentTab === 'browse' && (
            <BrowseTraders onSubscribe={handleOpenSubscribe} />
          )}

          {currentTab === 'subscriptions' && (
            <MySubscriptions
              onBrowseTraders={() => setCurrentTab('browse')}
            />
          )}

          {currentTab === 'trades' && <MyTrades />}
        </main>

        {/* Subscribe Drawer */}
        <SubscribeDrawer
          strategy={selectedStrategy}
          isOpen={isSubscribeOpen}
          onClose={() => {
            setIsSubscribeOpen(false);
            setSelectedStrategy(null);
          }}
          onSuccess={() => {
            refetchAccounts();
          }}
        />

        {/* Notification Drawer */}
        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />

        {/* Sync Agent Required / Buy Modal */}
        <BuySyncAgentModal
          isOpen={isAgentModalOpen}
          onClose={() => setIsAgentModalOpen(false)}
          agentPrice={agentPrice}
          onPurchased={() => {
            refetchAccounts();
          }}
        />

        {/* Live Replication Toast */}
        <LiveReplicationToast />
      </div>
    </MotionConfig>
  );
}
