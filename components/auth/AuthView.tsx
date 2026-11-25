'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthForm from './AuthForm';
import AuthHeader from './AuthHeader';
import AuthMarketingPanel from './AuthMarketingPanel';
import RoleSelector, { SelectedAuthRole } from './RoleSelector';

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
    <div className="flex min-h-screen w-full overflow-x-clip flex-col bg-alpha-border/35 text-alpha-navy antialiased lg:flex-row lg:bg-alpha-white">
      <AuthMarketingPanel />

      <main className="flex min-h-screen w-full min-w-0 overflow-x-clip flex-1 flex-col justify-between bg-alpha-border/35 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[calc(4.5rem+env(safe-area-inset-top))] sm:px-6 lg:w-[54%] lg:bg-alpha-border/25 lg:px-14 lg:py-10 xl:w-[56%] xl:px-20">
        <AuthHeader />

        <div className="mx-auto my-auto w-full max-w-[420px] py-2 lg:max-w-[440px]">
          <div className="rounded-xl border border-alpha-border bg-alpha-white p-5 shadow-sm motion-safe:animate-[auth-enter_320ms_cubic-bezier(0.22,1,0.36,1)_both] sm:p-6 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <div className="mb-5">
              <div className="mb-2 flex items-center gap-1.5 lg:hidden">
                <span className="size-2 rounded-full bg-alpha-orange" />
                <span className="text-[11px] font-semibold uppercase tracking-widest text-alpha-navy/70">
                  AlphaSync
                </span>
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-alpha-black">
                {registering ? 'Create your account' : 'Welcome back'}
              </h2>
              <p className="mt-1 text-sm text-alpha-navy/70">
                {registering
                  ? 'Get started with AlphaSync as a Copier or Trader.'
                  : 'Sign in to access your AlphaSync dashboard.'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="mb-5 grid grid-cols-2 rounded-lg border border-alpha-border bg-alpha-border/45 p-1 lg:mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={registering}
                onClick={() => handleModeChange('register')}
                className={`h-9 rounded-md text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange motion-reduce:transition-none cursor-pointer ${
                  registering
                    ? 'bg-alpha-white text-alpha-black shadow-sm'
                    : 'text-alpha-navy/70 hover:text-alpha-black'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!registering}
                onClick={() => handleModeChange('signin')}
                className={`h-9 rounded-md text-xs font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange motion-reduce:transition-none cursor-pointer ${
                  !registering
                    ? 'bg-alpha-white text-alpha-black shadow-sm'
                    : 'text-alpha-navy/70 hover:text-alpha-black'
                }`}
              >
                Sign In
              </button>
            </div>

            {registering && (
              <RoleSelector
                selectedRole={role}
                onSelect={(nextRole) => {
                  setRoleOverride(nextRole);
                  setStatusMessage('');
                  setErrorMessage('');
                }}
              />
            )}

            {errorMessage && (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {errorMessage}
              </p>
            )}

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
                className="mt-4 rounded-lg border border-alpha-border bg-alpha-border/30 px-3 py-2 text-xs text-alpha-navy"
              >
                {statusMessage}
              </p>
            )}

            <div className="mt-5 text-center">
              <p className="text-sm text-alpha-navy/70">
                {registering
                  ? 'Already have an account?'
                  : "Don't have an account?"}
                <button
                  type="button"
                  onClick={() =>
                    handleModeChange(registering ? 'signin' : 'register')
                  }
                  className="ml-1 font-semibold text-alpha-navy underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange cursor-pointer"
                >
                  {registering ? 'Sign in' : 'Create account'}
                </button>
              </p>
            </div>
          </div>

          <p className="mx-auto mt-6 max-w-xs text-center text-[11px] leading-relaxed text-alpha-navy/60 lg:max-w-sm">
            By continuing, you agree to AlphaSync&apos;s{' '}
            <Link
              href="/#terms"
              className="underline hover:text-alpha-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange"
            >
              Terms
            </Link>{' '}
            and{' '}
            <Link
              href="/#privacy"
              className="underline hover:text-alpha-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <div className="hidden lg:block" />
      </main>
    </div>
  );
}

