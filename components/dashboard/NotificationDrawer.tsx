'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CheckCheck,
  Clock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import { CopyNotification } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type NotifFilter = 'ALL' | 'TRADES' | 'PROTECTIONS';

const FILTER_OPTIONS: { value: NotifFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'TRADES', label: 'Trades' },
  { value: 'PROTECTIONS', label: 'TP / SL' },
];

export default function NotificationDrawer({
  isOpen,
  onClose,
}: NotificationDrawerProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );
  const { notifications, markNotificationRead, clearAllNotifications } = useTrading();
  const [filter, setFilter] = useState<NotifFilter>('ALL');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'TRADES') {
      return n.type === 'TRADE_OPEN' || n.type === 'TRADE_CLOSE';
    }
    if (filter === 'PROTECTIONS') {
      return n.type === 'TP_HIT' || n.type === 'SL_HIT';
    }
    return true;
  });

  const handleMarkAllRead = () => {
    notifications.forEach((n) => {
      if (!n.read) markNotificationRead(n.id);
    });
  };

  const getNotifIcon = (notif: CopyNotification) => {
    switch (notif.type) {
      case 'TRADE_OPEN':
        return (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[#FBF1CC] text-[#6F5C16]">
            <Zap className="size-4 fill-current" />
          </span>
        );
      case 'TP_HIT':
        return (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
            <ArrowUpRight className="size-4" />
          </span>
        );
      case 'SL_HIT':
      case 'VERIFICATION_REJECTED':
      case 'CIRCUIT_BREAKER_PAUSED':
        return (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[#FDF1F1] text-[#C93B2B]">
            <ArrowDownRight className="size-4" />
          </span>
        );
      case 'SUB_RENEW':
      case 'ESCROW_REFUNDED':
      case 'ESCROW_RELEASED':
        return (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
            <RefreshCw className="size-4" />
          </span>
        );
      case 'VERIFICATION_APPROVED':
      case 'TRADE_CLOSE':
        return (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
            <ShieldCheck className="size-4" />
          </span>
        );
      default:
        return (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl bg-[#EFEAD8] text-[#111614]">
            <Bell className="size-4" />
          </span>
        );
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#111614]/45 backdrop-blur-xs"
          />

          {/* Slide-over Panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E7E1D3] bg-[#FAF7F0] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-[#111614] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-[#EAE4D7] bg-white px-5 py-4 shrink-0">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#F7C948] text-[#111614]">
                  <Bell className="size-4" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-display text-base font-extrabold text-[#111614]">
                      Notifications
                    </h3>
                    {unreadCount > 0 && (
                      <span className="shrink-0 rounded-full bg-[#E5F4EC] px-2.5 py-0.5 font-mono-nums text-[10.5px] font-extrabold text-[#0B5B37]">
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-[#6B726D]">
                    Live updates from your agents
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    title="Mark all as read"
                    aria-label="Mark all as read"
                    className="flex size-8 items-center justify-center rounded-full border border-[#E5DFD1] bg-[#FAF7F0] text-[#5F6862] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] cursor-pointer"
                  >
                    <CheckCheck className="size-4" />
                  </button>
                )}
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAllNotifications}
                    title="Clear all notifications"
                    aria-label="Clear all notifications"
                    className="flex size-8 items-center justify-center rounded-full border border-[#E5DFD1] bg-[#FAF7F0] text-[#5F6862] transition-colors hover:border-[#F5C6C2] hover:bg-[#FDF1F1] hover:text-[#C93B2B] cursor-pointer"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications"
                  className="flex size-8 items-center justify-center rounded-full bg-[#EFEAD8] text-[#111614] transition-colors hover:bg-[#E5DFD1] cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Segmented Filter Pills */}
            <div className="border-b border-[#EAE4D7] bg-[#FAF7F0] px-5 py-3 shrink-0">
              <div className="grid grid-cols-3 rounded-full bg-[#EDE7D7] p-1">
                {FILTER_OPTIONS.map((opt) => {
                  const active = filter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFilter(opt.value)}
                      className={`relative rounded-full py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                        active ? 'text-white' : 'text-[#3C4540] hover:text-[#111614]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="notif-drawer-filter-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#0B5B37]"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Notification Feed */}
            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {filteredNotifications.length === 0 ? (
                <div className="py-20 text-center">
                  <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-dashed border-[#D6CEBC] bg-white text-[#6B726D]">
                    <Bell className="size-5" />
                  </span>
                  <p className="mt-3 text-sm font-extrabold text-[#111614]">
                    All caught up
                  </p>
                  <p className="mx-auto mt-1 max-w-xs text-xs text-[#6B726D]">
                    Trades copied by your agents and account updates will appear here in real time.
                  </p>
                </div>
              ) : (
                filteredNotifications.map((notif) => {
                  const hasProfit = notif.profit !== undefined;
                  const isProfitPositive = (notif.profit || 0) >= 0;

                  return (
                    <div
                      key={notif.id}
                      onClick={() => markNotificationRead(notif.id)}
                      className={`relative cursor-pointer rounded-2xl border p-3.5 transition-all ${
                        !notif.read
                          ? 'border-[#0B5B37]/40 bg-white shadow-xs'
                          : 'border-[#E7E1D3] bg-white/75 hover:bg-white'
                      }`}
                    >
                      {!notif.read && (
                        <span
                          aria-label="Unread"
                          className="absolute right-3.5 top-3.5 size-2 rounded-full bg-[#0B5B37]"
                        />
                      )}

                      <div className="flex items-start gap-3">
                        {getNotifIcon(notif)}

                        <div className="min-w-0 flex-1 pr-4">
                          <p className="truncate text-xs font-extrabold text-[#111614]">
                            {notif.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#525B56]">
                            {notif.message}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                            {notif.traderName && (
                              <span className="rounded-full border border-[#E7E1D3] bg-[#FAF7F0] px-2.5 py-0.5 font-bold text-[#111614]">
                                {notif.traderName}
                              </span>
                            )}

                            {notif.symbol && (
                              <span className="rounded-full bg-[#EFEAD8] px-2 py-0.5 font-mono-nums font-bold text-[#111614]">
                                {notif.symbol}
                              </span>
                            )}

                            {hasProfit && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono-nums font-extrabold ${
                                  isProfitPositive
                                    ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                    : 'bg-[#FDF1F1] text-[#C93B2B]'
                                }`}
                              >
                                {isProfitPositive ? '+' : '-'}$
                                {Math.abs(notif.profit || 0).toFixed(2)}
                              </span>
                            )}

                            <span className="ml-auto inline-flex items-center gap-1 font-mono-nums text-[#7A827D]">
                              <Clock className="size-3" />
                              {notif.timestamp}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-[#EAE4D7] bg-white px-5 py-3.5 text-xs shrink-0">
              <span className="inline-flex items-center gap-2 font-semibold text-[#5F6862]">
                <span className="size-2 rounded-full bg-[#16A34A]" />
                <span>Live updates active</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[#DDD7C8] bg-[#FAF7F0] px-4 py-1.5 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
