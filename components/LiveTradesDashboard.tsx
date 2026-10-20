'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { 
  Zap, 
  Activity, 
  Clock, 
  PowerOff, 
  Server, 
  AlertTriangle
} from 'lucide-react';

export default function LiveTradesDashboard() {
  const { 
    subscriptions, 
    openPositions, 
    closePosition, 
    panicLiquidateAll, 
    simulateOptionACutOff 
  } = useTrading();

  const activeSub = subscriptions.find((s) => s.status === 'ACTIVE');
  const totalFloating = openPositions.reduce((sum, p) => sum + p.floatingProfit, 0);

  return (
    <div className="space-y-6 pb-20 md:pb-12 max-w-7xl mx-auto">
      
      {/* Status Bar */}
      <div className="p-4 sm:p-5 rounded-2xl surface-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono-nums text-xs font-bold ${
            activeSub 
              ? 'badge-profit' 
              : 'surface-elevated text-theme-muted'
          }`}>
            <Activity className="w-4 h-4" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold text-theme-primary">
                Live Copier Engine
              </h2>
              <span className={`text-[9px] font-mono-nums font-bold uppercase px-2 py-0.5 rounded-full ${
                activeSub
                  ? 'badge-profit'
                  : 'surface-elevated text-theme-muted'
              }`}>
                {activeSub ? 'Active & Syncing' : 'No Active Session'}
              </span>
            </div>
            <p className="text-[11px] text-theme-muted font-mono-nums mt-0.5">
              {activeSub 
                ? `${activeSub.mt5Server} (#${activeSub.mt5Login}) • Volume: ${activeSub.lotSize} Lots`
                : 'Subscribe to a strategy on the marketplace to activate automated MT5 mirroring.'}
            </p>
          </div>
        </div>

        {/* Operational Controls using globals.css tokens */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {activeSub && (
            <button
              onClick={() => simulateOptionACutOff(activeSub.id)}
              className="flex-1 sm:flex-initial px-3 py-2 rounded-xl badge-warning text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              title="Simulates 30-day expiration: Option A closes all open positions immediately at market price."
            >
              <Clock className="w-3.5 h-3.5" />
              Test Option A (Cut-Off)
            </button>
          )}

          {openPositions.length > 0 && (
            <button
              onClick={panicLiquidateAll}
              className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl badge-loss text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PowerOff className="w-3.5 h-3.5" />
              Panic: Close All
            </button>
          )}
        </div>

      </div>

      {/* Numerical Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl surface-card">
          <span className="text-[11px] text-theme-muted font-semibold block">Total Floating P/L</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`text-2xl font-bold font-mono-nums ${
              totalFloating >= 0 ? 'text-profit' : 'text-loss'
            }`}>
              {totalFloating >= 0 ? `+$${totalFloating.toFixed(2)}` : `-$${Math.abs(totalFloating).toFixed(2)}`}
            </span>
            <span className="text-xs text-theme-muted font-mono-nums">USD</span>
          </div>
        </div>

        <div className="p-4 rounded-xl surface-card">
          <span className="text-[11px] text-theme-muted font-semibold block">Active Strategy</span>
          <span className="text-base font-bold text-theme-primary mt-1 block truncate">
            {activeSub ? activeSub.strategyTitle : 'None'}
          </span>
          <span className="text-[10px] text-theme-muted font-mono-nums mt-0.5 block">
            {activeSub ? `Renews on ${activeSub.expiryDate}` : 'Flutterwave inactive'}
          </span>
        </div>

        <div className="p-4 rounded-xl surface-card">
          <span className="text-[11px] text-theme-muted font-semibold block">Your Custom Lot Size</span>
          <span className="text-base font-bold font-mono-nums text-theme-primary mt-1 block">
            {activeSub ? `${activeSub.lotSize} Lots` : '0.00'}
          </span>
          <span className="text-[10px] text-theme-muted font-mono-nums mt-0.5 block">
            Fixed volume rule applied
          </span>
        </div>
      </div>

      {/* Real MT5 Table View */}
      <div className="p-5 rounded-2xl surface-card space-y-4">
        
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-theme-muted">
            Open Copied Positions ({openPositions.length})
          </h3>
          <span className="text-[11px] text-theme-muted font-mono-nums">
            MetaApi Sync: Real-Time
          </span>
        </div>

        {openPositions.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-theme-subtle rounded-xl">
            <Server className="w-7 h-7 text-theme-muted mx-auto mb-2" />
            <p className="text-xs font-semibold text-theme-primary">
              No active trades executing on your MT5 terminal
            </p>
            <p className="text-[11px] text-theme-muted mt-0.5">
              When your subscribed master trader places an order, it will appear here immediately at your custom lot size.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-nums">
              <thead>
                <tr className="border-b border-theme-subtle text-theme-muted uppercase text-[10px]">
                  <th className="pb-2.5">Symbol</th>
                  <th className="pb-2.5">Type</th>
                  <th className="pb-2.5">Lots</th>
                  <th className="pb-2.5">Open Price</th>
                  <th className="pb-2.5">Current</th>
                  <th className="pb-2.5">Floating P/L</th>
                  <th className="pb-2.5">Strategy</th>
                  <th className="pb-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y border-theme-subtle">
                {openPositions.map((pos) => (
                  <tr key={pos.id} className="hover:bg-[var(--bg-elevated)]/50 transition-colors">
                    <td className="py-3 font-bold text-theme-primary">{pos.symbol}</td>
                    <td className="py-3">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        pos.type === 'BUY'
                          ? 'badge-profit'
                          : 'badge-loss'
                      }`}>
                        {pos.type}
                      </span>
                    </td>
                    <td className="py-3 text-theme-secondary">{pos.lots}</td>
                    <td className="py-3 text-theme-muted">{pos.openPrice}</td>
                    <td className="py-3 font-bold text-theme-primary">{pos.currentPrice}</td>
                    <td className="py-3 font-bold">
                      <span className={pos.floatingProfit >= 0 ? 'text-profit' : 'text-loss'}>
                        {pos.floatingProfit >= 0 ? `+$${pos.floatingProfit.toFixed(2)}` : `-$${Math.abs(pos.floatingProfit).toFixed(2)}`}
                      </span>
                    </td>
                    <td className="py-3 text-theme-muted font-sans">{pos.traderName}</td>
                    <td className="py-3 text-right font-sans">
                      <button
                        onClick={() => closePosition(pos.id)}
                        className="px-2.5 py-1 rounded surface-elevated hover:bg-[var(--loss)] hover:text-white text-theme-primary text-[11px] font-semibold transition-colors"
                      >
                        Close
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      </div>

    </div>
  );
}
