'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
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
      ? `Create ${role === 'copier' ? 'Copier' : 'Leader'} Account`
      : 'Log in';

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
      ? 'At least 6 characters'
      : password.length < 6
        ? 'Too short'
        : password.length < 10
          ? 'Moderate'
          : strength === 4
            ? 'Very strong'
            : 'Strong';

  return (
    <motion.form
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col gap-4"
      onSubmit={onSubmit}
    >
      {registering && (
        <div>
          <label
            htmlFor="auth-full-name"
            className="mb-1.5 block text-xs font-bold text-[#111614]"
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
            className="h-11 w-full rounded-xl border border-[#DFD9CB] bg-[#FAF7F0]/70 px-3.5 text-base sm:text-sm text-[#111614] outline-none transition-all placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/15 disabled:opacity-50"
          />
        </div>
      )}

      <div>
        <label
          htmlFor="auth-email"
          className="mb-1.5 block text-xs font-bold text-[#111614]"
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
          className="h-11 w-full rounded-xl border border-[#DFD9CB] bg-[#FAF7F0]/70 px-3.5 text-base sm:text-sm text-[#111614] outline-none transition-all placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/15 disabled:opacity-50"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <label
            htmlFor="auth-password"
            className="text-xs font-bold text-[#111614]"
          >
            Password
          </label>
          {!registering && (
            <button
              type="button"
              onClick={onForgotPassword}
              className="py-0.5 text-xs font-semibold text-[#0B5B37] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] cursor-pointer"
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
            className="h-11 w-full rounded-xl border border-[#DFD9CB] bg-[#FAF7F0]/70 pl-3.5 pr-11 font-mono text-base sm:text-sm text-[#111614] outline-none transition-all placeholder:font-sans placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:ring-2 focus:ring-[#0B5B37]/15 disabled:opacity-50"
          />
          <button
            type="button"
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            aria-pressed={passwordVisible}
            onClick={onPasswordVisibilityChange}
            className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B726D] transition-colors hover:bg-[#EFEADE] hover:text-[#111614] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] cursor-pointer"
          >
            {passwordVisible ? (
              <EyeOff aria-hidden="true" className="size-[18px]" />
            ) : (
              <Eye aria-hidden="true" className="size-[18px]" />
            )}
          </button>
        </div>

        {registering && (
          <div className="mt-2.5 space-y-1.5">
            <div className="flex w-full items-center gap-1.5">
              {[1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                    strength >= level
                      ? strength <= 1
                        ? 'bg-[#DC2626]'
                        : strength === 2
                          ? 'bg-[#F7C948]'
                          : 'bg-[#0B5B37]'
                      : 'bg-[#EAE4D7]'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#6B726D]">
              <span className="font-medium">{strengthLabel}</span>
              <span className="font-mono">Min 6 chars</span>
            </div>
          </div>
        )}
      </div>

      <motion.button
        type="submit"
        disabled={isSubmitting}
        whileHover={isSubmitting ? undefined : { y: -1 }}
        whileTap={isSubmitting ? undefined : { scale: 0.985 }}
        className="group mt-1.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0B5B37] px-6 py-3 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#09472B] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5B37] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
      >
        <span>{submitLabel}</span>
        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
        />
      </motion.button>
    </motion.form>
  );
}
