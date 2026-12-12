'use client';

import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import CopierTopNav from '@/components/copier/CopierTopNav';
import RealTraderDashboard from '@/components/dashboard/RealTraderDashboard';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';

export default function TraderPortal() {
  const { alert, clearAlert } = useTrading();
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* System Alert Banner */}
          <AnimatePresence initial={false}>
            {alert && (
              <motion.div
                key="trader-system-alert"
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
                    <AlertCircle className="size-4 shrink-0 text-[#C93B2B]" />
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

          <RealTraderDashboard />
        </main>

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
