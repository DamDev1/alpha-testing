import { execFile } from 'child_process';
import path from 'path';
import { AuditScorecard, ClosedTrade } from '@/types';

export interface MT5VerificationResult {
  success: boolean;
  error?: string;
  isDemo?: boolean;
  isLiveAccount?: boolean;
  brokerServer?: string;
  login?: number;
  currency?: string;
  balance?: number;
  equity?: number;
  profit?: number;
  leverage?: number;
  winRatePercent?: number;
  gainPercent?: number;
  drawdownPercent?: number;
  totalTrades?: number;
  closedTradesCount?: number;
  netProfit?: number;
  winsCount?: number;
  lossesCount?: number;
  lastTrade?: ClosedTrade;
  recentTrades?: ClosedTrade[];
  auditScorecard?: AuditScorecard;
  defaultSymbol?: string;
}

export interface MT5OwnershipChallengeResult {
  success: boolean;
  error?: string;
  isDemo?: boolean;
  marketClosed?: boolean;
  symbol?: string;
  orderType?: 'BUY_LIMIT';
  volume?: number;
  targetPrice?: number;
  digits?: number;
  otpDigits?: string;
  currentBid?: number;
  brokerChallengeTime?: number;
}

export interface MT5OwnershipVerifyResult {
  success: boolean;
  verified?: boolean;
  error?: string;
  isDemo?: boolean;
  orderTicket?: number;
  balance?: number;
  equity?: number;
  brokerServer?: string;
  login?: number;
  brokerNow?: number;
}

async function callWorkerPost<T>(
  endpointPath: string,
  payload: Record<string, unknown>,
  timeoutMs: number = 14000
): Promise<{ ok: boolean; status: number; data: T | null; networkError?: string }> {
  const workerUrl = (process.env.MT5_WORKER_URL || 'http://127.0.0.1:8009').replace(/\/$/, '');
  const workerKey = process.env.WORKER_API_KEY;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${workerUrl}${endpointPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(workerKey ? { Authorization: `Bearer ${workerKey}` } : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const data = (await res.json().catch(() => null)) as T | null;
    return { ok: res.ok, status: res.status, data };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 0,
      data: null,
      networkError: err instanceof Error ? err.message : 'Unable to reach MT5 Worker',
    };
  }
}

/**
 * Attempts real live connection to an MT5 broker via the MT5 VPS Worker
 * or local Python runner fallback. Rejects Demo/Contest accounts immediately.
 */
export async function verifyRealMT5Credentials(
  server: string,
  login: string,
  password: string,
  options?: { sinceUnix?: number; baselineBalance?: number }
): Promise<MT5VerificationResult> {
  const workerUrl = process.env.MT5_WORKER_URL;
  const payload: Record<string, unknown> = {
    server: server.trim(),
    login: String(login).trim(),
    password: String(password).trim(),
    ...(options?.sinceUnix !== undefined ? { sinceUnix: options.sinceUnix } : {}),
    ...(options?.baselineBalance !== undefined ? { baselineBalance: options.baselineBalance } : {}),
  };

  // 1. Try MT5 Worker HTTP API first if configured (or default local worker)
  if (workerUrl && workerUrl.trim().length > 0) {
    const res = await callWorkerPost<MT5VerificationResult>('/api/verify', payload, 45000);
    if (res.ok && res.data) {
      return res.data;
    }
    if (res.data?.error) {
      return res.data;
    }
    // Never fall back to spawning local `python` when a remote MT5_WORKER_URL is configured
    // (especially on Vercel/Linux where local Windows MetaTrader5 Python does not exist).
    const isRemote = !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(workerUrl.trim());
    if (isRemote || process.env.VERCEL) {
      return {
        success: false,
        error: `MT5 verification service unreachable or timed out (${res.networkError || `HTTP ${res.status}`}). Please try again in a moment.`,
      };
    }
    console.warn('Local MT5 Worker verification call failed, falling back to local runner if available:', res.networkError);
  }

  // 2. Local Python runner fallback (for local Windows development)
  return new Promise((resolve) => {
    const scriptPath = path.join(process.cwd(), 'scripts', 'mt5_fetcher.py');
    execFile(
      'python',
      [scriptPath, server.trim(), String(login).trim(), String(password).trim()],
      { timeout: 14000 },
      (error, stdout, stderr) => {
        if (error) {
          resolve({
            success: false,
            error:
              stderr?.trim() ||
              error.message ||
              `Could not contact MT5 broker server '${server}'. Please check your connection.`,
          });
          return;
        }

        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch {
          resolve({
            success: false,
            error: stdout?.trim() || 'Failed to parse MT5 broker response.',
          });
        }
      }
    );
  });
}

/**
 * Generates a phone-friendly Buy Limit pending order price challenge for MT5 ownership verification.
 */
export async function requestMT5OwnershipChallenge(params: {
  server: string;
  login: string;
  password: string;
}): Promise<MT5OwnershipChallengeResult> {
  const res = await callWorkerPost<MT5OwnershipChallengeResult>(
    '/api/ownership-challenge',
    {
      server: params.server.trim(),
      login: String(params.login).trim(),
      password: String(params.password).trim(),
    },
    45000
  );

  if (res.data) {
    return {
      ...res.data,
      success: Boolean(res.ok && res.data.success),
    };
  }
  return {
    success: false,
    error: `MT5 Worker unreachable (${res.networkError || `HTTP ${res.status}`}). Ensure worker/server.py is running.`,
  };
}

/**
 * Verifies via investor credentials that the trader placed the Buy Limit challenge order in MT5.
 */
export async function verifyMT5OwnershipChallenge(params: {
  server: string;
  login: string;
  password: string;
  symbol: string;
  targetPrice: number;
  brokerChallengeTime: number;
}): Promise<MT5OwnershipVerifyResult> {
  const res = await callWorkerPost<MT5OwnershipVerifyResult>(
    '/api/ownership-verify',
    {
      server: params.server.trim(),
      login: String(params.login).trim(),
      password: String(params.password).trim(),
      symbol: params.symbol.trim(),
      targetPrice: params.targetPrice,
      brokerChallengeTime: params.brokerChallengeTime,
    },
    45000
  );

  if (res.data) {
    return {
      ...res.data,
      success: Boolean(res.ok && res.data.success),
    };
  }
  return {
    success: false,
    error: `MT5 Worker unreachable (${res.networkError || `HTTP ${res.status}`}). Ensure worker/server.py is running.`,
  };
}

export interface MT5ClosedPosition {
  ticket: number;
  symbol: string;
  closePrice: number;
  profit: number;
}

export interface MT5CloseResult {
  success: boolean;
  error?: string;
  message?: string;
  closed: MT5ClosedPosition[];
  failed: Array<{ ticket?: number; symbol?: string; error?: string }>;
}

/**
 * Instructs the Python MT5 Worker to close one ticket or all open positions on a copier MT5 account.
 */
export async function closeRealMT5Positions(params: {
  server: string;
  login: string;
  password: string;
  ticket?: number;
  closeAll?: boolean;
}): Promise<MT5CloseResult> {
  const res = await callWorkerPost<MT5CloseResult>(
    '/api/close-position',
    {
      server: params.server.trim(),
      login: String(params.login).trim(),
      password: String(params.password).trim(),
      ...(params.ticket !== undefined ? { ticket: Number(params.ticket) } : {}),
      closeAll: Boolean(params.closeAll),
    },
    20000
  );

  if (res.data) {
    return {
      success: Boolean(res.ok && res.data.success),
      error: res.data.error || (!res.ok ? `Worker HTTP ${res.status}` : undefined),
      message: res.data.message,
      closed: Array.isArray(res.data.closed) ? res.data.closed : [],
      failed: Array.isArray(res.data.failed) ? res.data.failed : [],
    };
  }

  return {
    success: false,
    error: `MT5 Worker unreachable (${res.networkError || `HTTP ${res.status}`}). Ensure the worker is running to close live trades.`,
    closed: [],
    failed: [],
  };
}
