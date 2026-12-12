'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Zap } from 'lucide-react';
import { useTrading } from '@/context/TradingContext';

export default function LiveReplicationToast() {
  const { activeToast, clearActiveToast } = useTrading();

  return (
    <AnimatePresence>
      {activeToast && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-[76px] z-50 md:inset-x-auto md:bottom-5 md:right-5 md:w-full md:max-w-sm"
        >
          <div className="space-y-2.5 rounded-3xl border-[1.5px] border-[#0B5B37] bg-white p-4 text-[#111614] shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-[#111614]">
                  <Zap className="size-3.5 fill-current" />
                </span>
                <span className="truncate text-xs font-extrabold text-[#111614]">
                  {activeToast.title}
                </span>
              </div>

              <button
                type="button"
                onClick={clearActiveToast}
                aria-label="Dismiss notification"
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#FAF7F0] text-[#6B726D] transition-colors hover:bg-[#EFEAD8] hover:text-[#111614] cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            </div>

            <p className="pl-9 text-xs leading-relaxed text-[#525B56]">
              {activeToast.message}
            </p>

            <div className="flex items-center justify-between gap-2 border-t border-[#F1ECE1] pt-2 pl-9 font-mono-nums text-[10.5px]">
              <span className="inline-flex items-center gap-1.5 font-sans font-bold text-[#0B5B37]">
                <span className="size-1.5 rounded-full bg-[#16A34A]" />
                Copied on your MT5
              </span>
              <span className="text-[#7A827D]">{activeToast.timestamp}</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
