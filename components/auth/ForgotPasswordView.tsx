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

const easeCurve = [0.22, 1, 0.36, 1] as const;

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

  const stepIndex = step === 'request' ? 1 : step === 'reset' ? 2 : 3;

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
              {/* Recovery Pill + Step Indicator */}
              <div className="mb-5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948]/45 px-3 py-1 text-[11px] font-bold text-[#111614]">
                  <KeyRound aria-hidden="true" className="size-3.5 text-[#0B5B37]" />
                  <span>Account Recovery</span>
                </span>

                <div className="flex items-center gap-1.5" aria-label={`Step ${stepIndex} of 3`}>
                  {[1, 2, 3].map((n) => (
                    <span
                      key={n}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        n === stepIndex
                          ? 'w-6 bg-[#0B5B37]'
                          : n < stepIndex
                            ? 'w-2.5 bg-[#F7C948]'
                            : 'w-2.5 bg-[#E6E2D8]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Heading */}
              <div className="mb-5">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111614]">
                  {step === 'request'
                    ? 'Forgot your password?'
                    : step === 'reset'
                      ? 'Enter reset code'
                      : 'Password updated'}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#525B56] sm:text-sm">
                  {step === 'request' ? (
                    'Enter the email linked to your Copier or Leader account and we will send a 6-digit recovery code.'
                  ) : step === 'reset' ? (
                    <>
                      Enter the 6-digit code sent to{' '}
                      <span className="font-bold text-[#111614]">{email}</span> along with your
                      new password.
                    </>
                  ) : (
                    'Your password has been updated. Redirecting you to Log in...'
                  )}
                </p>
              </div>

              <AnimatePresence initial={false}>
                {errorMessage && (
                  <motion.div
                    key="forgot-error"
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
                    key="forgot-status"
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

              <AnimatePresence mode="wait" initial={false}>
                {step === 'request' && (
                  <motion.form
                    key="step-request"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.25, ease: easeCurve }}
                    className="flex flex-col gap-4"
                    onSubmit={handleRequestSubmit}
                  >
                    <div>
                      <label
                        htmlFor="forgot-email"
                        className="mb-1.5 block text-xs font-bold text-[#111614]"
                      >
                        Email address
                      </label>
                      <div className="relative">
                        <Mail
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#7A827D]"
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
                          className="h-11 w-full rounded-xl border border-[#DFD9CB] bg-[#FAF7F0]/70 pl-10 pr-3.5 text-base sm:text-sm text-[#111614] outline-none transition-all placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/15 disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <motion.button
                      type="submit"
                      disabled={isSubmitting}
                      whileHover={isSubmitting ? undefined : { y: -1 }}
                      whileTap={isSubmitting ? undefined : { scale: 0.985 }}
                      className="group mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#09472B] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                    >
                      <span>{isSubmitting ? 'Sending Code...' : 'Send Reset Code'}</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </motion.button>
                  </motion.form>
                )}

                {step === 'reset' && (
                  <motion.form
                    key="step-reset"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.25, ease: easeCurve }}
                    className="flex flex-col gap-4"
                    onSubmit={handleResetSubmit}
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-bold text-[#111614]">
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
                          className="text-xs font-semibold text-[#0B5B37] underline-offset-2 hover:underline cursor-pointer"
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
                        className="mb-1.5 block text-xs font-bold text-[#111614]"
                      >
                        New password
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
                          className="h-11 w-full rounded-xl border border-[#DFD9CB] bg-[#FAF7F0]/70 pl-3.5 pr-11 font-mono text-base sm:text-sm text-[#111614] outline-none transition-all placeholder:font-sans placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/15 disabled:opacity-50"
                        />
                        <button
                          type="button"
                          aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                          onClick={() => setPasswordVisible((v) => !v)}
                          className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B726D] transition-colors hover:bg-[#EFEADE] hover:text-[#111614] cursor-pointer"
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
                        className="mb-1.5 block text-xs font-bold text-[#111614]"
                      >
                        Confirm new password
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
                        className="h-11 w-full rounded-xl border border-[#DFD9CB] bg-[#FAF7F0]/70 px-3.5 font-mono text-base sm:text-sm text-[#111614] outline-none transition-all placeholder:font-sans placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/15 disabled:opacity-50"
                      />
                    </div>

                    <motion.button
                      type="submit"
                      disabled={isSubmitting}
                      whileHover={isSubmitting ? undefined : { y: -1 }}
                      whileTap={isSubmitting ? undefined : { scale: 0.985 }}
                      className="group mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#09472B] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                    >
                      <span>{isSubmitting ? 'Updating Password...' : 'Reset Password'}</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </motion.button>

                    <div className="text-center pt-1">
                      <button
                        type="button"
                        disabled={cooldownSec > 0 || isResending}
                        onClick={handleResendCode}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E1D3] bg-[#FAF7F0] px-4 py-2 text-xs font-bold text-[#0B5B37] transition-colors hover:border-[#0B5B37]/40 hover:bg-[#E8F4ED] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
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
                  </motion.form>
                )}

                {step === 'done' && (
                  <motion.div
                    key="step-done"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.35, ease: easeCurve }}
                    className="space-y-4 pt-1 text-center"
                  >
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                      className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#E3F1E8] text-[#0B5B37]"
                    >
                      <CheckCircle2 className="size-7" />
                    </motion.div>

                    <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }}>
                      <Link
                        href="/login"
                        className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#09472B]"
                      >
                        <span>Continue to Log in</span>
                        <ArrowRight
                          aria-hidden="true"
                          className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                        />
                      </Link>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-5 text-center">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525B56] transition-colors hover:text-[#0B5B37] sm:text-sm"
                >
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  <span>Back to Log in</span>
                </Link>
              </div>
            </motion.div>
          </div>

          <div className="hidden lg:block" />
        </main>
      </div>
    </MotionConfig>
  );
}
