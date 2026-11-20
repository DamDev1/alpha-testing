import crypto from 'crypto';
import Subscription from '@/models/Subscription';

export type FleetRole = 'MASTER' | 'COPIER';

export interface FleetProvisionResult {
  ok: boolean;
  skipped?: boolean;
  accountKey: string;
  nodeId?: string;
  containerId?: string;
  status?: 'PROVISIONING' | 'RUNNING' | 'STOPPED' | 'ERROR';
  error?: string;
}

export interface ProvisionMasterParams {
  strategyId: string;
  mt5Login: string;
  mt5Server: string;
  mt5InvestorPassword: string;
  syncKey: string;
  traderUserId?: string;
  startupSymbol?: string;
}

export interface ProvisionCopierParams {
  copierUserId: string;
  mt5Login: string;
  mt5Server: string;
  mt5MasterPassword: string;
  syncKey: string;
  accountKey?: string;
  startupSymbol?: string;
}

export interface FleetSubscriptionSyncItem {
  subscriptionId: string;
  strategyId: string;
  strategyTitle: string;
  traderName: string;
  masterBalance: number;
  lotSizingMode: 'PROPORTIONAL' | 'FIXED';
  lotSize: number;
  lotMultiplier: number;
  emergencyStopEquity: number;
  maxOpenTrades: number;
  expiryDate: string;
}

export interface SyncFleetCopierConfigParams {
  accountKey?: string;
  copierUserId: string;
  mt5Login: string;
  mt5Server: string;
  subscriptions?: FleetSubscriptionSyncItem[];
}

export interface DispatchCopierCommandParams {
  accountKey?: string;
  copierUserId: string;
  mt5Login: string;
  mt5Server: string;
  action: 'CLOSE_TICKET' | 'CLOSE_ALL';
  ticket?: number;
  waitMs?: number;
}

export interface CopierCommandClosedItem {
  ticket: number;
  symbol: string;
  closePrice: number;
  profit: number;
}

export interface CopierCommandResult {
  ok: boolean;
  commandId?: string;
  executed: boolean;
  queued: boolean;
  closed: CopierCommandClosedItem[];
  failed: Array<{ ticket?: number; symbol?: string; error?: string }>;
  error?: string;
}

const DEFAULT_TIMEOUT_MS = 8000;

export function isFleetExecutionEnabled(): boolean {
  return process.env.EXECUTION_MODE?.trim().toLowerCase() === 'fleet';
}

export function getSignalServerUrl(): string | null {
  const url = process.env.SIGNAL_SERVER_URL?.trim();
  return url ? url.replace(/\/+$/, '') : null;
}

export function getFleetOrchestratorUrl(): string | null {
  const url = process.env.FLEET_ORCHESTRATOR_URL?.trim();
  return url ? url.replace(/\/+$/, '') : null;
}

function getFleetApiKey(): string | undefined {
  return process.env.FLEET_API_KEY?.trim() || process.env.WORKER_API_KEY?.trim();
}

export function buildFleetAccountKey(
  role: FleetRole,
  login: string,
  server: string
): string {
  const cleanLogin = String(login).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanServer = String(server).trim().toLowerCase();
  const hash = crypto
    .createHash('sha1')
    .update(`${role}:${String(login).trim()}:${cleanServer}`)
    .digest('hex')
    .slice(0, 10);
  return `${role.toLowerCase()}-${cleanLogin}-${hash}`;
}

export function generateFleetSyncKey(): string {
  return crypto.randomBytes(32).toString('hex');
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<{ status: number; data: T | null; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const apiKey = getFleetApiKey();

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
        ...(init.headers || {}),
      },
    });
    const text = await res.text();
    let parsed: T | null = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as T;
      } catch {
        parsed = null;
      }
    }
    return { status: res.status, data: parsed };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : 'Fleet service request failed';
    return { status: 0, data: null, error: message };
  } finally {
    clearTimeout(timer);
  }
}

export async function provisionMasterContainer(
  params: ProvisionMasterParams
): Promise<FleetProvisionResult> {
  const accountKey = buildFleetAccountKey('MASTER', params.mt5Login, params.mt5Server);
  const orchestratorUrl = getFleetOrchestratorUrl();

  if (!isFleetExecutionEnabled() || !orchestratorUrl) {
    return { ok: true, skipped: true, accountKey };
  }

  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    nodeId?: string;
    containerId?: string;
    status?: 'PROVISIONING' | 'RUNNING' | 'STOPPED' | 'ERROR';
    error?: string;
  }>(`${orchestratorUrl}/containers/provision`, {
    method: 'POST',
    body: JSON.stringify({
      role: 'MASTER',
      accountKey,
      strategyId: params.strategyId,
      userId: params.traderUserId || '',
      mt5Login: String(params.mt5Login).trim(),
      mt5Server: String(params.mt5Server).trim(),
      mt5Password: params.mt5InvestorPassword,
      syncKey: params.syncKey,
      signalServerUrl: getSignalServerUrl() || '',
      ...(params.startupSymbol ? { startupSymbol: params.startupSymbol } : {}),
    }),
  });

  if (res.status >= 200 && res.status < 300 && res.data?.ok) {
    return {
      ok: true,
      accountKey,
      nodeId: res.data.nodeId,
      containerId: res.data.containerId,
      status: res.data.status || 'RUNNING',
    };
  }

  return {
    ok: false,
    accountKey,
    status: 'ERROR',
    error: res.error || res.data?.error || `Orchestrator returned HTTP ${res.status}`,
  };
}

export async function deprovisionMasterContainer(
  mt5Login: string,
  mt5Server: string
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const accountKey = buildFleetAccountKey('MASTER', mt5Login, mt5Server);
  const orchestratorUrl = getFleetOrchestratorUrl();

  if (!isFleetExecutionEnabled() || !orchestratorUrl) {
    return { ok: true, skipped: true };
  }

  const res = await fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(
    `${orchestratorUrl}/containers/${encodeURIComponent(accountKey)}`,
    { method: 'DELETE' }
  );

  if (res.status >= 200 && res.status < 300) {
    return { ok: true };
  }
  return {
    ok: false,
    error: res.error || res.data?.error || `Failed to deprovision container (${res.status})`,
  };
}

export async function provisionCopierContainer(
  params: ProvisionCopierParams
): Promise<FleetProvisionResult> {
  const accountKey =
    params.accountKey || buildFleetAccountKey('COPIER', params.mt5Login, params.mt5Server);
  const orchestratorUrl = getFleetOrchestratorUrl();

  if (!isFleetExecutionEnabled() || !orchestratorUrl) {
    return { ok: true, skipped: true, accountKey };
  }

  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    nodeId?: string;
    containerId?: string;
    status?: 'PROVISIONING' | 'RUNNING' | 'STOPPED' | 'ERROR';
    error?: string;
  }>(`${orchestratorUrl}/containers/provision`, {
    method: 'POST',
    body: JSON.stringify({
      role: 'COPIER',
      accountKey,
      copierUserId: params.copierUserId,
      mt5Login: String(params.mt5Login).trim(),
      mt5Server: String(params.mt5Server).trim(),
      mt5Password: params.mt5MasterPassword,
      syncKey: params.syncKey,
      signalServerUrl: getSignalServerUrl() || '',
      ...(params.startupSymbol ? { startupSymbol: params.startupSymbol } : {}),
    }),
  });

  if (res.status >= 200 && res.status < 300 && res.data?.ok) {
    return {
      ok: true,
      accountKey,
      nodeId: res.data.nodeId,
      containerId: res.data.containerId,
      status: res.data.status || 'RUNNING',
    };
  }

  return {
    ok: false,
    accountKey,
    status: 'ERROR',
    error: res.error || res.data?.error || `Orchestrator returned HTTP ${res.status}`,
  };
}

export async function deprovisionCopierContainerIfIdle(params: {
  copierUserId: string;
  mt5Login: string;
  mt5Server: string;
  excludeSubscriptionId?: string;
}): Promise<{ deprovisioned: boolean; activeRemaining: number; error?: string }> {
  const filter: Record<string, unknown> = {
    copierUserId: params.copierUserId,
    mt5Login: String(params.mt5Login).trim(),
    mt5Server: String(params.mt5Server).trim(),
    status: 'ACTIVE',
    expiryDate: { $gt: new Date() },
  };
  if (params.excludeSubscriptionId) {
    filter._id = { $ne: params.excludeSubscriptionId };
  }

  const activeRemaining = await Subscription.countDocuments(filter);
  if (activeRemaining > 0) {
    return { deprovisioned: false, activeRemaining };
  }

  const orchestratorUrl = getFleetOrchestratorUrl();
  if (!isFleetExecutionEnabled() || !orchestratorUrl) {
    return { deprovisioned: false, activeRemaining: 0 };
  }

  const accountKey = buildFleetAccountKey('COPIER', params.mt5Login, params.mt5Server);
  const res = await fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(
    `${orchestratorUrl}/containers/${encodeURIComponent(accountKey)}`,
    { method: 'DELETE' }
  );

  if (res.status >= 200 && res.status < 300) {
    return { deprovisioned: true, activeRemaining: 0 };
  }

  return {
    deprovisioned: false,
    activeRemaining: 0,
    error: res.error || res.data?.error || `HTTP ${res.status}`,
  };
}

interface PopulatedSubStrategy {
  _id?: unknown;
  balance?: number;
  traderName?: string;
  strategyTitle?: string;
}

export async function syncFleetCopierConfig(
  params: SyncFleetCopierConfigParams
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const signalServerUrl = getSignalServerUrl();
  if (!signalServerUrl) {
    return { ok: true, skipped: true };
  }

  const accountKey =
    params.accountKey || buildFleetAccountKey('COPIER', params.mt5Login, params.mt5Server);

  let subscriptions = params.subscriptions;
  if (!subscriptions) {
    const activeSubs = await Subscription.find({
      copierUserId: params.copierUserId,
      mt5Login: String(params.mt5Login).trim(),
      status: 'ACTIVE',
      expiryDate: { $gt: new Date() },
    })
      .populate('strategyId', 'balance traderName strategyTitle')
      .lean();

    subscriptions = activeSubs.map((sub) => {
      const strat = sub.strategyId as unknown as PopulatedSubStrategy | null;
      return {
        subscriptionId: String(sub._id),
        strategyId: String(strat?._id || sub.strategyId),
        strategyTitle: strat?.strategyTitle || sub.strategyTitle,
        traderName: strat?.traderName || sub.traderName,
        masterBalance: Number(strat?.balance || 0),
        lotSizingMode: sub.lotSizingMode || 'PROPORTIONAL',
        lotSize: Number(sub.lotSize || 0.05),
        lotMultiplier: Number(sub.lotMultiplier || 1.0),
        emergencyStopEquity: Number(sub.emergencyStopEquity || 0),
        maxOpenTrades: Number(sub.maxOpenTrades || 3),
        expiryDate: sub.expiryDate.toISOString(),
      };
    });
  }

  const res = await fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(
    `${signalServerUrl}/api/fleet/sync-config`,
    {
      method: 'POST',
      body: JSON.stringify({
        accountKey,
        copierUserId: params.copierUserId,
        login: String(params.mt5Login).trim(),
        server: String(params.mt5Server).trim(),
        subscriptions,
      }),
    },
    5000
  );

  if (res.status >= 200 && res.status < 300) {
    return { ok: true };
  }
  return {
    ok: false,
    error: res.error || res.data?.error || `Signal server returned HTTP ${res.status}`,
  };
}

export async function dispatchCopierCommand(
  params: DispatchCopierCommandParams
): Promise<CopierCommandResult> {
  const signalServerUrl = getSignalServerUrl();
  if (!signalServerUrl) {
    return {
      ok: false,
      executed: false,
      queued: false,
      closed: [],
      failed: [],
      error: 'SIGNAL_SERVER_URL is not configured',
    };
  }

  const accountKey =
    params.accountKey || buildFleetAccountKey('COPIER', params.mt5Login, params.mt5Server);
  const waitMs = Math.min(8000, Math.max(500, params.waitMs ?? 4000));

  const res = await fetchJsonWithTimeout<{
    ok?: boolean;
    commandId?: string;
    executed?: boolean;
    queued?: boolean;
    result?: {
      success?: boolean;
      closed?: CopierCommandClosedItem[];
      failed?: Array<{ ticket?: number; symbol?: string; error?: string }>;
      error?: string;
    };
    error?: string;
  }>(
    `${signalServerUrl}/api/copier/command`,
    {
      method: 'POST',
      body: JSON.stringify({
        accountKey,
        copierUserId: params.copierUserId,
        login: String(params.mt5Login).trim(),
        server: String(params.mt5Server).trim(),
        action: params.action,
        ...(params.ticket !== undefined ? { ticket: Number(params.ticket) } : {}),
        waitMs,
      }),
    },
    waitMs + 3000
  );

  if (res.status >= 200 && res.status < 300 && res.data?.ok) {
    return {
      ok: true,
      commandId: res.data.commandId,
      executed: Boolean(res.data.executed),
      queued: Boolean(res.data.queued),
      closed: Array.isArray(res.data.result?.closed) ? res.data.result.closed : [],
      failed: Array.isArray(res.data.result?.failed) ? res.data.result.failed : [],
      error: res.data.result?.error,
    };
  }

  return {
    ok: false,
    executed: false,
    queued: false,
    closed: [],
    failed: [],
    error: res.error || res.data?.error || `Signal server returned HTTP ${res.status}`,
  };
}
