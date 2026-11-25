'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, CheckCircle2, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import AuthHeader from './AuthHeader';
import AuthMarketingPanel from './AuthMarketingPanel';
import OtpCodeInput from './OtpCodeInput';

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
      ? 'Real Trader Account'
      : user?.role === 'COPIER'
      ? 'Copy Trader Account'
      : 'AlphaSync Account';

  return (
    <div className="flex min-h-screen w-full overflow-x-clip flex-col bg-alpha-border/35 text-alpha-navy antialiased lg:flex-row lg:bg-alpha-white">
      <AuthMarketingPanel />

      <main className="flex min-h-screen w-full min-w-0 overflow-x-clip flex-1 flex-col justify-between bg-alpha-border/35 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[calc(4.5rem+env(safe-area-inset-top))] sm:px-6 lg:w-[54%] lg:bg-alpha-border/25 lg:px-14 lg:py-10 xl:w-[56%] xl:px-20">
        <AuthHeader />

        <div className="mx-auto my-auto w-full max-w-[420px] py-2 lg:max-w-[440px]">
          <div className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-sm sm:p-6 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <div className="mb-5">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-alpha-border bg-alpha-white px-3 py-1 text-[11px] font-semibold text-alpha-navy shadow-xs">
                <ShieldCheck aria-hidden="true" className="size-3.5 text-alpha-orange" />
                <span>{roleBadgeLabel}</span>
              </div>

              <h2 className="text-2xl font-semibold tracking-tight text-alpha-black">
                Verify your email address
              </h2>
              <p className="mt-1.5 text-sm text-alpha-navy/75">
                {user?.email || emailFromQuery ? (
                  <>
                    We sent a 6-digit verification code to{' '}
                    <span className="font-semibold text-alpha-black">{targetEmail}</span>.
                  </>
                ) : (
                  'Enter your email and the 6-digit verification code from your inbox.'
                )}
              </p>
            </div>

            {errorMessage && (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {errorMessage}
              </p>
            )}

            {statusMessage && (
              <p
                role="status"
                aria-live="polite"
                className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800"
              >
                <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
                <span>{statusMessage}</span>
              </p>
            )}

            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
              {!user?.email && !emailFromQuery && (
                <div>
                  <label
                    htmlFor="verify-email-address"
                    className="mb-1.5 block text-sm font-semibold text-alpha-black"
                  >
                    Registered Email
                  </label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-alpha-navy/50"
                    />
                    <input
                      id="verify-email-address"
                      type="email"
                      required
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="you@example.com"
                      disabled={isSubmitting}
                      className="h-11 w-full rounded-lg border border-alpha-border bg-alpha-white pl-9 pr-3 text-sm text-alpha-black shadow-sm outline-none focus:border-alpha-navy focus:ring-1 focus:ring-alpha-navy"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-alpha-black">
                    6-Digit Verification Code
                  </span>
                  <span className="text-[11px] text-alpha-navy/60">Expires in 15 min</span>
                </div>
                <OtpCodeInput
                  value={otp}
                  onChange={setOtp}
                  disabled={isSubmitting}
                  idPrefix="verify-otp"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || otp.replace(/\D/g, '').length !== 6}
                className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-alpha-orange px-6 py-3 text-base font-semibold text-alpha-navy shadow-sm transition-colors hover:bg-alpha-orange/90 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-navy disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Verifying...' : 'Verify Email & Continue'}
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </form>

            <div className="mt-5 flex flex-col items-center gap-3 border-t border-alpha-border pt-4 text-xs text-alpha-navy/75">
              <button
                type="button"
                disabled={cooldownSec > 0 || isResending}
                onClick={handleResend}
                className="inline-flex items-center gap-1.5 font-semibold text-alpha-navy hover:underline disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-3.5 ${isResending ? 'animate-spin' : ''}`}
                />
                {cooldownSec > 0
                  ? `Resend code in ${cooldownSec}s`
                  : isResending
                  ? 'Sending new code...'
                  : "Didn't receive the email? Resend code"}
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="text-alpha-navy/65 underline-offset-4 hover:text-alpha-black hover:underline cursor-pointer"
                >
                  Use a different account (Sign out)
                </button>
              ) : (
                <Link
                  href="/login"
                  className="text-alpha-navy/65 underline-offset-4 hover:text-alpha-black hover:underline"
                >
                  Back to Sign In
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="hidden lg:block" />
      </main>
    </div>
  );
}
