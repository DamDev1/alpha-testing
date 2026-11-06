'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Button, Input, Card, Spinner } from '@/components/ui';
import { UserRole } from '@/types';
import { ArrowLeft, CheckCircle2, Zap, Copy, TrendingUp, User, Mail, Lock, AlertCircle } from 'lucide-react';

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signup } = useAuth();

  const [role, setRole] = useState<UserRole>('COPIER');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const roleParam = searchParams.get('role');
    if (roleParam === 'TRADER') {
      setRole('TRADER');
    } else if (roleParam === 'COPIER') {
      setRole('COPIER');
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim() || !email.trim() || !password) {
      setError('Please fill in all fields.');
      return;
    }

    if (!agree) {
      setError('You must agree to the Trading Risk Disclosure.');
      return;
    }

    setLoading(true);
    const result = await signup({ name, email, role, password });
    setLoading(false);

    if (!result.success) {
      setError(result.error || 'Failed to create account.');
      return;
    }

    router.push('/dashboard');
  };

  return (
    <Card variant="default" padding="lg" className="shadow-2xl">
      <div className="mb-6">
        <h1 className="text-xl font-bold tracking-tight text-theme-primary">
          Create an Account
        </h1>
        <p className="text-xs text-theme-muted mt-1">
          Select your account type to configure MT5 permissions.
        </p>
      </div>

      {error && (
        <div className="mb-5 p-3 rounded-xl badge-loss text-xs font-medium flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form action="javascript:void(0);" onSubmit={handleSubmit} method="post" className="space-y-4">
        {/* Account Role Selector */}
        <div>
          <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-2">
            I am a...
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setRole('COPIER')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                role === 'COPIER'
                  ? 'border-[var(--profit)] bg-[var(--profit-tint)] text-theme-primary ring-1 ring-[var(--profit)]'
                  : 'surface-elevated text-theme-secondary hover:border-theme-muted'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-theme-primary flex items-center gap-1.5">
                  <Copy className="w-3.5 h-3.5 text-profit" />
                  Copy Trader
                </span>
                {role === 'COPIER' && <CheckCircle2 className="w-3.5 h-3.5 text-profit" />}
              </div>
              <p className="text-[10px] text-theme-muted leading-tight">
                Subscribe to top traders & auto-copy trades to your MT5
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRole('TRADER')}
              className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                role === 'TRADER'
                  ? 'border-[var(--profit)] bg-[var(--profit-tint)] text-theme-primary ring-1 ring-[var(--profit)]'
                  : 'surface-elevated text-theme-secondary hover:border-theme-muted'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-theme-primary flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-profit" />
                  Real Trader
                </span>
                {role === 'TRADER' && <CheckCircle2 className="w-3.5 h-3.5 text-profit" />}
              </div>
              <p className="text-[10px] text-theme-muted leading-tight">
                Set monthly fee & earn 80% subscription payouts
              </p>
            </button>
          </div>
        </div>

        {/* Full Name */}
        <Input
          label="Full Name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Samuel Ade"
          leftIcon={<User className="w-4 h-4" />}
        />

        {/* Email Address */}
        <Input
          label="Email Address"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@domain.com"
          leftIcon={<Mail className="w-4 h-4" />}
        />

        {/* Password */}
        <Input
          label="Password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••••••"
          leftIcon={<Lock className="w-4 h-4" />}
        />

        {/* Risk Disclaimer */}
        <div className="flex items-start gap-2.5 pt-1">
          <input
            type="checkbox"
            id="agree"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
            className="mt-0.5 rounded border-theme-subtle text-profit cursor-pointer"
          />
          <label htmlFor="agree" className="text-[11px] text-theme-muted leading-normal cursor-pointer select-none">
            I understand that trading involves risk, and orders executed via MT5 master authorization are subject to market conditions.
          </label>
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          fullWidth
          size="md"
          isLoading={loading}
          className="mt-2"
        >
          {loading ? 'Creating Account...' : `Register as ${role === 'COPIER' ? 'Copy Trader' : 'Real Trader'}`}
        </Button>
      </form>

      {/* Footer link */}
      <div className="mt-6 pt-5 border-t border-theme-subtle text-center text-xs text-theme-muted">
        Already have an account?{' '}
        <Link href="/login" className="text-theme-primary font-bold hover:underline">
          Sign In
        </Link>
      </div>
    </Card>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/dashboard');
    }
  }, [user, isLoading, router]);

  // If loading session or already authenticated, display loader while redirecting
  if (isLoading || user) {
    return (
      <div className="min-h-screen surface-base flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen surface-base text-theme-primary flex flex-col justify-between p-4 sm:p-8 font-sans">
      {/* Top Header */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <Link 
          href="/" 
          className="inline-flex items-center gap-2 text-xs font-semibold text-theme-secondary hover:text-theme-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center shadow-md">
            <Zap className="w-4 h-4 text-black" />
          </div>
          <span className="font-bold text-sm tracking-tight text-theme-primary">
            AlphaSync
          </span>
        </div>
      </div>

      {/* Main Card wrapped in Suspense */}
      <div className="max-w-md w-full mx-auto my-8">
        <Suspense fallback={
          <Card padding="lg" className="flex items-center justify-center min-h-[250px]">
            <Spinner size="md" />
          </Card>
        }>
          <SignupForm />
        </Suspense>
      </div>

      {/* Footer */}
      <div className="max-w-6xl w-full mx-auto text-center text-[11px] text-theme-muted">
        AlphaSync Automated MT5 Copy Trading Engine
      </div>
    </div>
  );
}
