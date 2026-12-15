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

function isLocalWorkerUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  return (
    lower.startsWith('http://127.0.0.1') ||
    lower.startsWith('http://localhost') ||
    lower.startsWith('https://127.0.0.1') ||
    lower.startsWith('https://localhost')
  );
}

function runLocalPythonVerifier(
  server: string,
  login: string,
  password: string,
  candidates: string[]
): Promise<MT5VerificationResult> {
  const scriptPath = path.join(process.cwd(), 'scripts', 'mt5_fetcher.py');

  return new Promise((resolve) => {
    const tryCandidate = (index: number) => {
      const bin = candidates[index];
      execFile(
        bin,
        [scriptPath, server, login, password],
        { timeout: 30000 },
        (error, stdout, stderr) => {
          if (error) {
            const errCode = (error as NodeJS.ErrnoException).code;
            if (errCode === 'ENOENT' && index + 1 < candidates.length) {
              tryCandidate(index + 1);
              return;
            }
            if (errCode === 'ENOENT') {
              resolve({
                success: false,
                error:
                  'MT5 Worker is unreachable and no local Python executable was found. Start worker/server.py (port 8009) or check MT5_WORKER_URL.',
              });
              return;
            }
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
    };

    tryCandidate(0);
  });
}

/**
 * Attempts real live connection to an MT5 broker via the MT5 VPS Worker
 * or local Python runner fallback (Windows local dev only).
 */
export async function verifyRealMT5Credentials(
  server: string,
  login: string,
  password: string,
  options?: { sinceUnix?: number; baselineBalance?: number }
): Promise<MT5VerificationResult> {
  const workerUrl = process.env.MT5_WORKER_URL?.trim() || '';
  const cleanServer = server.trim();
  const cleanLogin = String(login).trim();
  const cleanPassword = String(password).trim();

  const payload: Record<string, unknown> = {
    server: cleanServer,
    login: cleanLogin,
    password: cleanPassword,
    ...(options?.sinceUnix !== undefined ? { sinceUnix: options.sinceUnix } : {}),
    ...(options?.baselineBalance !== undefined ? { baselineBalance: options.baselineBalance } : {}),
  };

  // 1. Try MT5 Worker HTTP API first if configured
  if (workerUrl.length > 0) {
    // Allow up to 35s because first-time logins to a new broker server (e.g. JustMarkets-Demo)
    // can require an MT5 terminal restart + symbol/server sync.
    const res = await callWorkerPost<MT5VerificationResult>('/api/verify', payload, 35000);
    if (res.ok && res.data) {
      return res.data;
    }
    if (res.data?.error) {
      return res.data;
    }

    const canUseLocalPythonFallback =
      process.platform === 'win32' &&
      !process.env.VERCEL &&
      isLocalWorkerUrl(workerUrl);

    if (!canUseLocalPythonFallback) {
      const detail = res.networkError || `HTTP ${res.status || 'unreachable'}`;
      const isTimeout = /abort|timeout/i.test(detail);
      return {
        success: false,
        error: isTimeout
          ? `Timed out waiting for MT5 broker '${cleanServer}' to respond. Confirm the server name matches your broker exactly and try again.`
          : `Could not reach the MT5 verification server (${detail}). Please check that the MT5 worker is online and try again.`,
      };
    }

    console.warn(
      'Local MT5 Worker verification call failed, falling back to local Python runner:',
      res.networkError
    );
  }

  // 2. Local Python runner fallback (Windows local dev only — never on Vercel/Linux)
  if (process.platform !== 'win32' || process.env.VERCEL) {
    return {
      success: false,
      error:
        'MT5_WORKER_URL is not configured or unreachable. Configure MT5_WORKER_URL to point to your Windows MT5 VPS worker.',
    };
  }

  const candidates = [
    process.env.PYTHON_PATH?.trim(),
    'python',
    'py',
  ].filter((v): v is string => Boolean(v));

  return runLocalPythonVerifier(cleanServer, cleanLogin, cleanPassword, candidates);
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
    15000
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
    15000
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
