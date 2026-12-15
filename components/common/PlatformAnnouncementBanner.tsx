'use client';

import React, {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { AnnouncementTone } from '@/types';
import { useAuth } from '@/context/AuthContext';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface AnnouncementState {
  enabled: boolean;
  title: string;
  message: string;
  tone: AnnouncementTone;
  updatedAt?: string;
}

export default function PlatformAnnouncementBanner() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );
  const pathname = usePathname();
  const { user } = useAuth();

  const [announcement, setAnnouncement] = useState<AnnouncementState | null>(
    null
  );
  const [checking, setChecking] = useState(false);

  const fetchAnnouncement = useCallback(async (manual = false) => {
    if (manual) setChecking(true);
    try {
      const res = await fetch('/api/platform-settings', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const s = data?.settings;
      if (!s) return;

      const enabled = Boolean(s.announcementEnabled);
      const message = String(s.announcementMessage || '').trim();
      const title = String(s.announcementTitle || '').trim();
      const tone: AnnouncementTone =
        s.announcementTone === 'info' ||
        s.announcementTone === 'success' ||
        s.announcementTone === 'warning'
          ? s.announcementTone
          : 'warning';

      setAnnouncement({
        enabled,
        title,
        message,
        tone,
        updatedAt: s.announcementUpdatedAt,
      });
    } catch {
      // ignore transient network errors
    } finally {
      if (manual) setChecking(false);
    }
  }, []);

  const isAnnouncementActive = Boolean(
    announcement &&
      announcement.enabled &&
      (announcement.message || announcement.title)
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchAnnouncement(false);
    });
    const intervalMs = isAnnouncementActive ? 15_000 : 30_000;
    const id = setInterval(() => {
      if (active) void fetchAnnouncement(false);
    }, intervalMs);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [fetchAnnouncement, isAnnouncementActive]);

  const isAdminRoute = Boolean(pathname && pathname.startsWith('/admin'));
  const isAdminUser = user?.role === 'ADMIN';

  // Never lock out admins or /admin routes so admins can always turn it off.
  const shouldBlockScreen = isAnnouncementActive && !isAdminRoute && !isAdminUser;

  // Lock background scrolling whenever the full-screen update overlay is active.
  useEffect(() => {
    if (!shouldBlockScreen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [shouldBlockScreen]);

  if (!mounted) return null;

  // Give logged-in admins a discreet floating indicator when browsing non-admin pages while site lockout is ON.
  if (isAnnouncementActive && isAdminUser && !isAdminRoute) {
    return createPortal(
      <div className="fixed bottom-4 right-4 z-[90]">
        <Link
          href="/admin/rules"
          className="inline-flex items-center gap-2 rounded-full border border-[#F3D56A] bg-[#111614] px-4 py-2 text-xs font-extrabold text-white shadow-lg transition-transform hover:scale-[1.02]"
        >
          <span className="size-2 animate-pulse rounded-full bg-[#F7C948]" />
          <span>Update lockout ON for users · Manage</span>
        </Link>
      </div>,
      document.body
    );
  }

  const tone: AnnouncementTone = announcement?.tone || 'warning';

  const statusBadgeText =
    tone === 'success'
      ? 'Finalizing update'
      : tone === 'info'
        ? 'Platform notice'
        : 'Update in progress';

  return createPortal(
    <AnimatePresence>
      {shouldBlockScreen && announcement && (
        <motion.div
          key="phollo-site-lockout"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="phollo-update-lockout-title"
          aria-describedby="phollo-update-lockout-message"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[120] flex min-h-[100dvh] w-full items-center justify-center overflow-y-auto bg-[#FAF7F0] p-4 sm:p-6"
        >
          {/* Ambient Background Shapes */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed -left-24 -top-24 size-96 rounded-full bg-[#0B5B37]/8 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed -bottom-24 -right-24 size-96 rounded-full bg-[#F7C948]/20 blur-3xl"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-[32px] border border-[#E7E1D3] bg-white shadow-2xl"
          >
            {/* Top Forest-Green Hero Banner */}
            <div className="relative overflow-hidden bg-[#0B5B37] px-6 pb-8 pt-7 text-white sm:px-9 sm:pb-9 sm:pt-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-white/8"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -left-12 size-44 rounded-full bg-[#F7C948]/15"
              />

              {/* Brand Wordmark + Pulsing Status Pill */}
              <div className="relative flex flex-wrap items-center justify-between gap-3">
                <span className="font-display text-2xl font-extrabold tracking-tight text-white select-none">
                  Phollo<span className="text-[#F5B700]">.</span>
                </span>

                <span
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-extrabold ${
                    tone === 'success'
                      ? 'bg-[#E5F4EC] text-[#0B5B37]'
                      : tone === 'info'
                        ? 'bg-white/15 text-white'
                        : 'bg-[#F7C948] text-[#111614]'
                  }`}
                >
                  <span
                    className={`size-2 animate-pulse rounded-full ${
                      tone === 'success'
                        ? 'bg-[#0B5B37]'
                        : tone === 'info'
                          ? 'bg-[#F7C948]'
                          : 'bg-[#111614]'
                    }`}
                  />
                  <span>{statusBadgeText}</span>
                </span>
              </div>

              {/* Icon Badge + Large Headline */}
              <div className="relative mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-[#F7C948] ring-1 ring-white/15">
                  {tone === 'success' ? (
                    <CheckCircle2 className="size-7" />
                  ) : tone === 'info' ? (
                    <Megaphone className="size-7" />
                  ) : (
                    <Wrench className="size-7" />
                  )}
                </div>

                <div className="min-w-0">
                  <h1
                    id="phollo-update-lockout-title"
                    className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
                  >
                    {announcement.title || 'Phollo is Updating Right Now'}
                  </h1>
                  <p className="mt-1 text-xs font-medium text-white/75 sm:text-sm">
                    Site access is temporarily paused while we deploy updates.
                  </p>
                </div>
              </div>
            </div>

            {/* White Body with Full Message & Reassurance */}
            <div className="space-y-5 px-6 py-7 sm:px-9 sm:py-8">
              <p
                id="phollo-update-lockout-message"
                className="whitespace-pre-line text-sm font-medium leading-relaxed text-[#1F2723] sm:text-base"
              >
                {announcement.message ||
                  'We are pushing a quick platform update. Please check back in a few minutes.'}
              </p>

              {/* Calm Trader Reassurance Card */}
              <div className="rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E5F4EC] text-[#0B5B37]">
                    <ShieldCheck className="size-4.5" />
                  </div>
                  <div className="space-y-1 text-xs leading-relaxed text-[#525B56]">
                    <p className="font-extrabold text-[#111614]">
                      Your trading money stays with your broker
                    </p>
                    <p>
                      Any already-open trades stay on your own MT5 account. As
                      soon as this update finishes, this page will unlock
                      automatically — open <strong>My Agents</strong> (or{' '}
                      <strong>My Strategy</strong>) if you need to restart your
                      MT5 connection.
                    </p>
                  </div>
                </div>
              </div>

              {tone === 'warning' && (
                <div className="flex items-center gap-2 rounded-2xl border border-[#F3D56A] bg-[#FEF9E7] px-3.5 py-2.5 text-xs font-semibold text-[#7A5610]">
                  <AlertTriangle className="size-4 shrink-0 text-[#B7791F]" />
                  <span>
                    Please wait for the update to complete before placing or
                    changing agent settings.
                  </span>
                </div>
              )}

              {/* Footer Status + Manual Check Button */}
              <div className="flex flex-col items-stretch justify-between gap-3 border-t border-[#F1ECE1] pt-4 sm:flex-row sm:items-center">
                <span className="text-center text-[11.5px] font-medium text-[#6B726D] sm:text-left">
                  Automatically checking every 15 seconds...
                </span>

                <motion.button
                  type="button"
                  whileTap={!checking ? { scale: 0.98 } : undefined}
                  disabled={checking}
                  onClick={() => void fetchAnnouncement(true)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`size-3.5 ${checking ? 'animate-spin' : ''}`}
                  />
                  <span>{checking ? 'Checking...' : 'Check status now'}</span>
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
