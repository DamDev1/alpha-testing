'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import {
  Settings,
  User,
  Bell,
  Shield,
  Key,
  Save,
  CheckCircle2,
  Lock,
  Mail,
  Sliders,
} from 'lucide-react';

export default function SettingsPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [tradeExecutionToasts, setTradeExecutionToasts] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar
          currentTab="overview"
          setCurrentTab={() => {}}
        />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">Settings</span>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-4xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <div className="surface-card rounded-2xl p-6 border border-theme-subtle flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-black">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                Account & Preferences
              </h1>
              <p className="text-xs text-theme-muted mt-0.5">
                Manage your user profile, copier notifications, and security settings.
              </p>
            </div>
          </div>

          {saved && (
            <div className="p-4 rounded-xl border border-profit/30 bg-profit/10 text-profit text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>Settings updated successfully!</span>
            </div>
          )}

          {/* ── FORM ── */}
          <form onSubmit={handleSave} className="surface-card rounded-2xl p-6 border border-theme-subtle space-y-6">
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <User className="w-4 h-4 text-profit" />
                <span>Profile Information</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Full Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-theme-muted">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    disabled
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)]/50 text-xs text-theme-muted cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* Notification Toggles */}
            <div className="pt-4 border-t border-theme-subtle space-y-4">
              <h2 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Bell className="w-4 h-4 text-cyan" />
                <span>Notification Preferences</span>
              </h2>

              <div className="space-y-3">
                <label className="flex items-center justify-between p-3 surface-elevated rounded-xl border border-theme-subtle cursor-pointer">
                  <div>
                    <span className="text-xs font-bold text-theme-primary block">Real-time Trade Toasts</span>
                    <span className="text-[11px] text-theme-muted">Display floating toast when a trade is mirrored</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={tradeExecutionToasts}
                    onChange={(e) => setTradeExecutionToasts(e.target.checked)}
                    className="accent-[var(--profit)] w-4 h-4 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3 surface-elevated rounded-xl border border-theme-subtle cursor-pointer">
                  <div>
                    <span className="text-xs font-bold text-theme-primary block">Email Subscription Alerts</span>
                    <span className="text-[11px] text-theme-muted">Receive email notification when your subscription renews</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={(e) => setEmailNotifications(e.target.checked)}
                    className="accent-[var(--profit)] w-4 h-4 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-theme-subtle flex items-center justify-end">
              <button
                type="submit"
                className="btn-cta px-6 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
