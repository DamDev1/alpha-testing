'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { TraderStrategy } from '@/types';
import {
  X,
  Lock,
  ArrowRight,
  Zap,
  CheckCircle2,
  DollarSign,
  Shield,
} from 'lucide-react';

interface SubscribeDrawerProps {
  strategy: TraderStrategy | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function SubscribeDrawer({ strategy, isOpen, onClose, onSuccess }: SubscribeDrawerProps) {
  const { user } = useAuth();
  const { subscribeToStrategy } = useTrading();

  const [server, setServer] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [lotSize, setLotSize] = useState(0.05);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!isOpen || !strategy) return null;

  const handleSubscribe = async () => {
    if (!server.trim() || !login.trim() || !password.trim()) return;

    setLoading(true);
    await subscribeToStrategy({
      copierUserId: user?.id || 'guest_user',
      copierEmail: user?.email || 'copier@domain.com',
      strategyId: strategy.id,
      mt5Server: server,
      mt5Login: login,
      mt5MasterPassword: password,
      lotSize,
    });
    setLoading(false);
    setSuccess(true);

    setTimeout(() => {
      setSuccess(false);
      setServer('');
      setLogin('');
      setPassword('');
      onClose();
      onSuccess();
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[var(--bg-overlay)] backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg surface-card rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-theme-primary border border-theme-subtle animate-fade-in-up">

        {/* Header */}
        <div className="p-5 border-b border-theme-subtle flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0">
              {strategy.traderName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-theme-primary">
                Subscribe to {strategy.traderName}
              </h2>
              <p className="text-xs text-theme-muted">{strategy.strategyTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-theme-muted hover:text-theme-primary hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success state */}
        {success ? (
          <div className="p-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl badge-profit flex items-center justify-center mx-auto animate-pulse-glow">
              <CheckCircle2 className="w-10 h-10 text-profit" />
            </div>
            <div>
              <h3 className="text-lg font-black text-theme-primary">Subscription Active!</h3>
              <p className="text-xs text-theme-muted mt-1">
                You're now copying {strategy.traderName}. Trades will replicate automatically.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Body */}
            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">

              {/* Price Summary */}
              <div className="surface-elevated rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-profit" />
                  <span className="text-sm font-bold text-theme-primary">Monthly Price</span>
                </div>
                <span className="text-xl font-black font-mono-nums text-profit">
                  ${strategy.monthlyPrice}/mo
                </span>
              </div>

              {/* Security notice */}
              <div className="p-3 rounded-xl surface-elevated text-xs text-theme-secondary flex items-start gap-2">
                <Shield className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                <span>
                  <strong>Secure:</strong> Your MT5 credentials are encrypted with AES-256.
                  Only used to open trades on your behalf.
                </span>
              </div>

              {/* MT5 Credentials */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <Lock className="w-4 h-4 text-theme-muted" />
                  Your MT5 Account Details
                </h3>

                <div>
                  <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                    MT5 Broker Server
                  </label>
                  <input
                    type="text"
                    value={server}
                    onChange={(e) => setServer(e.target.value)}
                    placeholder="e.g. Exness-Real14"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                      MT5 Login
                    </label>
                    <input
                      type="text"
                      value={login}
                      onChange={(e) => setLogin(e.target.value)}
                      placeholder="e.g. 7729104"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-sm font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase font-semibold text-theme-muted mb-1">
                      Master Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-sm text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Lot Size */}
              <div className="surface-elevated rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-theme-primary">Trade Size (Lot)</span>
                  <span className="text-lg font-black font-mono-nums text-theme-primary">
                    {lotSize.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.01"
                  max="1.00"
                  step="0.01"
                  value={lotSize}
                  onChange={(e) => setLotSize(parseFloat(e.target.value))}
                  className="w-full accent-[var(--profit)] cursor-pointer h-2 rounded-lg"
                />
                <div className="grid grid-cols-4 gap-2">
                  {[0.01, 0.05, 0.10, 0.25].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLotSize(preset)}
                      className={`py-1.5 rounded-lg text-xs font-mono-nums font-bold border transition-all cursor-pointer ${
                        lotSize === preset
                          ? 'badge-profit border-profit'
                          : 'surface-card border-theme-subtle text-theme-muted hover:text-theme-primary'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-5 border-t border-theme-subtle flex items-center justify-between gap-3">
              <button
                onClick={onClose}
                className="py-2.5 px-5 rounded-xl border border-theme-subtle text-sm font-semibold text-theme-secondary hover:text-theme-primary cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSubscribe}
                disabled={loading || !server.trim() || !login.trim() || !password.trim()}
                className="py-3 px-6 rounded-xl btn-cta text-sm font-bold flex items-center gap-2 cursor-pointer shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  'Connecting...'
                ) : (
                  <>
                    <Zap className="w-4 h-4" />
                    Start Copying — ${strategy.monthlyPrice}/mo
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
