'use client';

import React from 'react';
import { useTrading } from '@/context/TradingContext';
import { 
  Zap, 
  Activity, 
  Clock, 
  PowerOff, 
  Server, 
  AlertTriangle,
  ShieldCheck,
  TrendingUp,
  XCircle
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
      <div className="p-4 sm:p-5 rounded-2xl surface-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-theme-subtle shadow-xl">
        
        <div className="flex items-center gap-3.5">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-mono-nums text-xs font-black shadow-md ${
            activeSub 
              ? 'badge-profit glow-profit' 
              : 'surface-elevated text-theme-muted'
          }`}>
            <Activity className="w-5 h-5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-theme-primary tracking-tight">
                Live MT5 Copier Engine
              </h2>
              <span className={`text-[10px] font-mono-nums font-black uppercase px-2 py-0.5 rounded-full ${
                activeSub
                  ? 'badge-profit'
                  : 'surface-elevated text-theme-muted'
              }`}>
                {activeSub ? '🟢 SYNCING LIVE' : 'NO ACTIVE PROVIDER'}
              </span>
            </div>
            <p className="text-xs text-theme-muted font-mono-nums mt-0.5">
              {activeSub 
                ? `${activeSub.mt5Server} (#${activeSub.mt5Login}) • Replicating at ${activeSub.lotSize} Lots`
                : 'Select an audited provider from the leaderboard to begin copying trades in real-time.'}
            </p>
          </div>
        </div>

        {/* Operational Controls using globals.css tokens */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {activeSub && (
            <button
              onClick={() => simulateOptionACutOff(activeSub.id)}
              className="flex-1 sm:flex-initial px-3.5 py-2.5 rounded-xl badge-warning text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs hover:scale-105"
              title="Option A Simulation: Closes all copied trades immediately and unlinks MT5 safely."
            >
              <Clock className="w-3.5 h-3.5" />
              Test Option A Cut-off
            </button>
          )}

          {openPositions.length > 0 && (
            <button
              onClick={panicLiquidateAll}
              className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl badge-loss text-xs font-black transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer hover:scale-105"
            >
              <PowerOff className="w-3.5 h-3.5" />
              Panic: Close All
            </button>
          )}
        </div>

      </div>

      {/* Numerical Metrics Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl surface-card border border-theme-subtle shadow-md">
          <span className="text-[10px] text-theme-muted font-extrabold uppercase block tracking-wider">
            Total Floating P/L
          </span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className={`text-2xl sm:text-3xl font-black font-mono-nums ${
              totalFloating >= 0 ? 'text-profit' : 'text-loss'
            }`}>
              {totalFloating >= 0 ? `+$${totalFloating.toFixed(2)}` : `-$${Math.abs(totalFloating).toFixed(2)}`}
            </span>
            <span className="text-xs text-theme-muted font-mono-nums">USD</span>
          </div>
          <span className="text-[10px] text-theme-muted font-mono-nums mt-0.5 block">
            Sub-20ms MT5 execution
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl surface-card border border-theme-subtle shadow-md">
          <span className="text-[10px] text-theme-muted font-extrabold uppercase block tracking-wider">
            Subscribed Strategy
          </span>
          <span className="text-base sm:text-lg font-black text-theme-primary mt-1 block truncate">
            {activeSub ? activeSub.strategyTitle : 'None Selected'}
          </span>
          <span className="text-[10px] text-theme-muted font-mono-nums mt-0.5 block">
            {activeSub ? `Renews on ${activeSub.expiryDate}` : 'Flutterwave Sandbox Active'}
          </span>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl surface-card border border-theme-subtle shadow-md">
          <span className="text-[10px] text-theme-muted font-extrabold uppercase block tracking-wider">
            Your Fixed Lot Rule
          </span>
          <span className="text-2xl sm:text-3xl font-black font-mono-nums text-theme-primary mt-1 block">
            {activeSub ? `${activeSub.lotSize} Lots` : '0.00'}
          </span>
          <span className="text-[10px] text-profit font-semibold block mt-0.5">
            Strict risk control applied
          </span>
        </div>
      </div>

      {/* Real MT5 Table View */}
      <div className="p-5 sm:p-6 rounded-2xl surface-card border border-theme-subtle shadow-xl space-y-4">
        
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-theme-muted">
            Open Copied Positions ({openPositions.length})
          </h3>
          <span className="text-xs text-profit font-mono-nums font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-profit animate-ping" />
            MetaApi Sync: 14ms
          </span>
        </div>

        {openPositions.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-theme-subtle rounded-2xl surface-elevated/40">
            <Server className="w-8 h-8 text-theme-muted mx-auto mb-2" />
            <p className="text-sm font-extrabold text-theme-primary">
              No active trades executing on your MT5 terminal
            </p>
            <p className="text-xs text-theme-muted mt-1 max-w-sm mx-auto">
              When your subscribed master trader opens a position, it will replicate instantly to your account with your configured lot size.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono-nums">
              <thead className="surface-elevated border-b border-theme-subtle text-[10px] uppercase font-bold text-theme-muted">
                <tr>
                  <th className="py-3 px-3">Symbol</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Lots</th>
                  <th className="py-3 px-3">Open Price</th>
                  <th className="py-3 px-3">Current</th>
                  <th className="py-3 px-3">Floating P/L</th>
                  <th className="py-3 px-3">Provider</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-subtle">
                {openPositions.map((pos) => (
                  <tr key={pos.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="py-3 px-3 font-extrabold text-theme-primary">{pos.symbol}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-black ${
                        pos.type === 'BUY'
                          ? 'badge-profit'
                          : 'badge-loss'
                      }`}>
                        {pos.type}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-theme-secondary font-bold">{pos.lots}</td>
                    <td className="py-3 px-3 text-theme-muted">{pos.openPrice}</td>
                    <td className="py-3 px-3 font-bold text-theme-primary">{pos.currentPrice}</td>
                    <td className="py-3 px-3 font-black">
                      <span className={pos.floatingProfit >= 0 ? 'text-profit' : 'text-loss'}>
                        {pos.floatingProfit >= 0 ? `+$${pos.floatingProfit.toFixed(2)}` : `-$${Math.abs(pos.floatingProfit).toFixed(2)}`}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-theme-muted font-sans font-semibold">{pos.traderName}</td>
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => closePosition(pos.id)}
                        className="px-3 py-1.5 rounded-xl surface-elevated border border-theme-subtle hover:bg-[var(--loss)] hover:text-white text-theme-primary text-xs font-bold transition-all cursor-pointer"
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
