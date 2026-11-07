'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Button, Input, Card, Spinner } from '@/components/ui';
import { ArrowLeft, Activity, AlertCircle, Lock, Mail } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login, user, isLoading } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(user.role === 'ADMIN' ? '/admin' : '/dashboard');
    }
  }, [user, isLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setLoading(true);
    const result = await login(email, password);
    setLoading(false);

    if (!result.success) {
      setError(result.error || 'Invalid credentials. Please register first.');
      return;
    }

    router.push(result.role === 'ADMIN' ? '/admin' : '/dashboard');
  };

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
          <div className="w-7 h-7 rounded-lg surface-elevated flex items-center justify-center">
            <Activity className="w-4 h-4 text-profit" />
          </div>
          <span className="font-bold text-sm tracking-tight text-theme-primary">
            AlphaSync <span className="text-theme-muted font-mono-nums text-xs">MT5</span>
          </span>
        </div>
      </div>

      {/* Main Card */}
      <div className="max-w-md w-full mx-auto my-8">
        <Card variant="default" padding="lg" className="shadow-2xl">
          
          <div className="mb-6">
            <h1 className="text-xl font-bold tracking-tight text-theme-primary">
              Sign In to Your Account
            </h1>
            <p className="text-xs text-theme-muted mt-1">
              Enter your verified email and password to access your terminal and copied positions.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-xl badge-loss text-xs font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span>{error}</span>
                {error.includes('create an account') && (
                  <div className="mt-1">
                    <Link href="/signup" className="underline font-bold text-theme-primary">
                      Click here to Register Now &rarr;
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          <form action="javascript:void(0);" onSubmit={handleSubmit} method="post" className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              leftIcon={<Mail className="w-4 h-4" />}
            />

            <Input
              label="Password"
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
              Sign In
            </Button>
          </form>

          {/* Footer link to Signup */}
          <div className="mt-6 pt-5 border-t border-theme-subtle text-center text-xs text-theme-muted">
            Don&apos;t have an account yet?{' '}
            <Link href="/signup" className="text-theme-primary font-bold hover:underline">
              Create an account
            </Link>
          </div>

        </Card>
      </div>

      {/* Bottom Footer Note */}
      <div className="max-w-6xl w-full mx-auto text-center text-[11px] text-theme-muted">
        AlphaSync Execution Engine &bull; AES-256 Encrypted MT5 Credentials
      </div>

    </div>
  );
}
