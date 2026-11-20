'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { Button, Card, Badge } from '@/components/ui';
import {
  Activity,
  ArrowUpRight,
  ArrowDownRight,
  X,
  AlertOctagon,
} from 'lucide-react';

export default function MyTrades() {
  const { openPositions, closePosition, panicLiquidateAll } = useTrading();

  const totalFloating = openPositions.reduce((acc, p) => acc + p.floatingProfit, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
            Live Copied Trades
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Open trades copied automatically from the traders you follow.
          </p>
        </div>

        {openPositions.length > 0 && (
          <Button
            variant="danger"
            size="sm"
            onClick={panicLiquidateAll}
            icon={<AlertOctagon className="w-4 h-4" />}
            className="w-full sm:w-auto"
          >
            Close All Positions
          </Button>
        )}
      </div>

      {/* Floating Summary Bar */}
      <Card padding="none" className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase font-semibold text-theme-muted block">
            Net Floating Profit / Loss
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span
              className={`text-2xl sm:text-3xl font-black font-mono-nums ${
                totalFloating >= 0 ? 'text-profit' : 'text-loss'
              }`}
            >
              {totalFloating >= 0 ? `+$${totalFloating.toFixed(2)}` : `-$${Math.abs(totalFloating).toFixed(2)}`}
            </span>
            <span className="text-xs text-theme-muted">USD</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex w-full sm:w-auto items-center gap-2.5 sm:gap-4 text-xs">
          <div className="surface-elevated px-3.5 sm:px-4 py-2 rounded-xl">
            <span className="text-theme-muted block text-[10px] uppercase font-semibold">
              Open Orders
            </span>
            <span className="text-base font-bold font-mono-nums text-theme-primary">
              {openPositions.length}
            </span>
          </div>
          <div className="surface-elevated px-3.5 sm:px-4 py-2 rounded-xl flex flex-col gap-0.5">
            <span className="text-theme-muted block text-[10px] uppercase font-semibold">
              Copying Status
            </span>
            <Badge variant="profit" pulse size="sm">
              Connected
            </Badge>
          </div>
        </div>
      </Card>

      {/* Positions Table / Cards */}
      {openPositions.length > 0 ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3">
            {openPositions.map((pos) => {
              const isProfit = pos.floatingProfit >= 0;
              return (
                <Card
                  key={pos.id}
                  hoverable
                  padding="none"
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4"
                >
                  {/* Symbol & Direction */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 font-black text-xs ${
                        pos.type === 'BUY'
                          ? 'badge-profit text-profit'
                          : 'badge-loss text-loss'
                      }`}
                    >
                      {pos.type === 'BUY' ? (
                        <ArrowUpRight className="w-5 h-5" />
                      ) : (
                        <ArrowDownRight className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-black font-mono-nums text-theme-primary">
                          {pos.symbol}
                        </span>
                        <Badge
                          variant={pos.type === 'BUY' ? 'profit' : 'loss'}
                          size="sm"
                        >
                          {pos.type}
                        </Badge>
                        <span className="text-xs text-theme-muted font-mono-nums">
                          {pos.lots} Lots
                        </span>
                      </div>
                      <span className="text-xs text-theme-muted block mt-0.5 truncate">
                        Copied from <span className="text-theme-secondary font-medium">{pos.traderName}</span>
                      </span>
                    </div>
                  </div>

                  {/* Price Info */}
                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-4 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                        Open Price
                      </span>
                      <span className="font-bold font-mono-nums text-theme-primary">
                        {pos.openPrice.toFixed(2)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                        Current Price
                      </span>
                      <span className="font-bold font-mono-nums text-theme-primary">
                        {pos.currentPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Profit + Action */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-5 pt-3 sm:pt-0 border-t sm:border-t-0 border-theme-subtle">
                    <div className="text-left sm:text-right">
                      <span
                        className={`text-lg font-black font-mono-nums block leading-tight ${
                          isProfit ? 'text-profit' : 'text-loss'
                        }`}
                      >
                        {isProfit ? `+$${pos.floatingProfit.toFixed(2)}` : `-$${Math.abs(pos.floatingProfit).toFixed(2)}`}
                      </span>
                      <span className="text-[10px] text-theme-muted font-mono-nums block">
                        Floating P/L
                      </span>
                    </div>

                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => closePosition(pos.id)}
                      icon={<X className="w-4 h-4" />}
                      className="hover:text-loss text-theme-muted"
                      title="Manually close trade"
                    >
                      <span className="hidden sm:inline">Close</span>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <Card className="text-center py-20">
          <div className="w-12 h-12 rounded-2xl surface-elevated flex items-center justify-center mx-auto mb-3">
            <Activity className="w-6 h-6 text-theme-muted" />
          </div>
          <h3 className="text-base font-bold text-theme-primary">No open trades</h3>
          <p className="text-xs text-theme-muted mt-1 max-w-md mx-auto">
            When the master traders you subscribe to open positions in their MT5 terminal, they will automatically execute and display right here.
          </p>
        </Card>
      )}
    </div>
  );
}
