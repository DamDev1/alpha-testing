'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import AuthHeader from './AuthHeader';
import AuthMarketingPanel from './AuthMarketingPanel';
import OtpCodeInput from './OtpCodeInput';

const easeCurve = [0.22, 1, 0.36, 1] as const;

export default function VerifyEmailView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading, verifyEmail, resendVerificationOtp, logout } = useAuth();

  const emailFromQuery = searchParams.get('email')?.trim().toLowerCase() || '';
  const [manualEmail, setManualEmail] = useState(emailFromQuery);
  const [otp, setOtp] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  const targetEmail = (user?.email || manualEmail || emailFromQuery).trim().toLowerCase();
  const cleanOtpDigits = otp.replace(/\D/g, '');
  const canSubmit = !isSubmitting && cleanOtpDigits.length === 6;

  useEffect(() => {
    if (!isLoading && user && (user.role === 'ADMIN' || user.emailVerified)) {
      router.replace(user.role === 'ADMIN' ? '/admin' : '/dashboard');
    }
  }, [isLoading, user, router]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setErrorMessage('Please enter all 6 digits of your verification code.');
      return;
    }
    if (!targetEmail) {
      setErrorMessage('Please enter your registered email address.');
      return;
    }

    setIsSubmitting(true);
    const res = await verifyEmail(cleanOtp, targetEmail);
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMessage(res.error || 'Verification failed. Please check your code.');
      return;
    }

    router.replace(res.role === 'ADMIN' ? '/admin' : '/dashboard');
  }

  async function handleResend() {
    if (cooldownSec > 0 || isResending) return;
    setErrorMessage('');
    setStatusMessage('');
    if (!targetEmail) {
      setErrorMessage('Please enter your email address before requesting a code.');
      return;
    }

    setIsResending(true);
    const res = await resendVerificationOtp(targetEmail);
    setIsResending(false);

    if (!res.success) {
      setErrorMessage(res.error || 'Could not resend verification code.');
      return;
    }

    if (res.alreadyVerified) {
      router.replace('/dashboard');
      return;
    }

    setCooldownSec(30);
    setStatusMessage(res.message || 'A fresh 6-digit code has been sent.');
  }

  async function handleSwitchAccount() {
    await logout();
    router.replace('/login');
  }

  const roleBadgeLabel =
    user?.role === 'TRADER'
      ? 'Leader Account'
      : user?.role === 'COPIER'
        ? 'Copy Trader Account'
        : 'Email Verification';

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
              {/* Role / Verification Pill */}
              <div className="mb-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948]/45 px-3 py-1 text-[11px] font-bold text-[#111614]">
                  <ShieldCheck aria-hidden="true" className="size-3.5 text-[#0B5B37]" />
                  <span>{roleBadgeLabel}</span>
                </span>

                <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#111614]">
                  Verify your email address
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#525B56] sm:text-sm">
                  {user?.email || emailFromQuery ? (
                    <>
                      We sent a 6-digit verification code to{' '}
                      <span className="font-bold text-[#111614]">{targetEmail}</span>.
                    </>
                  ) : (
                    'Enter your email and the 6-digit verification code from your inbox.'
                  )}
                </p>
              </div>

              <AnimatePresence initial={false}>
                {errorMessage && (
                  <motion.div
                    key="verify-error"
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

              <AnimatePresence initial={false}>
                {statusMessage && (
                  <motion.div
                    key="verify-status"
                    role="status"
                    aria-live="polite"
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mb-4 overflow-hidden"
                  >
                    <div className="flex items-start gap-2 rounded-2xl border border-[#CFE3D6] bg-[#E3F1E8] px-3.5 py-2.5 text-xs font-semibold text-[#0B5B37]">
                      <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      <span>{statusMessage}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
                {!user?.email && !emailFromQuery && (
                  <div>
                    <label
                      htmlFor="verify-email-address"
                      className="mb-1.5 block text-xs font-bold text-[#111614]"
                    >
                      Registered email
                    </label>
                    <div className="relative">
                      <Mail
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#7A827D]"
                      />
                      <input
                        id="verify-email-address"
                        type="email"
                        required
                        autoComplete="email"
                        value={manualEmail}
                        onChange={(e) => setManualEmail(e.target.value)}
                        placeholder="you@example.com"
                        disabled={isSubmitting}
                        className="h-11 w-full rounded-xl border border-[#DFD9CB] bg-[#FAF7F0]/70 pl-10 pr-3.5 text-base text-[#111614] outline-none transition-all placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/15 disabled:opacity-50 sm:text-sm"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-[#111614]">
                      6-Digit Verification Code
                    </span>
                    <span className="text-[11px] font-medium text-[#7A827D]">
                      Expires in 15 min
                    </span>
                  </div>
                  <OtpCodeInput
                    value={otp}
                    onChange={setOtp}
                    disabled={isSubmitting}
                    idPrefix="verify-otp"
                  />
                </div>

                <motion.button
                  type="submit"
                  disabled={!canSubmit}
                  whileHover={canSubmit ? { y: -1 } : undefined}
                  whileTap={canSubmit ? { scale: 0.985 } : undefined}
                  className="group mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#09472B] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                >
                  <span>{isSubmitting ? 'Verifying...' : 'Verify Email & Continue'}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </motion.button>
              </form>

              <div className="mt-5 flex flex-col items-center gap-3 border-t border-[#EFECE4] pt-5 text-xs">
                <button
                  type="button"
                  disabled={cooldownSec > 0 || isResending}
                  onClick={handleResend}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E1D3] bg-[#FAF7F0] px-4 py-2 text-xs font-bold text-[#0B5B37] transition-colors hover:border-[#0B5B37]/40 hover:bg-[#E8F4ED] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={`size-3.5 ${isResending ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {cooldownSec > 0
                      ? `Resend code in ${cooldownSec}s`
                      : isResending
                        ? 'Sending new code...'
                        : "Didn't receive the email? Resend code"}
                  </span>
                </button>

                {user ? (
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525B56] transition-colors hover:text-[#0B5B37] cursor-pointer"
                  >
                    <LogOut aria-hidden="true" className="size-3.5" />
                    <span>Use a different account (Sign out)</span>
                  </button>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525B56] transition-colors hover:text-[#0B5B37]"
                  >
                    <ArrowLeft aria-hidden="true" className="size-3.5" />
                    <span>Back to Log in</span>
                  </Link>
                )}
              </div>
            </motion.div>
          </div>

          <div className="hidden lg:block" />
        </main>
      </div>
    </MotionConfig>
  );
}
