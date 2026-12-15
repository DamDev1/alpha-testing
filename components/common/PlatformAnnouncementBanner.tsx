'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Megaphone, X } from 'lucide-react';
import { AnnouncementTone } from '@/types';
import { useAuth } from '@/context/AuthContext';

interface AnnouncementState {
  enabled: boolean;
  title: string;
  message: string;
  tone: AnnouncementTone;
  versionKey: string;
}

const DISMISS_STORAGE_KEY = 'phollo_dismissed_announcement';

export default function PlatformAnnouncementBanner() {
  const { user } = useAuth();
  const [announcement, setAnnouncement] = useState<AnnouncementState | null>(
    null
  );
  const [dismissedKey, setDismissedKey] = useState<string>('');

  useEffect(() => {
    let active = true;
    try {
      const saved = sessionStorage.getItem(DISMISS_STORAGE_KEY) || '';
      queueMicrotask(() => {
        if (active) setDismissedKey(saved);
      });
    } catch {
      // ignore storage errors
    }

    const load = async () => {
      try {
        const res = await fetch('/api/platform-settings', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const s = data?.settings;
        if (!active || !s) return;
        const enabled = Boolean(s.announcementEnabled);
        const message = String(s.announcementMessage || '').trim();
        const title = String(s.announcementTitle || '').trim();
        const tone: AnnouncementTone =
          s.announcementTone === 'info' ||
          s.announcementTone === 'success' ||
          s.announcementTone === 'warning'
            ? s.announcementTone
            : 'warning';
        const versionKey = `${s.announcementUpdatedAt || ''}|${title}|${message}`;
        setAnnouncement({ enabled, title, message, tone, versionKey });
      } catch {
        // ignore network hiccup
      }
    };

    void load();
    const id = setInterval(() => {
      void load();
    }, 60_000);

    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const visible = Boolean(
    announcement &&
      announcement.enabled &&
      announcement.message &&
      dismissedKey !== announcement.versionKey
  );

  const handleDismiss = () => {
    if (!announcement) return;
    setDismissedKey(announcement.versionKey);
    try {
      sessionStorage.setItem(DISMISS_STORAGE_KEY, announcement.versionKey);
    } catch {
      // ignore
    }
  };

  const quickActionHref =
    user?.role === 'TRADER'
      ? '/my-strategy'
      : user?.role === 'COPIER'
        ? '/my-mt5-accounts'
        : null;
  const quickActionLabel =
    user?.role === 'TRADER'
      ? 'My Strategy'
      : user?.role === 'COPIER'
        ? 'My Agents'
        : null;

  return (
    <AnimatePresence initial={false}>
      {visible && announcement && (
        <motion.div
          key={announcement.versionKey}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22 }}
          className="overflow-hidden"
        >
          <div
            role="status"
            className={`border-b px-4 py-2.5 text-xs sm:px-6 lg:px-8 ${
              announcement.tone === 'success'
                ? 'border-[#08462A] bg-[#0B5B37] text-white'
                : announcement.tone === 'info'
                  ? 'border-[#CFE5D8] bg-[#E8F4ED] text-[#0B5B37]'
                  : 'border-[#F3D56A] bg-[#FEF3C7] text-[#5E521C]'
            }`}
          >
            <div className="mx-auto flex max-w-6xl items-start justify-between gap-3 sm:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
                <span
                  className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full sm:mt-0 ${
                    announcement.tone === 'success'
                      ? 'bg-[#F7C948] text-[#111614]'
                      : announcement.tone === 'info'
                        ? 'bg-[#0B5B37] text-white'
                        : 'bg-[#F7C948] text-[#111614]'
                  }`}
                >
                  {announcement.tone === 'success' ? (
                    <CheckCircle2 className="size-3.5" />
                  ) : announcement.tone === 'warning' ? (
                    <AlertTriangle className="size-3.5" />
                  ) : (
                    <Megaphone className="size-3.5" />
                  )}
                </span>

                <p className="min-w-0 flex-1 leading-relaxed">
                  {announcement.title && (
                    <strong
                      className={`mr-1.5 font-extrabold ${
                        announcement.tone === 'success'
                          ? 'text-white'
                          : 'text-[#111614]'
                      }`}
                    >
                      {announcement.title}:
                    </strong>
                  )}
                  <span>{announcement.message}</span>
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {quickActionHref && quickActionLabel && (
                  <Link
                    href={quickActionHref}
                    className={`hidden rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors sm:inline-flex ${
                      announcement.tone === 'success'
                        ? 'bg-[#F7C948] text-[#111614] hover:bg-[#EFC03B]'
                        : 'bg-[#0B5B37] text-white hover:bg-[#09472B]'
                    }`}
                  >
                    {quickActionLabel} →
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Dismiss announcement"
                  className={`rounded-full p-1 transition-colors cursor-pointer ${
                    announcement.tone === 'success'
                      ? 'text-white/80 hover:bg-white/15 hover:text-white'
                      : 'text-current/70 hover:bg-black/5 hover:text-current'
                  }`}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
