'use client';

import React from 'react';
import { Button, Modal, ModalFooter } from '@/components/ui';
import { AlertCircle, Building2, CreditCard, Globe, ShieldCheck } from 'lucide-react';

interface FundWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletBalance: number;
  fundAmount: number;
  onFundAmountChange: (amount: number) => void;
  fundCurrency: 'USD' | 'NGN';
  onFundCurrencyChange: (currency: 'USD' | 'NGN') => void;
  usdToNgnRate: number;
  funding: boolean;
  fundError: string;
  onSubmit: (e?: React.FormEvent) => void;
}

export function FundWalletModal({
  isOpen,
  onClose,
  walletBalance,
  fundAmount,
  onFundAmountChange,
  fundCurrency,
  onFundCurrencyChange,
  usdToNgnRate,
  funding,
  fundError,
  onSubmit,
}: FundWalletModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Fund Subscription Wallet"
      description="Add USD credits via Flutterwave to subscribe to Verified Traders."
    >
      <form onSubmit={onSubmit} className="space-y-4 text-xs py-1">
        <div className="p-3 rounded-xl surface-elevated border border-theme-subtle flex items-center justify-between">
          <span className="text-theme-muted">Current Wallet Balance:</span>
          <span className="text-base font-black font-mono-nums text-profit">
            ${walletBalance.toFixed(2)}
          </span>
        </div>

        {fundError && (
          <div className="p-3 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{fundError}</span>
          </div>
        )}

        {/* Currency Selector: Compact 2-Column Grid Even on Mobile */}
        <div className="space-y-2">
          <label className="text-[10px] uppercase font-bold text-theme-muted block">
            Choose Payment Method
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onFundCurrencyChange('USD')}
              className={`p-2.5 sm:p-3 rounded-xl border text-left cursor-pointer transition-all ${
                fundCurrency === 'USD'
                  ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                  : 'border-theme-subtle surface-elevated text-theme-muted hover:border-theme-subtle/80'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-theme-primary mb-1">
                <Globe
                  className={`w-4 h-4 shrink-0 ${
                    fundCurrency === 'USD' ? 'text-profit' : 'text-theme-muted'
                  }`}
                />
                <span>USD (Global)</span>
              </div>
              <p className="text-[10px] text-theme-muted leading-tight">
                Cards, Apple Pay, Google Pay
              </p>
            </button>

            <button
              type="button"
              onClick={() => onFundCurrencyChange('NGN')}
              className={`p-2.5 sm:p-3 rounded-xl border text-left cursor-pointer transition-all ${
                fundCurrency === 'NGN'
                  ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                  : 'border-theme-subtle surface-elevated text-theme-muted hover:border-theme-subtle/80'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-theme-primary mb-1">
                <Building2
                  className={`w-4 h-4 shrink-0 ${
                    fundCurrency === 'NGN' ? 'text-profit' : 'text-theme-muted'
                  }`}
                />
                <span>NGN (Nigeria)</span>
              </div>
              <p className="text-[10px] text-theme-muted leading-tight">
                Bank Transfer, USSD, Card
              </p>
            </button>
          </div>
        </div>

        {/* Presets: Compact 4-Column Row Even on Mobile */}
        <div>
          <label className="text-[10px] uppercase tracking-wider font-semibold text-theme-muted block mb-1.5">
            Quick Credit Presets ($ USD)
          </label>
          <div className="grid grid-cols-4 gap-2 font-mono-nums">
            {[50, 100, 200, 500].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onFundAmountChange(preset)}
                className={`py-2 rounded-xl border text-center cursor-pointer font-bold transition-all text-xs ${
                  fundAmount === preset
                    ? 'badge-profit border-profit'
                    : 'surface-elevated border-theme-subtle text-theme-muted hover:border-profit/40'
                }`}
              >
                +${preset}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="text-[10px] uppercase tracking-wider font-semibold text-theme-muted block mb-1">
            Deposit Amount ($ USD)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-theme-muted font-bold">
              $
            </span>
            <input
              type="number"
              min="5"
              step="1"
              required
              value={fundAmount || ''}
              onChange={(e) => onFundAmountChange(Math.max(0, Number(e.target.value)))}
              placeholder="e.g. 50"
              className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-theme-subtle bg-[var(--bg-base)] text-base sm:text-xs font-mono-nums text-theme-primary focus:outline-none focus:border-[var(--border-focus)] transition-colors"
            />
          </div>
        </div>

        <div className="p-3 rounded-xl surface-elevated border border-theme-subtle space-y-2">
          {fundCurrency === 'NGN' ? (
            <>
              <div className="flex items-center justify-between text-xs pb-1.5 border-b border-theme-subtle">
                <span className="text-theme-muted">Exchange Rate:</span>
                <span className="font-mono-nums text-theme-primary font-bold">
                  1 USD = ₦{usdToNgnRate.toLocaleString()} NGN
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pb-1.5 border-b border-theme-subtle">
                <span className="text-theme-muted">Charged in Naira:</span>
                <span className="font-mono-nums text-theme-primary font-bold">
                  ₦{(fundAmount * usdToNgnRate).toLocaleString()} NGN
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-0.5">
                <span className="font-bold text-theme-primary">Credited to Wallet:</span>
                <span className="text-base font-black font-mono-nums text-profit">
                  +${(fundAmount || 0).toFixed(2)} USD
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs pb-1.5 border-b border-theme-subtle">
                <span className="text-theme-muted">Charged via Flutterwave:</span>
                <span className="font-mono-nums text-theme-primary font-bold">
                  ${(fundAmount || 0).toFixed(2)} USD
                </span>
              </div>
              <div className="flex items-center justify-between text-xs pt-0.5">
                <span className="font-bold text-theme-primary">Credited to Wallet:</span>
                <span className="text-base font-black font-mono-nums text-profit">
                  +${(fundAmount || 0).toFixed(2)} USD
                </span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[10px] text-theme-muted pt-0.5">
          <ShieldCheck className="w-3.5 h-3.5 text-profit" />
          <span>256-bit encrypted checkout powered by Flutterwave</span>
        </div>

        <ModalFooter>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="w-full sm:w-auto"
            isLoading={funding}
            disabled={funding || !fundAmount || fundAmount < 5}
            icon={<CreditCard className="w-3.5 h-3.5" />}
          >
            {fundCurrency === 'NGN'
              ? `Pay ₦${(fundAmount * usdToNgnRate).toLocaleString()}`
              : `Pay $${fundAmount || 0} USD`}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
