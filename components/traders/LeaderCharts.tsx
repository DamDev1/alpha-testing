'use client';

import React from 'react';
import { motion } from 'framer-motion';
import {
  GrowthSeriesResult,
  MonthlyReturnsResult,
  PairBreakdownResult,
  ProfileTimeframe,
  RiskBreakdownResult,
} from './leaderAnalytics';

const TIMEFRAMES: ProfileTimeframe[] = ['1M', '3M', '6M', 'ALL'];

function buildSvgCurve(values: number[], width: number, height: number) {
  const padTop = 14;
  const padBottom = 14;
  const usableH = height - padTop - padBottom;

  const pts = values.length >= 2 ? values : [0, values[0] ?? 0];
  const minVal = Math.min(...pts, 0);
  const maxVal = Math.max(...pts, 0);
  const span = maxVal - minVal;

  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * width;
    const norm = span > 0.001 ? (v - minVal) / span : 0.45;
    const y = padTop + (1 - norm) * usableH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x} ${height} L 0 ${height} Z`;

  return { linePath, areaPath, endX: last.x, endY: last.y, minVal, maxVal };
}

export function MobileGrowthHeroCard({
  series,
  timeframe,
  onTimeframeChange,
}: {
  series: GrowthSeriesResult;
  timeframe: ProfileTimeframe;
  onTimeframeChange: (tf: ProfileTimeframe) => void;
}) {
  const { linePath, areaPath, endX, endY } = buildSvgCurve(series.values, 340, 108);
  const isPositive = series.headlineReturnPercent >= 0;

  return (
    <div className="rounded-3xl bg-[#0B5B37] p-5 text-white shadow-sm">
      <p className="text-xs font-semibold text-white/80">
        Return, {series.periodLabel}
      </p>
      <p className="mt-1 font-display font-mono-nums text-4xl font-extrabold tracking-tight text-white">
        {isPositive
          ? `+${series.headlineReturnPercent.toFixed(1)}%`
          : `${series.headlineReturnPercent.toFixed(1)}%`}
      </p>

      {/* Yellow Growth Line */}
      <div className="mt-4">
        <svg
          viewBox="0 0 340 108"
          className="h-28 w-full overflow-visible"
          role="img"
          aria-label="Account growth chart"
        >
          <defs>
            <linearGradient id="mobileLeaderArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F7C948" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#F7C948" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[22, 54, 86].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="340"
              y2={y}
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1"
            />
          ))}

          <path d={areaPath} fill="url(#mobileLeaderArea)" />
          <motion.path
            key={`${timeframe}-${linePath}`}
            d={linePath}
            fill="none"
            stroke="#F7C948"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
          <circle cx={endX} cy={endY} r="5" fill="#F7C948" />
        </svg>
      </div>

      {/* Timeframe Pill Switcher */}
      <div className="mt-3 grid grid-cols-4 rounded-full bg-[#08462A] p-1">
        {TIMEFRAMES.map((tf) => {
          const active = tf === timeframe;
          const label = tf === 'ALL' ? 'All' : tf;
          return (
            <button
              key={tf}
              type="button"
              onClick={() => onTimeframeChange(tf)}
              className={`relative rounded-full py-2 text-xs font-extrabold transition-colors cursor-pointer ${
                active ? 'text-[#111614]' : 'text-white/80 hover:text-white'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-leader-tf-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[#FAF7F0]"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DesktopGrowthCard({
  series,
  timeframe,
  onTimeframeChange,
}: {
  series: GrowthSeriesResult;
  timeframe: ProfileTimeframe;
  onTimeframeChange: (tf: ProfileTimeframe) => void;
}) {
  const { linePath, areaPath, endX, endY, minVal, maxVal } = buildSvgCurve(
    series.values,
    760,
    180
  );
  const midVal = (maxVal + minVal) / 2;

  const formatY = (val: number) => `${val > 0 ? '+' : ''}${val.toFixed(0)}%`;

  return (
    <section className="hidden rounded-3xl border border-[#E7E1D3] bg-white p-6 shadow-xs md:block">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#111614]">Account growth</h2>
          <p className="mt-0.5 text-xs text-[#6B726D]">
            How much their account grew over time
          </p>
        </div>

        <div className="inline-flex rounded-full bg-[#EFEAD8] p-1">
          {TIMEFRAMES.map((tf) => {
            const active = tf === timeframe;
            const label = tf === 'ALL' ? 'All' : tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => onTimeframeChange(tf)}
                className={`relative rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-[#4F5852] hover:text-[#111614]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-leader-tf-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#0B5B37]"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex items-stretch gap-3">
        {/* Y-Axis Labels */}
        <div className="flex flex-col justify-between py-2 text-right font-mono-nums text-[11px] font-medium text-[#7A827D]">
          <span>{formatY(maxVal)}</span>
          <span>{formatY(midVal)}</span>
          <span>{formatY(minVal)}</span>
        </div>

        <div className="flex-1">
          <svg
            viewBox="0 0 760 180"
            className="h-48 w-full overflow-visible"
            role="img"
            aria-label="Account growth curve"
          >
            <defs>
              <linearGradient id="desktopLeaderArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0B5B37" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#0B5B37" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[16, 90, 164].map((y) => (
              <line
                key={y}
                x1="0"
                y1={y}
                x2="760"
                y2={y}
                stroke="#EFEAE0"
                strokeWidth="1"
              />
            ))}

            <path d={areaPath} fill="url(#desktopLeaderArea)" />
            <motion.path
              key={`${timeframe}-${linePath}`}
              d={linePath}
              fill="none"
              stroke="#0B5B37"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            />
            <circle cx={endX} cy={endY} r="6" fill="#F7C948" stroke="#0B5B37" strokeWidth="2.5" />
          </svg>

          <div className="mt-2 flex items-center justify-between font-mono-nums text-[11px] text-[#7A827D]">
            {series.axisLabels.map((lbl, i) => (
              <span key={i}>{lbl}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function MonthlyReturnCard({ data }: { data: MonthlyReturnsResult }) {
  const maxAbs = Math.max(
    1,
    ...data.bars.map((b) => Math.abs(b.returnPercent))
  );

  return (
    <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
      <h2 className="text-lg font-extrabold text-[#111614]">Return each month</h2>
      <p className="mt-0.5 text-xs text-[#6B726D]">
        {data.bars.length > 0
          ? `${data.upMonths} up ${data.upMonths === 1 ? 'month' : 'months'}, ${data.downMonths} down ${data.downMonths === 1 ? 'month' : 'months'}`
          : 'Monthly return bars appear as trades close'}
      </p>

      {data.bars.length > 0 ? (
        <div className="mt-6">
          <div className="relative flex h-44 items-end justify-between gap-2.5 border-b border-[#E7E1D3] pb-1 sm:gap-4">
            {data.bars.map((bar, idx) => {
              const isPos = bar.returnPercent >= 0;
              const heightPct = Math.max(12, Math.round((Math.abs(bar.returnPercent) / maxAbs) * 78));
              const barColor = !isPos
                ? 'bg-[#C93B2B]'
                : bar.isLatest
                  ? 'bg-[#0B5B37]'
                  : 'bg-[#739F89]';

              return (
                <div
                  key={bar.key}
                  className="flex h-full flex-1 flex-col items-center justify-end"
                >
                  <span
                    className={`mb-1.5 font-mono-nums text-[11px] font-extrabold ${
                      isPos ? 'text-[#111614]' : 'text-[#C93B2B]'
                    }`}
                  >
                    {isPos
                      ? `+${bar.returnPercent.toFixed(1)}`
                      : bar.returnPercent.toFixed(1)}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`w-full max-w-[44px] rounded-t-xl ${barColor}`}
                  />
                </div>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2.5 sm:gap-4">
            {data.bars.map((bar) => (
              <span
                key={bar.key}
                className="flex-1 truncate text-center text-[11px] font-semibold text-[#6B726D]"
              >
                {bar.label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-5 rounded-2xl bg-[#FAF7F0] px-4 py-8 text-center text-xs text-[#6B726D]">
          Not enough closed trades yet to plot monthly bars.
        </div>
      )}
    </section>
  );
}

export function RiskProfileCard({
  risk,
  totalTrades,
}: {
  risk: RiskBreakdownResult;
  totalTrades: number;
}) {
  const barWidth = Math.min(100, Math.max(4, (risk.biggestDropPercent / 30) * 100));
  const barColor =
    risk.riskLevel === 'low'
      ? 'bg-[#0B5B37]'
      : risk.riskLevel === 'medium'
        ? 'bg-[#F7C948]'
        : 'bg-[#C93B2B]';

  return (
    <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
      <h2 className="text-lg font-extrabold text-[#111614]">How risky is it?</h2>
      <p className="mt-0.5 text-xs text-[#6B726D]">
        Lower drawdown means a smoother ride
      </p>

      <div className="mt-5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#5F6862]">Drawdown</span>
          <span className="font-mono-nums text-sm font-extrabold text-[#111614]">
            {risk.biggestDropPercent.toFixed(1)}%
          </span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEAD8]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${barWidth}%` }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className={`h-full rounded-full ${barColor}`}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between font-mono-nums text-[10.5px] text-[#7A827D]">
          <span>0%</span>
          <span>30% limit</span>
        </div>
      </div>

      <dl className="mt-5 divide-y divide-[#F1ECE1] text-xs">
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-[#6B726D]">Best day</dt>
          <dd className="font-mono-nums font-extrabold text-[#0B5B37]">
            {risk.bestDayPercent !== null
              ? `${risk.bestDayPercent >= 0 ? '+' : ''}${risk.bestDayPercent.toFixed(1)}%`
              : '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-[#6B726D]">Worst day</dt>
          <dd className="font-mono-nums font-extrabold text-[#C93B2B]">
            {risk.worstDayPercent !== null
              ? `${risk.worstDayPercent >= 0 ? '+' : ''}${risk.worstDayPercent.toFixed(1)}%`
              : '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-[#6B726D]">Most losses in a row</dt>
          <dd className="font-mono-nums font-extrabold text-[#111614]">
            {risk.maxConsecutiveLosses}{' '}
            {risk.maxConsecutiveLosses === 1 ? 'trade' : 'trades'}
          </dd>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <dt className="text-[#6B726D]">Total closed trades</dt>
          <dd className="font-mono-nums font-extrabold text-[#111614]">
            {totalTrades}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function PairsTradedCard({ data }: { data: PairBreakdownResult }) {
  return (
    <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
      <h2 className="text-lg font-extrabold text-[#111614]">What they trade</h2>
      <p className="mt-0.5 text-xs text-[#6B726D]">Share of all recorded trades</p>

      {data.pairs.length > 0 ? (
        <>
          <div className="mt-5 space-y-3.5">
            {data.pairs.map((pair, idx) => (
              <div key={pair.symbol} className="flex items-center gap-3">
                <span className="w-20 shrink-0 truncate font-mono-nums text-xs font-extrabold text-[#111614]">
                  {pair.symbol}
                </span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#EFEAD8]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(6, pair.sharePercent)}%` }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.05,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="h-full rounded-full bg-[#F7C948]"
                  />
                </div>
                <span className="w-10 shrink-0 text-right font-mono-nums text-xs font-extrabold text-[#111614]">
                  {pair.sharePercent}%
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-[#F1ECE1] pt-4">
            <div className="flex items-center justify-between font-mono-nums text-xs font-bold">
              <span className="text-[#0B5B37]">Buy {data.buyPercent}%</span>
              <span className="text-[#6B726D]">Sell {data.sellPercent}%</span>
            </div>
            <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-[#E5DFD1]">
              <div
                style={{ width: `${data.buyPercent}%` }}
                className="h-full bg-[#0B5B37] transition-all"
              />
            </div>
          </div>
        </>
      ) : (
        <div className="mt-5 rounded-2xl bg-[#FAF7F0] px-4 py-8 text-center text-xs text-[#6B726D]">
          Instrument breakdown will appear once trades are recorded on MT5.
        </div>
      )}
    </section>
  );
}
