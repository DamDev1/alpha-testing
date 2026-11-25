'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
} from 'lucide-react';
import AuthHeader from './AuthHeader';
import AuthMarketingPanel from './AuthMarketingPanel';
import OtpCodeInput from './OtpCodeInput';

type ResetStep = 'request' | 'reset' | 'done';

export default function ForgotPasswordView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email')?.trim() || '';

  const [step, setStep] = useState<ResetStep>('request');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  useEffect(() => {
    if (step !== 'done') return;
    const timer = setTimeout(() => {
      router.replace('/login');
    }, 2500);
    return () => clearTimeout(timer);
  }, [step, router]);

  async function requestResetCode(targetEmail: string) {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({ email: targetEmail.trim().toLowerCase() }),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  }

  async function handleRequestSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { ok, data } = await requestResetCode(cleanEmail);
      if (!ok) {
        setErrorMessage(data.error || 'Could not send reset code.');
        return;
      }
      setEmail(cleanEmail);
      setStatusMessage(
        data.message || 'If an account exists for that email, a 6-digit reset code has been sent.'
      );
      setCooldownSec(60);
      setStep('reset');
    } catch {
      setErrorMessage('Network error while sending password reset request.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendCode() {
    if (cooldownSec > 0 || isResending) return;
    setErrorMessage('');
    setStatusMessage('');
    setIsResending(true);
    try {
      const { ok, data } = await requestResetCode(email);
      if (!ok) {
        setErrorMessage(data.error || 'Failed to resend reset code.');
        return;
      }
      setCooldownSec(60);
      setStatusMessage('A fresh 6-digit password reset code has been dispatched.');
    } catch {
      setErrorMessage('Network error while resending code.');
    } finally {
      setIsResending(false);
    }
  }

  async function handleResetSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setErrorMessage('Please enter the 6-digit security code.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMessage('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true',
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: cleanOtp,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || 'Failed to reset password.');
        return;
      }

      setStatusMessage(data.message || 'Password updated successfully.');
      setStep('done');
    } catch {
      setErrorMessage('Network error while resetting password.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full overflow-x-clip flex-col bg-alpha-border/35 text-alpha-navy antialiased lg:flex-row lg:bg-alpha-white">
      <AuthMarketingPanel />

      <main className="flex min-h-screen w-full min-w-0 overflow-x-clip flex-1 flex-col justify-between bg-alpha-border/35 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[calc(4.5rem+env(safe-area-inset-top))] sm:px-6 lg:w-[54%] lg:bg-alpha-border/25 lg:px-14 lg:py-10 xl:w-[56%] xl:px-20">
        <AuthHeader />

        <div className="mx-auto my-auto w-full max-w-[420px] py-2 lg:max-w-[440px]">
          <div className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-sm sm:p-6 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <div className="mb-5">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-alpha-border bg-alpha-white px-3 py-1 text-[11px] font-semibold text-alpha-navy shadow-xs">
                <KeyRound aria-hidden="true" className="size-3.5 text-alpha-orange" />
                <span>Account Recovery</span>
              </div>

              <h2 className="text-2xl font-semibold tracking-tight text-alpha-black">
                {step === 'request'
                  ? 'Forgot your password?'
                  : step === 'reset'
                  ? 'Enter reset code'
                  : 'Password updated'}
              </h2>
              <p className="mt-1.5 text-sm text-alpha-navy/75">
                {step === 'request' ? (
                  'Enter the email linked to your Copy Trader or Real Trader account and we will send a 6-digit recovery code.'
                ) : step === 'reset' ? (
                  <>
                    Enter the 6-digit code sent to{' '}
                    <span className="font-semibold text-alpha-black">{email}</span> along with your
                    new password.
                  </>
                ) : (
                  'Your password has been changed. Redirecting you to Sign In...'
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

            {step === 'request' && (
              <form className="flex flex-col gap-4" onSubmit={handleRequestSubmit}>
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="mb-1.5 block text-sm font-semibold text-alpha-black"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-alpha-navy/50"
                    />
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex.morgan@example.com"
                      disabled={isSubmitting}
                      className="h-11 w-full rounded-lg border border-alpha-border bg-alpha-white pl-9 pr-3 text-sm text-alpha-black shadow-sm outline-none focus:border-alpha-navy focus:ring-1 focus:ring-alpha-navy disabled:opacity-50"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-alpha-orange px-6 py-3 text-base font-semibold text-alpha-navy shadow-sm transition-colors hover:bg-alpha-orange/90 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-navy disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Sending Code...' : 'Send Reset Code'}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </button>
              </form>
            )}

            {step === 'reset' && (
              <form className="flex flex-col gap-4" onSubmit={handleResetSubmit}>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-semibold text-alpha-black">
                      6-Digit Security Code
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('request');
                        setOtp('');
                        setErrorMessage('');
                        setStatusMessage('');
                      }}
                      className="text-xs font-medium text-alpha-navy underline-offset-2 hover:underline cursor-pointer"
                    >
                      Change email
                    </button>
                  </div>
                  <OtpCodeInput
                    value={otp}
                    onChange={setOtp}
                    disabled={isSubmitting}
                    idPrefix="reset-otp"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="mb-1.5 block text-sm font-semibold text-alpha-black"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="reset-new-password"
                      type={passwordVisible ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={6}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      disabled={isSubmitting}
                      className="h-11 w-full rounded-lg border border-alpha-border bg-alpha-white pl-3 pr-11 font-mono text-sm text-alpha-black shadow-sm outline-none focus:border-alpha-navy focus:ring-1 focus:ring-alpha-navy"
                    />
                    <button
                      type="button"
                      aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                      onClick={() => setPasswordVisible((v) => !v)}
                      className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded text-alpha-navy/60 hover:text-alpha-black cursor-pointer"
                    >
                      {passwordVisible ? (
                        <EyeOff aria-hidden="true" className="size-[18px]" />
                      ) : (
                        <Eye aria-hidden="true" className="size-[18px]" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm-password"
                    className="mb-1.5 block text-sm font-semibold text-alpha-black"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="reset-confirm-password"
                    type={passwordVisible ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    disabled={isSubmitting}
                    className="h-11 w-full rounded-lg border border-alpha-border bg-alpha-white px-3 font-mono text-sm text-alpha-black shadow-sm outline-none focus:border-alpha-navy focus:ring-1 focus:ring-alpha-navy"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-alpha-orange px-6 py-3 text-base font-semibold text-alpha-navy shadow-sm transition-colors hover:bg-alpha-orange/90 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-navy disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Updating Password...' : 'Reset Password'}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    disabled={cooldownSec > 0 || isResending}
                    onClick={handleResendCode}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-alpha-navy hover:underline disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      aria-hidden="true"
                      className={`size-3.5 ${isResending ? 'animate-spin' : ''}`}
                    />
                    {cooldownSec > 0
                      ? `Resend code in ${cooldownSec}s`
                      : isResending
                      ? 'Sending...'
                      : 'Resend reset code'}
                  </button>
                </div>
              </form>
            )}

            {step === 'done' && (
              <Link
                href="/login"
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-alpha-orange px-6 py-3 text-base font-semibold text-alpha-navy shadow-sm transition-colors hover:bg-alpha-orange/90"
              >
                Continue to Sign In
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            )}

            <div className="mt-5 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-alpha-navy/75 hover:text-alpha-black hover:underline"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Back to Sign In
              </Link>
            </div>
          </div>
        </div>

        <div className="hidden lg:block" />
      </main>
    </div>
  );
}
