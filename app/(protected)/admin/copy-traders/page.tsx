'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronRight,
  Eye,
  Search,
  Users,
  X,
} from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { Spinner } from '@/components/ui';
import { Subscription, User } from '@/types';

type StatusFilter = 'ALL' | 'ACTIVE' | 'SUSPENDED';

export default function AdminCopyTradersPage() {
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchCopyTraders = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.subscriptions))
          setSubscriptions(data.subscriptions);
      }
    } catch {
      // ignore
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchCopyTraders();
    });
  }, [fetchCopyTraders]);

  const copyTraders = users.filter((u) => u.role === 'COPIER');

  const filteredCopiers = copyTraders.filter((u) => {
    if (statusFilter === 'ACTIVE' && u.isSuspended) return false;
    if (statusFilter === 'SUSPENDED' && !u.isSuspended) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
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
        text:
          err instanceof Error ? err.message : 'Failed to update user status',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
            >
              <Link href="/admin" className="hover:text-[#0B5B37]">
                Admin
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="font-bold text-[#111614]">Copy Traders</span>
            </nav>

            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
              Copy Traders Directory
            </h1>
            <p className="mt-1 text-xs text-[#5F6862] sm:text-sm">
              Click any Copy Trader to inspect their full portfolio, PnL, trade
              history, and connected Leaders.
            </p>
          </div>

          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#E5F4EC] px-3.5 py-1.5 font-mono-nums text-xs font-bold text-[#0B5B37]">
            <Users className="size-3.5" />
            <span>{copyTraders.length} registered</span>
          </span>
        </div>

        {/* Search + Filter Controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search copy trader by name or email..."
              className="h-11 w-full rounded-full border border-[#E5DFD1] bg-white pl-11 pr-9 text-sm text-[#111614] placeholder:text-[#8A928C] shadow-xs focus:border-[#0B5B37] focus:outline-none sm:text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B726D] hover:text-[#111614] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="inline-flex w-fit rounded-full bg-[#EDE7D7] p-1">
            {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B5B37] text-white shadow-xs'
                      : 'text-[#4B554F] hover:text-[#111614]'
                  }`}
                >
                  {tab === 'ALL'
                    ? 'All'
                    : tab === 'ACTIVE'
                      ? 'Active'
                      : 'Suspended'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'border-[#D8E9DF] bg-[#E8F4ED] text-[#0B5B37]'
                : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss"
              className="rounded-full p-1 hover:bg-black/5 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {/* Directory Table */}
        <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
          {loadingData ? (
            <div className="flex flex-col items-center justify-center gap-3 py-14 text-xs text-[#6B726D]">
              <Spinner size="md" />
              <span>Loading Copy Traders...</span>
            </div>
          ) : filteredCopiers.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#6B726D]">
              No Copy Traders found matching your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left font-mono-nums text-xs">
                <thead>
                  <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                    <th className="pb-3 pr-3">Copy Trader</th>
                    <th className="px-2.5 pb-3">Connected Leaders</th>
                    <th className="px-2.5 pb-3">Wallet balance</th>
                    <th className="px-2.5 pb-3">Status</th>
                    <th className="pb-3 pl-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1ECE1]">
                  {filteredCopiers.map((copier) => {
                    const userSubs = subscriptions.filter(
                      (s) =>
                        s.copierUserId === copier.id && s.status === 'ACTIVE'
                    );
                    return (
                      <tr
                        key={copier.id}
                        onClick={() =>
                          router.push(`/admin/copy-traders/${copier.id}`)
                        }
                        className="cursor-pointer transition-colors hover:bg-[#FAF7F0]"
                      >
                        <td className="whitespace-nowrap py-3.5 pr-3 font-sans">
                          <span className="block font-extrabold text-[#111614]">
                            {copier.name}
                          </span>
                          <span className="text-[11px] text-[#6B726D]">
                            {copier.email}
                          </span>
                        </td>

                        <td className="px-2.5 py-3.5 font-sans">
                          {userSubs.length === 0 ? (
                            <span className="whitespace-nowrap text-[#8A928C]">
                              No active leader
                            </span>
                          ) : (
                            <div className="flex min-w-[140px] flex-wrap gap-1.5">
                              {userSubs.map((sub) => (
                                <span
                                  key={sub.id}
                                  className="rounded-full bg-[#E5F4EC] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5B37]"
                                >
                                  {sub.traderName}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-2.5 py-3.5 font-extrabold text-[#0B5B37]">
                          ${(copier.walletBalance || 0).toFixed(2)}
                        </td>

                        <td className="whitespace-nowrap px-2.5 py-3.5 font-sans">
                          {copier.isSuspended ? (
                            <span className="rounded-full bg-[#FDF1F1] px-2.5 py-0.5 text-[10.5px] font-bold text-[#C93B2B]">
                              Suspended
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#E5F4EC] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0B5B37]">
                              Active
                            </span>
                          )}
                        </td>

                        <td
                          className="whitespace-nowrap py-3.5 pl-2.5 text-right font-sans"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-2">
                            <Link
                              href={`/admin/copy-traders/${copier.id}`}
                              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#0B5B37] px-3.5 text-[11px] font-bold text-white transition-colors hover:bg-[#09472B]"
                            >
                              <Eye className="size-3" />
                              <span>Portfolio</span>
                            </Link>

                            <button
                              type="button"
                              onClick={() => void handleToggleSuspendUser(copier)}
                              disabled={actionBusyId === copier.id}
                              className={`inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[11px] font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                                copier.isSuspended
                                  ? 'border-[#0B5B37] bg-[#E5F4EC] text-[#0B5B37] hover:bg-[#D4ECDF]'
                                  : 'border-[#F5C6C2] bg-white text-[#C93B2B] hover:bg-[#FDF1F1]'
                              }`}
                            >
                              <Ban className="size-3" />
                              <span>
                                {copier.isSuspended ? 'Unsuspend' : 'Suspend'}
                              </span>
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
        </section>
      </div>
    </AdminShell>
  );
}
