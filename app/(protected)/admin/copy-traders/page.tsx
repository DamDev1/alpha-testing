'use client';

import React, { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Badge, Card, Spinner } from '@/components/ui';
import { User, Subscription } from '@/types';
import {
  Users,
  Search,
  Ban,
  Eye,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

export default function AdminCopyTradersPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [users, setUsers] = useState<User[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchCopyTraders = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.subscriptions)) setSubscriptions(data.subscriptions);
      }
    } catch {
      // ignore
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login');
      } else if (user.role !== 'ADMIN') {
        router.replace('/dashboard');
      } else {
        queueMicrotask(() => {
          void fetchCopyTraders();
        });
      }
    }
  }, [user, isLoading, router, fetchCopyTraders]);

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center gap-3 text-xs text-theme-muted">
        <Spinner size="lg" />
        <span>Verifying Admin authorization...</span>
      </div>
    );
  }

  const copyTraders = users.filter((u) => u.role === 'COPIER');

  const filteredCopiers = copyTraders.filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const handleToggleSuspendUser = async (targetUser: User) => {
    setActionBusyId(targetUser.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'TOGGLE_SUSPEND_USER',
          targetUserId: targetUser.id,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update user status');
      }
      setFeedback({ type: 'success', text: data.message });
      await fetchCopyTraders();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update user status',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="subscribers" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-alpha-border bg-alpha-white px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <Link href="/admin" className="text-alpha-navy/70 hover:text-alpha-black font-semibold shrink-0">
              Admin
            </Link>
            <span className="text-alpha-navy/50 shrink-0">/</span>
            <span className="font-bold text-alpha-black truncate">Copy Traders</span>
          </div>

          <Badge variant="neutral" size="xs" icon={<Users className="w-3.5 h-3.5 shrink-0" />} className="shrink-0">
            {copyTraders.length} Registered Copy Traders
          </Badge>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6 pb-24 sm:pb-24 lg:pb-8">
          {/* Page Header */}
          <div className="border-b border-alpha-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
                Copy Traders Directory
              </h1>
              <p className="text-xs text-alpha-navy/70 mt-1">
                Click any Copy Trader to inspect their full portfolio, profit/loss, trade history, and connected Real Traders.
              </p>
            </div>

            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-alpha-navy/60" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search copy trader by name or email..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-alpha-border bg-alpha-white text-base sm:text-xs text-alpha-black placeholder:text-alpha-navy/50 focus:outline-none focus:border-alpha-navy"
              />
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
                feedback.type === 'success'
                  ? 'bg-alpha-navy/5 border-alpha-navy/30 text-alpha-navy'
                  : 'bg-alpha-orange/15 border-alpha-orange text-alpha-black'
              }`}
            >
              <div className="flex items-center gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
              <button
                onClick={() => setFeedback(null)}
                className="text-alpha-navy/60 hover:text-alpha-black cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <Card className="p-5">
            {loadingData ? (
              <div className="text-center py-12 text-xs text-alpha-navy/70">
                Loading Copy Traders...
              </div>
            ) : filteredCopiers.length === 0 ? (
              <div className="text-center py-12 text-xs text-alpha-navy/70">
                No Copy Traders found.
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[680px] text-left text-xs font-mono-nums">
                  <thead>
                    <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                      <th className="pb-2.5 pr-3 whitespace-nowrap">Copy Trader</th>
                      <th className="pb-2.5 px-2.5 whitespace-nowrap">Connected Traders</th>
                      <th className="pb-2.5 px-2.5 whitespace-nowrap">Wallet Balance</th>
                      <th className="pb-2.5 px-2.5 whitespace-nowrap">Status</th>
                      <th className="pb-2.5 pl-2.5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-alpha-border">
                    {filteredCopiers.map((copier) => {
                      const userSubs = subscriptions.filter(
                        (s) => s.copierUserId === copier.id && s.status === 'ACTIVE'
                      );
                      return (
                        <tr
                          key={copier.id}
                          onClick={() => router.push(`/admin/copy-traders/${copier.id}`)}
                          className="hover:bg-alpha-border/25 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 pr-3 font-sans whitespace-nowrap">
                            <span className="font-semibold text-alpha-black block">
                              {copier.name}
                            </span>
                            <span className="text-[11px] text-alpha-navy/70">{copier.email}</span>
                          </td>

                          <td className="py-3.5 px-2.5 font-sans">
                            {userSubs.length === 0 ? (
                              <span className="text-alpha-navy/60 whitespace-nowrap">No active trader</span>
                            ) : (
                              <div className="flex flex-wrap gap-1 min-w-[140px]">
                                {userSubs.map((sub) => (
                                  <span
                                    key={sub.id}
                                    className="px-2 py-0.5 rounded bg-alpha-navy/10 text-alpha-navy text-[11px] font-semibold"
                                  >
                                    {sub.traderName}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-2.5 font-bold text-alpha-navy whitespace-nowrap">
                            ${(copier.walletBalance || 0).toFixed(2)}
                          </td>

                          <td className="py-3.5 px-2.5 font-sans whitespace-nowrap">
                            {copier.isSuspended ? (
                              <Badge variant="loss" size="xs">
                                SUSPENDED
                              </Badge>
                            ) : (
                              <Badge variant="profit" size="xs">
                                ACTIVE
                              </Badge>
                            )}
                          </td>

                          <td
                            className="py-3.5 pl-2.5 text-right font-sans whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-2">
                              <Link
                                href={`/admin/copy-traders/${copier.id}`}
                                className="px-2.5 py-1 rounded-lg bg-alpha-navy text-alpha-white text-[11px] font-semibold flex items-center gap-1 hover:bg-alpha-navy/90 transition-colors"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Portfolio</span>
                              </Link>

                              <button
                                onClick={() => handleToggleSuspendUser(copier)}
                                disabled={actionBusyId === copier.id}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                                  copier.isSuspended
                                    ? 'bg-alpha-navy text-alpha-white border-alpha-navy'
                                    : 'bg-alpha-orange/20 border-alpha-orange text-alpha-black hover:bg-alpha-orange/30'
                                }`}
                              >
                                <Ban className="w-3 h-3" />
                                <span>{copier.isSuspended ? 'Unsuspend' : 'Suspend'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
