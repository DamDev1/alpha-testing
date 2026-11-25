/**
 * Shared rounding & trade profit calculation helpers across copier trade history
 * and leaderboard aggregations.
 */

export interface TradeProfitInput {
  profit?: number | null;
  realizedProfit?: number | null;
  openPrice?: number | null;
  closePrice?: number | null;
  lots?: number | null;
  type?: 'BUY' | 'SELL' | string;
  symbol?: string | null;
}

export function round2(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(2)) : 0;
}

export function round1(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(1)) : 0;
}

/**
 * Extracts explicit broker P&L from a closed trade record or computes a safe
 * contract-size fallback when price/lots are valid.
 */
export function computeTradeProfit(log: TradeProfitInput): number {
  if (log.profit !== undefined && log.profit !== null && !Number.isNaN(Number(log.profit))) {
    return round2(Number(log.profit));
  }
  if (
    log.realizedProfit !== undefined &&
    log.realizedProfit !== null &&
    !Number.isNaN(Number(log.realizedProfit))
  ) {
    return round2(Number(log.realizedProfit));
  }

  const openP = Number(log.openPrice);
  const closeP = Number(log.closePrice);
  const lots = Number(log.lots) || 0;
  // Never compute delta if openPrice or closePrice is zero/invalid.
  if (!openP || openP <= 0 || !closeP || closeP <= 0 || !lots || lots <= 0) {
    return 0;
  }

  const dir = log.type === 'BUY' ? 1 : -1;
  const sym = String(log.symbol || '').toUpperCase();

  // Crypto (BTC, ETH, etc.): 1 lot = 1 coin
  if (
    sym.includes('BTC') ||
    sym.includes('ETH') ||
    sym.includes('SOL') ||
    sym.includes('USDT') ||
    sym.includes('CRYPTO')
  ) {
    return round2((closeP - openP) * dir * lots);
  }

  // Standard Forex (EURUSD, GBPUSD, etc.): 1 lot = 100,000 units
  if (
    sym.includes('EUR') ||
    sym.includes('GBP') ||
    sym.includes('AUD') ||
    sym.includes('NZD') ||
    sym.includes('USD') ||
    sym.includes('JPY') ||
    sym.includes('CAD') ||
    sym.includes('CHF')
  ) {
    return round2((closeP - openP) * dir * lots * 100000);
  }

  // Gold / Metals (XAUUSD): 1 lot = 100 oz
  if (sym.includes('XAU') || sym.includes('GOLD')) {
    return round2((closeP - openP) * dir * lots * 100);
  }

  return round2((closeP - openP) * dir * lots);
}
