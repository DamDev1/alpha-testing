'use client';

import React from 'react';
import { Badge, Button, Input, Modal } from '@/components/ui';
import { TraderStrategy } from '@/types';
import { AlertCircle, Lock, Save, Server, ShieldCheck, Zap } from 'lucide-react';

interface StrategyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingStrategy: TraderStrategy | null;
  strategyTitle: string;
  onStrategyTitleChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  monthlyPrice: number | '';
  onMonthlyPriceChange: (value: number) => void;
  mt5Server: string;
  onMt5ServerChange: (value: string) => void;
  mt5Login: string;
  onMt5LoginChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  formError: string | null;
  saving: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function StrategyFormModal({
  isOpen,
  onClose,
  editingStrategy,
  strategyTitle,
  onStrategyTitleChange,
  description,
  onDescriptionChange,
  monthlyPrice,
  onMonthlyPriceChange,
  mt5Server,
  onMt5ServerChange,
  mt5Login,
  onMt5LoginChange,
  password,
  onPasswordChange,
  formError,
  saving,
  onSubmit,
}: StrategyFormModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={editingStrategy ? 'Edit Strategy Settings' : 'Add New Master Strategy'}
      description={
        editingStrategy
          ? 'Update your strategy title, description, monthly price, or MT5 credentials.'
          : 'Connect a live MT5 account using your read-only Investor Password to start verification.'
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {formError && (
          <div className="p-3 rounded-xl bg-loss/10 border border-loss/30 text-loss text-xs font-bold flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <div className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-theme-muted flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-profit" />
            <span>Strategy Information</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Strategy Display Title"
              type="text"
              value={strategyTitle}
              onChange={(e) => onStrategyTitleChange(e.target.value)}
              required
              placeholder="e.g. XAUUSD Precision Swing"
            />

            <Input
              label="Monthly Subscriber Fee ($ USD)"
              type="number"
              min="0"
              step="5"
              value={monthlyPrice}
              onChange={(e) => onMonthlyPriceChange(parseFloat(e.target.value) || 0)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
              Public Description &amp; Risk Approach
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Describe your trading pair focus, risk management, and target session..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-sm sm:text-xs text-theme-primary focus:outline-none focus:border-[var(--profit)] resize-none"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-theme-subtle space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-theme-muted flex items-center gap-2">
              <Server className="w-3.5 h-3.5 text-cyan" />
              <span>Live MT5 Account (Read-Only Investor Credentials)</span>
            </h3>
            <Badge variant="cyan" size="xs" icon={<Lock className="w-3 h-3" />}>
              100% Read-Only
            </Badge>
          </div>

          {editingStrategy?.verifiedStatus === 'VERIFIED' ? (
            <div className="p-3 rounded-xl surface-elevated border border-theme-subtle text-xs text-theme-secondary">
              Approved MT5 server and login are locked. Leave the Investor Password blank unless you
              are updating it.
            </div>
          ) : (
            <div className="p-3 rounded-xl surface-elevated border border-theme-subtle text-xs text-theme-secondary flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-profit shrink-0 mt-0.5" />
              <span>
                <strong>We never ask for your Master Trading Password.</strong> Enter your{' '}
                <strong>MT5 Investor (Read-Only) Password</strong> so AlphaSync can verify
                ownership and mirror your trades to subscribers.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label="Live Broker Server Name"
              type="text"
              value={mt5Server}
              onChange={(e) => onMt5ServerChange(e.target.value)}
              required
              disabled={editingStrategy?.verifiedStatus === 'VERIFIED'}
              placeholder="e.g. Exness-Real14"
            />

            <Input
              label="MT5 Account Login ID"
              type="text"
              value={mt5Login}
              onChange={(e) => onMt5LoginChange(e.target.value)}
              required
              disabled={editingStrategy?.verifiedStatus === 'VERIFIED'}
              placeholder="e.g. 1200488067"
            />

            <Input
              label="Read-Only Investor Password"
              type="password"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              required={!editingStrategy}
              placeholder={editingStrategy ? 'Leave blank to keep current' : 'Enter Investor Password'}
            />
          </div>
        </div>

        <div className="pt-4 border-t border-theme-subtle flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
          <Button
            type="button"
            variant="ghost"
            className="w-full sm:w-auto"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={saving}
            className="w-full sm:w-auto"
            leftIcon={<Save className="w-4 h-4" />}
          >
            {editingStrategy ? 'Save Strategy Changes' : 'Submit Strategy'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
