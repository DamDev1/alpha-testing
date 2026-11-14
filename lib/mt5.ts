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
