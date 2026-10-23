'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  Server,
  Lock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Zap,
  ArrowRight,
  Wallet,
  Activity,
  Layers,
} from 'lucide-react';

const POPULAR_SERVERS = [
  'Exness-Real14',
  'ICMarkets-Live02',
  'FTMO-Server01',
  'ForexTime-Live',
  'Deriv-Server',
];

interface ConnectedAccount {
  server: string;
  login: string;
  balance?: number;
  equity?: number;
  currency?: string;
  leverage?: number;
  connectedAt?: string;
}

export default function CopierMT5Setup() {
  const { user } = useAuth();

  const [server, setServer] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');

  const [connecting, setConnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [connectedAccount, setConnectedAccount] = useState<ConnectedAccount | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  // Check if copy trader already has a connected account
  useEffect(() => {
    async function checkAccount() {
      try {
        const res = await fetch('/api/copier/connect-mt5');
        if (res.ok) {
          const data = await res.json();
          if (data.isConnected && data.account) {
            setConnectedAccount(data.account);
          }
        }
      } catch (e) {
        console.error('Failed to load copier MT5 status', e);
      } finally {
        setLoadingInitial(false);
      }
    }
    checkAccount();
  }, []);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!server.trim() || !login.trim() || !password.trim()) {
      setErrorMsg('Please enter your MT5 Broker Server, Account Login ID, and Master Password.');
      return;
    }

    setConnecting(true);

    try {
      const res = await fetch('/api/copier/connect-mt5', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mt5Server: server.trim(),
          mt5Login: login.trim(),
          mt5MasterPassword: password.trim(),
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMsg(
          data.error ||
            `Failed to authenticate on broker server '${server}'. Please check your Login ID and Master Password.`
        );
        setConnecting(false);
        return;
      }

      setConnectedAccount(data.account);
      setSuccessMsg(data.message || 'Connected and verified successfully!');
      setPassword('');
      setIsEditing(false);
      setConnecting(false);
    } catch (err: unknown) {
      setConnecting(false);
      const msg = err instanceof Error ? err.message : 'Connection failed. Please check your network.';
      setErrorMsg(msg);
    }
  };

  if (loadingInitial) {
    return (
      <div className="surface-card rounded-2xl p-8 border border-theme-subtle flex items-center justify-center gap-3 text-xs text-theme-muted">
        <RefreshCw className="w-4 h-4 animate-spin text-profit" />
        <span>Checking MT5 connection status...</span>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-theme-primary">
          My MT5 Copier Account
        </h1>
        <p className="text-sm text-theme-muted mt-1">
          Connect the MetaTrader 5 account where trades from your subscribed strategies will be mirrored automatically.
        </p>
      </div>

      {/* Connected Account Display Card */}
      {connectedAccount && !isEditing && (
        <div className="surface-card rounded-2xl p-6 border border-profit/30 bg-profit/5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-subtle">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-profit/20 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6 text-profit" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-profit">
                    Connected & Verified
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-profit/20 text-profit font-bold">
                    ONLINE
                  </span>
                </div>
                <p className="text-base font-bold text-theme-primary mt-0.5">
                  Account #{connectedAccount.login}
                </p>
                <p className="text-xs text-theme-muted font-mono-nums">
                  Server: {connectedAccount.server}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setServer(connectedAccount.server);
                setLogin(connectedAccount.login);
                setIsEditing(true);
              }}
              className="px-4 py-2 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit transition-colors cursor-pointer shrink-0 border border-theme-subtle"
            >
              Update / Reconnect Account
            </button>
          </div>

          {/* Account Metrics if available */}
          {(connectedAccount.balance !== undefined || connectedAccount.equity !== undefined) && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              <div className="surface-elevated rounded-xl p-3 border border-theme-subtle">
                <span className="text-[10px] text-theme-muted uppercase font-semibold block">Verified Balance</span>
                <span className="text-lg font-black font-mono-nums text-theme-primary">
                  ${connectedAccount.balance?.toFixed(2) || '0.00'}
                </span>
              </div>

              <div className="surface-elevated rounded-xl p-3 border border-theme-subtle">
                <span className="text-[10px] text-theme-muted uppercase font-semibold block">Live Equity</span>
                <span className="text-lg font-black font-mono-nums text-profit">
                  ${connectedAccount.equity?.toFixed(2) || '0.00'}
                </span>
              </div>

              <div className="surface-elevated rounded-xl p-3 border border-theme-subtle col-span-2 sm:col-span-1">
                <span className="text-[10px] text-theme-muted uppercase font-semibold block">Currency & Leverage</span>
                <span className="text-sm font-bold font-mono-nums text-theme-primary">
                  {connectedAccount.currency || 'USD'} {connectedAccount.leverage ? `• 1:${connectedAccount.leverage}` : ''}
                </span>
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-[var(--profit)]/10 text-[11px] text-profit flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 shrink-0 text-profit" />
            <span>
              <strong>Live Replication Ready:</strong> Your account credentials have been verified by the broker and encrypted with 256-bit AES-GCM. When master traders execute trades, the cloud VPS will mirror them instantly to this account.
            </span>
          </div>
        </div>
      )}

      {/* Connection / Update Form */}
      {(!connectedAccount || isEditing) && (
        <form onSubmit={handleConnect} className="surface-card rounded-2xl p-6 border border-theme-subtle space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
            <div className="flex items-center gap-2">
              <Server className="w-5 h-5 text-profit" />
              <h2 className="text-sm font-bold text-theme-primary">
                {isEditing ? 'Update MT5 Copier Credentials' : 'Connect MT5 Account'}
              </h2>
            </div>
            {isEditing && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setIsEditing(false);
                }}
                className="text-xs text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-4 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2.5 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-xl badge-profit text-xs font-semibold flex items-center gap-2.5 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* MT5 Broker Server */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                MT5 Broker / Server Name
              </label>
              <div className="flex gap-1">
                {POPULAR_SERVERS.slice(0, 3).map((ps) => (
                  <button
                    key={ps}
                    type="button"
                    onClick={() => setServer(ps)}
                    className="text-[9px] px-1.5 py-0.5 rounded surface-elevated text-theme-muted hover:text-profit transition-colors font-mono-nums cursor-pointer"
                  >
                    {ps.split('-')[0]}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="text"
              required
              value={server}
              onChange={(e) => setServer(e.target.value)}
              placeholder="e.g. Exness-Real14 or ICMarkets-Live02"
              className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors font-mono-nums"
            />
            <p className="text-[10px] text-theme-muted mt-1">
              Must match the exact server name provided in your broker welcome email or MT5 login screen.
            </p>
          </div>

          {/* Login ID and Master Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                MT5 Account Login ID
              </label>
              <input
                type="text"
                required
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="e.g. 7729104"
                className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm font-mono-nums text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider font-semibold text-theme-muted mb-1.5">
                MT5 Master Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl surface-elevated border border-profit/20 text-xs text-theme-muted flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-profit shrink-0 mt-0.5" />
            <span>
              <strong>Master Password Required:</strong> Unlike master traders who connect read-only, copy traders provide their trading password so our Cloud VPS engine can place and close orders on your behalf. All passwords are encrypted with <strong>256-bit AES-GCM</strong>.
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={connecting}
            className="w-full py-3.5 rounded-xl btn-cta text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
          >
            {connecting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Authenticating on Broker Server... (MetaTrader 5 Handshake)
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {isEditing ? 'Verify & Update Copier Account' : 'Verify & Connect Copier Account'}
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
