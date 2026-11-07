'use client';

import React, { useState, useEffect } from 'react';
import { useTrading } from '@/context/TradingContext';
import { CopyNotification } from '@/types';
import { Badge, Button } from '@/components/ui';
import {
  X,
  Bell,
  CheckCheck,
  Trash2,
  Zap,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  RefreshCw,
  Clock,
  Sparkles,
  Server,
} from 'lucide-react';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NotificationDrawer({ isOpen, onClose }: NotificationDrawerProps) {
  const {
    notifications,
    markNotificationRead,
    clearAllNotifications,
    simulateIncomingMasterTrade,
  } = useTrading();

  const [filter, setFilter] = useState<'ALL' | 'TRADES' | 'PROTECTIONS'>('ALL');

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
          <div className="w-8 h-8 rounded-xl bg-[var(--cyan)]/15 text-cyan flex items-center justify-center shrink-0 border border-cyan/25">
            <Zap className="w-4 h-4 fill-current" />
          </div>
        );
      case 'TP_HIT':
        return (
          <div className="w-8 h-8 rounded-xl bg-[var(--profit)]/15 text-profit flex items-center justify-center shrink-0 border border-profit/25">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        );
      case 'SL_HIT':
        return (
          <div className="w-8 h-8 rounded-xl bg-[var(--loss)]/15 text-loss flex items-center justify-center shrink-0 border border-loss/25">
            <ArrowDownRight className="w-4 h-4" />
          </div>
        );
      case 'TRADE_CLOSE':
        return (
          <div className="w-8 h-8 rounded-xl bg-theme-subtle text-theme-primary flex items-center justify-center shrink-0 border border-theme-subtle">
            <ShieldCheck className="w-4 h-4" />
          </div>
        );
      case 'SUB_RENEW':
      case 'ESCROW_REFUNDED':
      case 'ESCROW_RELEASED':
        return (
          <div className="w-8 h-8 rounded-xl bg-[var(--profit)]/15 text-profit flex items-center justify-center shrink-0 border border-profit/25">
            <RefreshCw className="w-4 h-4" />
          </div>
        );
      case 'VERIFICATION_APPROVED':
        return (
          <div className="w-8 h-8 rounded-xl bg-[var(--profit)]/15 text-profit flex items-center justify-center shrink-0 border border-profit/25">
            <ShieldCheck className="w-4 h-4" />
          </div>
        );
      case 'VERIFICATION_REJECTED':
      case 'CIRCUIT_BREAKER_PAUSED':
        return (
          <div className="w-8 h-8 rounded-xl bg-[var(--loss)]/15 text-loss flex items-center justify-center shrink-0 border border-loss/25">
            <ArrowDownRight className="w-4 h-4" />
          </div>
        );
      default:
        return (
          <div className="w-8 h-8 rounded-xl bg-theme-subtle text-theme-primary flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Slide-over Drawer */}
      <div className="relative w-full max-w-md bg-[var(--bg-elevated)] border-l border-theme-subtle h-full flex flex-col shadow-2xl z-10 animate-fade-in-right">
        {/* ── HEADER ── */}
        <div className="p-5 border-b border-theme-subtle flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--profit)]/15 border border-profit/30 flex items-center justify-center text-profit">
              <Bell className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-theme-primary">Replication Feed</h3>
                {unreadCount > 0 && (
                  <Badge variant="profit" size="xs">
                    {unreadCount} new
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-theme-muted">Real-time MT5 bridge execution logs</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                title="Mark all as read"
                className="p-1.5 rounded-lg text-theme-muted hover:text-theme-primary hover:bg-white/5 transition-colors cursor-pointer text-xs flex items-center gap-1"
              >
                <CheckCheck className="w-4 h-4" />
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={clearAllNotifications}
                title="Clear all notifications"
                className="p-1.5 rounded-lg text-theme-muted hover:text-loss hover:bg-loss/10 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-theme-muted hover:text-theme-primary hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── STATUS & TEST ACTION BAR ── */}
        <div className="px-5 py-3 border-b border-theme-subtle bg-black/20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-theme-secondary font-mono-nums">
            <Badge variant="profit" pulse size="xs">
              MT5 Engine Live
            </Badge>
            <span className="text-theme-muted">· 14ms latency</span>
          </div>

          <button
            onClick={() => simulateIncomingMasterTrade()}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[var(--cyan)]/15 border border-cyan/30 text-cyan hover:bg-[var(--cyan)]/25 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Simulate Trade</span>
          </button>
        </div>

        {/* ── FILTER CHIPS ── */}
        <div className="px-5 py-2.5 border-b border-theme-subtle flex items-center gap-2 text-xs">
          {(['ALL', 'TRADES', 'PROTECTIONS'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                filter === tab
                  ? 'bg-[var(--cyan)] text-black font-bold'
                  : 'text-theme-muted hover:text-theme-primary hover:bg-white/5'
              }`}
            >
              {tab === 'ALL' ? 'All Activity' : tab === 'TRADES' ? 'Trades' : 'TP / SL'}
            </button>
          ))}
        </div>

        {/* ── NOTIFICATION ITEMS ── */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredNotifications.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/5 mx-auto flex items-center justify-center text-theme-muted border border-dashed border-theme-subtle">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-theme-primary">No notifications</p>
                <p className="text-[11px] text-theme-muted mt-1 max-w-xs mx-auto">
                  Live trade replications from your subscribed traders will stream here automatically.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => simulateIncomingMasterTrade()}
                icon={<Zap className="w-3.5 h-3.5 fill-black" />}
                className="mt-2"
              >
                Simulate Master Trade
              </Button>
            </div>
          ) : (
            filteredNotifications.map((notif) => {
              const hasProfit = notif.profit !== undefined;
              const isProfitPositive = (notif.profit || 0) >= 0;

              return (
                <div
                  key={notif.id}
                  onClick={() => markNotificationRead(notif.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer relative ${
                    !notif.read
                      ? 'bg-[var(--bg-surface)] border-theme-strong shadow-md'
                      : 'bg-black/20 border-theme-subtle opacity-75 hover:opacity-100 hover:border-theme-strong'
                  }`}
                >
                  {/* Unread indicator dot */}
                  {!notif.read && (
                    <span className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-[var(--profit)]" />
                  )}

                  <div className="flex items-start gap-3">
                    {getNotifIcon(notif)}

                    <div className="flex-1 min-w-0 pr-4">
                      {/* Title & Timestamp */}
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-theme-primary truncate">
                          {notif.title}
                        </span>
                      </div>

                      {/* Message */}
                      <p className="text-xs text-theme-secondary leading-relaxed mb-2">
                        {notif.message}
                      </p>

                      {/* Badges / Metadata row */}
                      <div className="flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="px-2 py-0.5 rounded-md surface-card border border-theme-subtle font-semibold text-theme-primary">
                          {notif.traderName}
                        </span>

                        {notif.symbol && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white/5 font-mono text-cyan">
                            {notif.symbol}
                          </span>
                        )}

                        {hasProfit && (
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono font-bold ${
                              isProfitPositive
                                ? 'bg-[var(--profit)]/15 text-profit border border-profit/30'
                                : 'bg-[var(--loss)]/15 text-loss border border-loss/30'
                            }`}
                          >
                            {isProfitPositive ? '+' : ''}${Math.abs(notif.profit || 0).toFixed(2)}
                          </span>
                        )}

                        {notif.emailSent && (
                          <span className="px-1.5 py-0.5 rounded-md bg-cyan/10 border border-cyan/25 font-semibold text-cyan">
                            In-App &amp; Email Sent
                          </span>
                        )}

                        <span className="ml-auto text-theme-muted flex items-center gap-1 font-mono-nums">
                          <Clock className="w-3 h-3" />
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

        {/* ── FOOTER ── */}
        <div className="p-4 border-t border-theme-subtle bg-black/30 flex items-center justify-between text-[11px] text-theme-muted">
          <div className="flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-cyan" />
            <span>Bridge EA v4.8 Active</span>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onClick={onClose}
          >
            Close Feed
          </Button>
        </div>
      </div>
    </div>
  );
}
