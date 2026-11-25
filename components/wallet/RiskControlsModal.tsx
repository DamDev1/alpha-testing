'use client';

import React from 'react';
import { Button, Input, Modal, ModalFooter } from '@/components/ui';
import { LotSizingMode, Subscription } from '@/types';
import { CheckCircle2, Percent, Sliders } from 'lucide-react';

interface RiskControlsModalProps {
  subscription: Subscription | null;
  onClose: () => void;
  editMode: LotSizingMode;
  onEditModeChange: (mode: LotSizingMode) => void;
  editMultiplier: number;
  onEditMultiplierChange: (val: number) => void;
  editFixedLot: number;
  onEditFixedLotChange: (val: number) => void;
  editEquityStop: number;
  onEditEquityStopChange: (val: number) => void;
  editMaxTrades: number;
  onEditMaxTradesChange: (val: number) => void;
  saveSuccess: boolean;
  onSave: () => void;
}

export function RiskControlsModal({
  subscription,
  onClose,
  editMode,
  onEditModeChange,
  editMultiplier,
  onEditMultiplierChange,
  editFixedLot,
  onEditFixedLotChange,
  editEquityStop,
  onEditEquityStopChange,
  editMaxTrades,
  onEditMaxTradesChange,
  saveSuccess,
  onSave,
}: RiskControlsModalProps) {
  return (
    <Modal
      isOpen={!!subscription}
      onClose={onClose}
      title="Configure Copier Risk"
      description={
        subscription
          ? `Customizing execution rules for ${subscription.traderName} (${subscription.strategyTitle})`
          : undefined
      }
    >
      <div className="space-y-4 py-2">
        <div className="space-y-2">
          <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted block">
            Lot Sizing Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onEditModeChange('PROPORTIONAL')}
              className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                editMode === 'PROPORTIONAL'
                  ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                  : 'border-theme-subtle surface-elevated text-theme-muted'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-profit mb-1">
                <Percent className="w-3.5 h-3.5" />
                Proportional (Recommended)
              </div>
              <p className="text-[11px] text-theme-muted leading-relaxed">
                Auto-scales lot size based on your balance relative to the master trader.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onEditModeChange('FIXED')}
              className={`p-3 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                editMode === 'FIXED'
                  ? 'border-profit bg-profit/10 text-theme-primary font-bold shadow-sm'
                  : 'border-theme-subtle surface-elevated text-theme-muted'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-cyan mb-1">
                <Sliders className="w-3.5 h-3.5" />
                Fixed Lot Size
              </div>
              <p className="text-[11px] text-theme-muted leading-relaxed">
                Copies all mirrored trades at a fixed lot volume regardless of master size.
              </p>
            </button>
          </div>
        </div>

        {editMode === 'PROPORTIONAL' ? (
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label className="text-[11px] uppercase tracking-wider font-semibold text-theme-muted">
                Lot Multiplier
              </label>
              <span className="font-mono-nums font-black text-profit">{editMultiplier}x</span>
            </div>
            <input
              type="range"
              min="0.25"
              max="3.0"
              step="0.25"
              value={editMultiplier}
              onChange={(e) => onEditMultiplierChange(parseFloat(e.target.value))}
              className="w-full accent-[var(--profit)]"
            />
            <div className="flex justify-between text-[10px] text-theme-muted font-mono-nums">
              <span>0.25x (Safe)</span>
              <span>1.0x (Standard)</span>
              <span>3.0x (Aggressive)</span>
            </div>
          </div>
        ) : (
          <Input
            label="Fixed Volume (Lots)"
            type="number"
            step="0.01"
            min="0.01"
            max="10.0"
            value={editFixedLot}
            onChange={(e) => onEditFixedLotChange(parseFloat(e.target.value) || 0.01)}
          />
        )}

        <Input
          label="Emergency Equity Floor ($)"
          helperText="Halts copying if account equity drops below"
          type="number"
          step="50"
          min="0"
          value={editEquityStop}
          onChange={(e) => onEditEquityStopChange(parseFloat(e.target.value) || 0)}
        />

        <Input
          label="Maximum Simultaneous Open Trades"
          helperText={`${editMaxTrades} Trades max`}
          type="number"
          min="1"
          max="20"
          value={editMaxTrades}
          onChange={(e) => onEditMaxTradesChange(parseInt(e.target.value, 10) || 1)}
        />
      </div>

      <ModalFooter>
        <Button variant="secondary" size="sm" className="w-full sm:w-auto" onClick={onClose}>
          Cancel
        </Button>
        <Button
          size="sm"
          className="w-full sm:w-auto"
          onClick={onSave}
          leftIcon={saveSuccess ? <CheckCircle2 className="w-3.5 h-3.5" /> : undefined}
        >
          {saveSuccess ? 'Saved!' : 'Save Risk Controls'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
