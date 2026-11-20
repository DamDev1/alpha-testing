'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Button, Input, Card, Spinner, Badge } from '@/components/ui';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { ArrowLeft, ShieldCheck, AlertCircle, Lock, Mail } from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, logout, user, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoading && user?.role === 'ADMIN') {
      router.replace('/admin');
    }
  }, [user, isLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please enter your Admin email and password.');
      return;
    }

    setLoading(true);
    const result = await login(email, password);
    setLoading(false);

    if (!result.success) {
      setError(result.error || 'Invalid Admin credentials.');
      return;
    }

    if (result.role !== 'ADMIN') {
      await logout();
      setError('Access denied: This login portal is restricted to the Platform Admin.');
      return;
    }

    router.push('/admin');
  };

  if (isLoading || user?.role === 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip surface-base text-theme-primary flex flex-col justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-8 font-sans">
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-theme-secondary hover:text-theme-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggle showLabel className="[&>span]:hidden sm:[&>span]:inline" />
          <Badge variant="warning" size="xs" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
            Restricted Admin Access
          </Badge>
        </div>
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <Card variant="default" padding="lg" className="shadow-2xl border border-warning/30">
          <div className="mb-6">
            <div className="w-10 h-10 rounded-xl bg-warning/15 text-warning flex items-center justify-center mb-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-black tracking-tight text-theme-primary">
              Admin Verification Portal
            </h1>
            <p className="text-xs text-theme-muted mt-1">
              Sign in with your dedicated Admin credentials to review live MT5 verification progress and approve Real Traders.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-xl badge-loss text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Admin Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@alphasync.io"
              leftIcon={<Mail className="w-4 h-4" />}
            />

            <Input
              label="Admin Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              leftIcon={<Lock className="w-4 h-4" />}
            />

            <Button
              type="submit"
              fullWidth
              size="md"
              isLoading={loading}
              className="mt-2"
            >
              Sign In to Admin Portal
            </Button>
          </form>
        </Card>
      </div>

      <div className="max-w-6xl w-full mx-auto text-center text-[11px] text-theme-muted">
        AlphaSync Admin Verification &amp; Risk Control Center
      </div>
    </div>
  );
}

