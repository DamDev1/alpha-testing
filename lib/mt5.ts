import { execFile } from 'child_process';
import path from 'path';
import { AuditScorecard, ClosedTrade } from '@/types';

export interface MT5VerificationResult {
  success: boolean;
  error?: string;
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
  winsCount?: number;
  lossesCount?: number;
  lastTrade?: ClosedTrade;
  recentTrades?: ClosedTrade[];
  auditScorecard?: AuditScorecard;
}

/**
 * Attempts real live connection to an MT5 broker via Python MetaTrader5 package
 * or via the dedicated MT5 VPS Worker if MT5_WORKER_URL is configured.
 */
export async function verifyRealMT5Credentials(
  server: string,
  login: string,
  password: string
): Promise<MT5VerificationResult> {
  const workerUrl = process.env.MT5_WORKER_URL;
  const workerKey = process.env.WORKER_API_KEY;

  // 1. If running with a remote MT5 VPS Worker (e.g. deployed on Vercel), call the worker API
  if (workerUrl && workerUrl.trim().length > 0) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(`${workerUrl.replace(/\/$/, '')}/api/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(workerKey ? { Authorization: `Bearer ${workerKey}` } : {}),
        },
        body: JSON.stringify({
          server: server.trim(),
          login: String(login).trim(),
          password: String(password).trim(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        return data;
      }
    } catch (err: unknown) {
      console.warn('Remote MT5 Worker verification call failed, falling back to local runner if available:', err);
    }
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
  const workerUrl = (process.env.MT5_WORKER_URL || 'http://127.0.0.1:8009').replace(/\/$/, '');
  const workerKey = process.env.WORKER_API_KEY;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    const res = await fetch(`${workerUrl}/api/close-position`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(workerKey ? { Authorization: `Bearer ${workerKey}` } : {}),
      },
      body: JSON.stringify({
        server: params.server.trim(),
        login: String(params.login).trim(),
        password: String(params.password).trim(),
        ...(params.ticket !== undefined ? { ticket: Number(params.ticket) } : {}),
        closeAll: Boolean(params.closeAll),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const data = await res.json().catch(() => ({}));
    return {
      success: Boolean(res.ok && data.success),
      error: data.error || (!res.ok ? `Worker HTTP ${res.status}` : undefined),
      message: data.message,
      closed: Array.isArray(data.closed) ? data.closed : [],
      failed: Array.isArray(data.failed) ? data.failed : [],
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to reach MT5 Worker';
    return {
      success: false,
      error: `MT5 Worker unreachable (${msg}). Ensure the worker is running to close live trades.`,
      closed: [],
      failed: [],
    };
  }
}
