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
 * Attempts real live connection to an MT5 broker via Python MetaTrader5 package.
 * Strictly verifies credentials against the broker with an 8-12 second timeout.
 */
export function verifyRealMT5Credentials(
  server: string,
  login: string,
  password: string
): Promise<MT5VerificationResult> {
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
