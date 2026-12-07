'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Modal, Button } from '@/components/ui';
import { useBuySyncAgent } from '@/lib/queries';
import { useTrading } from '@/context/TradingContext';
import { SyncAgentItem } from '@/types';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Wallet,
  Zap,
} from 'lucide-react';

interface BuySyncAgentModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentPrice: number;
  renewTarget?: SyncAgentItem | null;
  onPurchased?: () => void;
}

export function BuySyncAgentModal({
  isOpen,
  onClose,
  agentPrice,
  renewTarget,
  onPurchased,
}: BuySyncAgentModalProps) {
  const { walletBalance, refreshData } = useTrading();
  const buyMutation = useBuySyncAgent();
  const [errorMsg, setErrorMsg] = useState('');

  const isRenew = Boolean(renewTarget);
  const canAfford = walletBalance >= agentPrice;

  const handleConfirm = async () => {
    setErrorMsg('');
    try {
      await buyMutation.mutateAsync(
        renewTarget
          ? { action: 'RENEW', agentId: renewTarget.id }
          : { action: 'BUY' }
      );
      await refreshData();
      onClose();
      onPurchased?.();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete Sync Agent purchase.'
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setErrorMsg('');
        onClose();
      }}
      size="sm"
      className="text-center"
    >
      <div className="space-y-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center justify-center mx-auto">
          <Bot className="w-6 h-6" />
        </div>

        <div>
          <h3 className="text-xl font-black text-theme-primary">
            {isRenew ? `Renew ${renewTarget?.label}` : 'Deploy a Sync Agent'}
          </h3>
          <p className="text-xs text-theme-muted mt-1.5 max-w-xs mx-auto">
            {isRenew
              ? 'Extend this dedicated cloud MT5 execution worker for another 30 days.'
              : 'Each Sync Agent runs one MT5 account 24/7 on AlphaSync cloud servers to mirror trades automatically.'}
          </p>
        </div>

        <div className="p-4 rounded-xl surface-elevated border border-cyan-500/20 text-left space-y-2.5">
          <div className="flex items-center gap-2 text-xs text-theme-primary font-bold">
            <CheckCircle2 className="w-4 h-4 text-profit shrink-0" />
            <span>1 Dedicated 24/7 Cloud MT5 Worker</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-theme-primary font-bold">
            <CheckCircle2 className="w-4 h-4 text-profit shrink-0" />
            <span>Swappable Anytime Across Your MT5 Accounts</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-theme-primary font-bold">
            <CheckCircle2 className="w-4 h-4 text-profit shrink-0" />
            <span>Independent Risk Controls &amp; Live Equity Sync</span>
          </div>
        </div>

        <div className="rounded-xl border border-theme-subtle bg-[var(--bg-base)] p-3.5 space-y-1.5">
          <div className="flex items-baseline justify-center gap-1">
            <span className="text-3xl font-black text-theme-primary font-mono-nums">
              ${agentPrice.toFixed(2)}
            </span>
            <span className="text-xs text-theme-muted font-bold">/ 30 days</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-theme-muted">
            <Wallet className="w-3.5 h-3.5 text-profit" />
            <span>
              Wallet Balance:{' '}
              <strong className={`font-mono-nums ${canAfford ? 'text-profit' : 'text-loss'}`}>
                ${walletBalance.toFixed(2)}
              </strong>
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl badge-loss text-xs font-semibold flex items-center gap-2 text-left">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setErrorMsg('');
              onClose();
            }}
            className="w-full sm:w-auto"
          >
            Cancel
          </Button>

          {canAfford ? (
            <Button
              type="button"
              variant="cyan"
              leftIcon={<Zap className="w-3.5 h-3.5" />}
              isLoading={buyMutation.isPending}
              onClick={handleConfirm}
              className="w-full sm:w-auto"
            >
              {isRenew
                ? `Renew Agent ($${agentPrice.toFixed(2)})`
                : `Buy Sync Agent ($${agentPrice.toFixed(2)})`}
            </Button>
          ) : (
            <Link href="/wallet" className="w-full sm:w-auto">
              <Button
                type="button"
                variant="primary"
                leftIcon={<Wallet className="w-3.5 h-3.5" />}
                className="w-full"
              >
                Fund Wallet First
              </Button>
            </Link>
          )}
        </div>
      </div>
    </Modal>
  );
}
