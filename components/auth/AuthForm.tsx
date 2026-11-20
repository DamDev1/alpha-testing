'use client';

import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { SelectedAuthRole } from './RoleSelector';

const passwordMinimumLength = 6;
const passwordLengthMessage = 'Password must be at least 6 characters.';

interface AuthFormProps {
  mode: 'register' | 'signin';
  onForgotPassword: () => void;
  onPasswordVisibilityChange: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  passwordVisible: boolean;
  role: SelectedAuthRole;
  isSubmitting?: boolean;
}

export default function AuthForm({
  mode,
  onForgotPassword,
  onPasswordVisibilityChange,
  onSubmit,
  passwordVisible,
  role,
  isSubmitting = false,
}: AuthFormProps) {
  const [password, setPassword] = useState('');
  const registering = mode === 'register';
  const submitLabel = isSubmitting
    ? registering
      ? 'Creating Account...'
      : 'Signing In...'
    : registering
    ? `Create ${role === 'copier' ? 'Copier' : 'Trader'} Account`
    : 'Sign In';

  function handlePasswordChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { value } = event.target;
    setPassword(value);
    event.target.setCustomValidity(
      value.length > 0 && value.length < passwordMinimumLength
        ? passwordLengthMessage
        : ''
    );
  }

  const strength =
    password.length === 0
      ? 0
      : password.length < 6
      ? 1
      : password.length < 10
      ? 2
      : password.length < 12
      ? 3
      : /[A-Z]/.test(password) && /[0-9]/.test(password)
      ? 4
      : 3;

  const strengthLabel =
    password.length === 0
      ? 'Standard Security'
      : password.length < 6
      ? 'Too Short'
      : password.length < 10
      ? 'Moderate'
      : password.length < 12
      ? 'Strong'
      : strength === 4
      ? 'Very Strong'
      : 'Strong';

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      {registering && (
        <div>
          <label
            htmlFor="auth-full-name"
            className="mb-1.5 block text-sm font-semibold text-alpha-black"
          >
            Full name
          </label>
          <input
            id="auth-full-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Alex Morgan"
            required
            disabled={isSubmitting}
            className="h-11 w-full rounded-lg border border-alpha-border bg-alpha-white px-3 text-base sm:text-sm text-alpha-black shadow-sm outline-none transition-all placeholder:text-alpha-navy/40 focus:border-alpha-navy focus:ring-1 focus:ring-alpha-navy disabled:opacity-50 motion-reduce:transition-none sm:px-4"
          />
        </div>
      )}

      <div>
        <label
          htmlFor="auth-email"
          className="mb-1.5 block text-sm font-semibold text-alpha-black"
        >
          Email address
        </label>
        <input
          id="auth-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="alex.morgan@example.com"
          required
          disabled={isSubmitting}
            className="h-11 w-full rounded-lg border border-alpha-border bg-alpha-white px-3 text-base sm:text-sm text-alpha-black shadow-sm outline-none transition-all placeholder:text-alpha-navy/40 focus:border-alpha-navy focus:ring-1 focus:ring-alpha-navy disabled:opacity-50 motion-reduce:transition-none sm:px-4"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <label
            htmlFor="auth-password"
            className="text-sm font-semibold text-alpha-black"
          >
            Password
          </label>
          {!registering && (
            <button
              type="button"
              onClick={onForgotPassword}
              className="py-1 text-xs font-medium text-alpha-navy underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange cursor-pointer"
            >
              Forgot password?
            </button>
          )}
        </div>
        <div className="relative">
          <input
            id="auth-password"
            name="password"
            type={passwordVisible ? 'text' : 'password'}
            autoComplete={registering ? 'new-password' : 'current-password'}
            value={password}
            onChange={handlePasswordChange}
            onInvalid={(event) => {
              if (event.currentTarget.value.length > 0) {
                event.currentTarget.setCustomValidity(passwordLengthMessage);
              }
            }}
            placeholder={registering ? 'At least 6 characters' : '••••••••••••'}
            minLength={passwordMinimumLength}
            required
            disabled={isSubmitting}
            className="h-11 w-full rounded-lg border border-alpha-border bg-alpha-white pl-3 pr-11 font-mono text-base sm:text-sm text-alpha-black shadow-sm outline-none transition-all placeholder:font-sans placeholder:text-alpha-navy/40 focus:border-alpha-navy focus:ring-1 focus:ring-alpha-navy motion-reduce:transition-none sm:pl-4"
          />
          <button
            type="button"
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={passwordVisible}
            onClick={onPasswordVisibilityChange}
            className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded text-alpha-navy/60 transition-colors hover:text-alpha-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-orange motion-reduce:transition-none cursor-pointer"
          >
            {passwordVisible ? (
              <EyeOff aria-hidden="true" className="size-[18px]" />
            ) : (
              <Eye aria-hidden="true" className="size-[18px]" />
            )}
          </button>
        </div>
        <p className="mt-1 text-xs text-alpha-navy/60">
          {passwordLengthMessage}
        </p>
        {registering && (
          <>
            <div className="mt-2 flex flex-col gap-1 pt-1 md:hidden">
              <div className="flex w-full items-center gap-1.5">
                {[1, 2, 3, 4].map((level) => (
                  <span
                    key={level}
                    className={`h-1 flex-1 rounded-full transition-colors motion-reduce:transition-none ${
                      strength >= level ? 'bg-alpha-navy' : 'bg-alpha-border'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-alpha-navy/50">
                  Entropy Score
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-alpha-navy/70">
                  {strengthLabel}
                </span>
              </div>
            </div>
            <div className="mt-2 hidden items-center justify-between gap-3 text-xs text-alpha-navy/70 md:flex">
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-alpha-orange" />
                Entropy: {strengthLabel}
              </span>
              <span className="font-mono text-[11px] text-alpha-navy/50">
                Min 6 chars
              </span>
            </div>
          </>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-alpha-orange px-6 py-3 text-base font-semibold text-alpha-navy shadow-sm transition-colors hover:bg-alpha-orange/90 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpha-navy disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none cursor-pointer"
      >
        {submitLabel}
        <ArrowRight aria-hidden="true" className="size-4" />
      </button>
    </form>
  );
}

