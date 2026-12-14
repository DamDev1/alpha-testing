'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import AuthForm from './AuthForm';
import AuthHeader from './AuthHeader';
import AuthMarketingPanel from './AuthMarketingPanel';
import RoleSelector, { SelectedAuthRole } from './RoleSelector';

const easeCurve = [0.22, 1, 0.36, 1] as const;

export default function AuthView({ defaultMode = 'signin' }: { defaultMode?: 'register' | 'signin' }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, signup, user, isLoading } = useAuth();

  const [mode, setMode] = useState<'register' | 'signin'>(defaultMode);
  const roleParam = searchParams.get('role')?.toUpperCase();
  const paramRole: SelectedAuthRole = roleParam === 'TRADER' ? 'trader' : 'copier';
  const [roleOverride, setRoleOverride] = useState<SelectedAuthRole | null>(null);
  const role = roleOverride ?? paramRole;
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const registering = mode === 'register';

  useEffect(() => {
    if (!isLoading && user) {
      if (user.role !== 'ADMIN' && user.emailVerified === false) {
        router.replace('/verify-email');
      } else {
        router.replace(user.role === 'ADMIN' ? '/admin' : '/dashboard');
      }
    }
  }, [user, isLoading, router]);

  function handleModeChange(nextMode: 'register' | 'signin') {
    setMode(nextMode);
    setStatusMessage('');
    setErrorMessage('');
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim();
    const password = String(formData.get('password') || '');

    if (!email || !password) {
      setErrorMessage('Please enter your email and password.');
      return;
    }

    setIsSubmitting(true);

    if (registering) {
      const apiRole = role === 'trader' ? 'TRADER' : 'COPIER';
      const result = await signup({
        name: name || email.split('@')[0],
        email,
        role: apiRole,
        password,
      });

      setIsSubmitting(false);

      if (!result.success) {
        setErrorMessage(result.error || 'Failed to create account.');
        return;
      }

      if (result.requiresVerification) {
        router.push('/verify-email');
        return;
      }

      router.push('/dashboard');
    } else {
      const result = await login(email, password);
      setIsSubmitting(false);

      if (!result.success) {
        setErrorMessage(result.error || 'Invalid email or password.');
        return;
      }

      if (result.requiresVerification) {
        router.push('/verify-email');
        return;
      }

      router.push(result.role === 'ADMIN' ? '/admin' : '/dashboard');
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen w-full flex-col overflow-x-clip bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614] lg:flex-row">
        <AuthMarketingPanel />

        <main className="flex min-h-screen w-full min-w-0 flex-1 flex-col justify-between bg-[#FAF7F0] px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[calc(4.5rem+env(safe-area-inset-top))] sm:px-6 lg:w-[54%] lg:px-14 lg:py-8 xl:w-[55%] xl:px-20">
          <AuthHeader />

          <div className="mx-auto my-auto w-full max-w-[430px] py-4">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: easeCurve }}
              className="rounded-3xl border border-[#E6E2D8] bg-white p-6 shadow-[0_18px_50px_-24px_rgba(17,22,20,0.14)] sm:p-8"
            >
              {/* Heading */}
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDE68A] px-3 py-0.5 text-[10.5px] font-bold text-[#111614] lg:hidden">
                  Copy trading on MT5
                </span>
                <h2 className="mt-2 text-2xl font-black tracking-tight text-[#111614] lg:mt-0">
                  {registering ? 'Create your account' : 'Welcome back'}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#525B56] sm:text-sm">
                  {registering
                    ? 'Start copying verified leaders or publish your MT5 strategy.'
                    : 'Log in to manage your Sync Agents, trades, and wallet.'}
                </p>
              </div>

              {/* Sliding Pill Mode Switcher */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mb-6 grid grid-cols-2 rounded-full border border-[#E6E2D8] bg-[#FAF7F0] p-1"
              >
                {([
                  { key: 'signin', label: 'Log in' },
                  { key: 'register', label: 'Create Account' },
                ] as const).map((tab) => {
                  const active = mode === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleModeChange(tab.key)}
                      className={`relative h-9 rounded-full text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] cursor-pointer ${
                        active ? 'text-white' : 'text-[#525B56] hover:text-[#111614]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="auth-mode-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#0B5B37] shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence initial={false} mode="wait">
                {registering && (
                  <motion.div
                    key="role-selector"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, ease: easeCurve }}
                    className="overflow-hidden"
                  >
                    <RoleSelector
                      selectedRole={role}
                      onSelect={(nextRole) => {
                        setRoleOverride(nextRole);
                        setStatusMessage('');
                        setErrorMessage('');
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence initial={false}>
                {errorMessage && (
                  <motion.div
                    key="auth-error"
                    role="alert"
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mb-4 overflow-hidden"
                  >
                    <div className="flex items-start gap-2 rounded-2xl border border-[#F3C5C5] bg-[#FDF1F1] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
                      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AuthForm
                key={mode}
                mode={mode}
                role={role}
                passwordVisible={passwordVisible}
                isSubmitting={isSubmitting}
                onPasswordVisibilityChange={() =>
                  setPasswordVisible((visible) => !visible)
                }
                onForgotPassword={() => router.push('/forgot-password')}
                onSubmit={handleSubmit}
              />

              {statusMessage && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-4 rounded-2xl border border-[#CFE3D6] bg-[#E3F1E8] px-3.5 py-2.5 text-xs font-semibold text-[#0B5B37]"
                >
                  {statusMessage}
                </p>
              )}

              <div className="mt-5 text-center">
                <p className="text-xs text-[#525B56] sm:text-sm">
                  {registering
                    ? 'Already have an account?'
                    : "Don't have an account?"}
                  <button
                    type="button"
                    onClick={() =>
                      handleModeChange(registering ? 'signin' : 'register')
                    }
                    className="ml-1.5 font-bold text-[#0B5B37] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] cursor-pointer"
                  >
                    {registering ? 'Log in' : 'Create account'}
                  </button>
                </p>
              </div>
            </motion.div>

            <p className="mx-auto mt-5 max-w-xs text-center text-[11px] leading-relaxed text-[#78807B] lg:max-w-sm">
              By continuing, you agree to Phollo&apos;s{' '}
              <Link
                href="/terms"
                className="font-medium underline hover:text-[#111614]"
              >
                Terms &amp; Conditions
              </Link>
              ,{' '}
              <Link
                href="/privacy"
                className="font-medium underline hover:text-[#111614]"
              >
                Privacy Policy
              </Link>
              , and{' '}
              <Link
                href="/risk-warning"
                className="font-medium underline hover:text-[#111614]"
              >
                Risk Warning
              </Link>
              .
            </p>
          </div>

          <div className="hidden lg:block" />
        </main>
      </div>
    </MotionConfig>
  );
}
