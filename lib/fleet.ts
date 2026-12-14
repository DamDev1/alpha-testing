import crypto from 'crypto';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import CopierAccount from '@/models/CopierAccount';
import { decryptPassword } from '@/lib/crypto';
import { recordAuditEvent } from '@/lib/audit';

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
  action: 'CLOSE_TICKET' | 'CLOSE_ALL' | 'CLOSE_STRATEGY';
  ticket?: number;
  /** CLOSE_STRATEGY: strategy whose copied positions should be closed. */
  strategyId?: string;
  /** CLOSE_STRATEGY: subscription used to attribute realized P&L. */
  subscriptionId?: string;
  /** CLOSE_STRATEGY: known copier tickets (from TradeLog) to close. */
  tickets?: number[];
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
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
  options?: { skipAudit?: boolean }
): Promise<{ status: number; data: T | null; error?: string; durationMs?: number }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const apiKey = getFleetApiKey();
  const startMs = Date.now();
  const method = (init.method || 'GET').toUpperCase();
  let safePath = url;
  try {
    const parsedUrl = new URL(url);
    safePath = `${parsedUrl.host}${parsedUrl.pathname}`;
  } catch {
    // keep raw string
  }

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
    const durationMs = Date.now() - startMs;
    const text = await res.text();
    let parsed: T | null = null;
    if (text) {
      try {
        parsed = JSON.parse(text) as T;
      } catch {
        parsed = null;
      }
    }

    if (!options?.skipAudit && (res.status >= 400 || durationMs >= 2000)) {
      const errMsg =
        parsed &&
        typeof parsed === 'object' &&
        'error' in parsed &&
        typeof (parsed as { error?: unknown }).error === 'string'
          ? (parsed as { error: string }).error
          : undefined;
      void recordAuditEvent({
        category: 'FLEET',
        method,
        route: `fleet:${safePath}`,
        statusCode: res.status,
        durationMs,
        actorRole: 'SYSTEM',
        summary:
          res.status >= 400
            ? `Fleet call failed (${res.status}): ${safePath}`
            : `Slow Fleet call (${durationMs}ms): ${safePath}`,
        errorMessage: errMsg,
      });
    }

    return { status: res.status, data: parsed, durationMs };
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;
    const message =
      err instanceof Error ? err.message : 'Fleet service request failed';

    if (!options?.skipAudit) {
      void recordAuditEvent({
        category: 'FLEET',
        level: 'ERROR',
        method,
        route: `fleet:${safePath}`,
        statusCode: 0,
        durationMs,
        actorRole: 'SYSTEM',
        summary: `Fleet unreachable: ${safePath}`,
        errorMessage: message,
      });
    }

    return { status: 0, data: null, error: message, durationMs };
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
    invalidateRunningKeysCache();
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
    invalidateRunningKeysCache();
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
        ...(params.strategyId ? { strategyId: params.strategyId } : {}),
        ...(params.subscriptionId ? { subscriptionId: params.subscriptionId } : {}),
        ...(params.tickets && params.tickets.length > 0
          ? { tickets: params.tickets.map((t) => Number(t)) }
          : {}),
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

export interface FleetBootstrapSummary {
  ok: boolean;
  mastersRunning: number;
  mastersProvisioned: number;
  copiersRunning: number;
  copiersProvisioned: number;
  errors: string[];
}

const RUNNING_KEYS_TTL_MS = 15_000;
let cachedRunningKeys: { keys: Set<string>; expiresAt: number } | null = null;
let inFlightRunningKeys: Promise<Set<string> | null> | null = null;

function invalidateRunningKeysCache() {
  cachedRunningKeys = null;
}

export async function getRunningFleetAccountKeys(
  forceRefresh: boolean = false
): Promise<Set<string> | null> {
  const orchestratorUrl = getFleetOrchestratorUrl();
  if (!isFleetExecutionEnabled() || !orchestratorUrl) {
    return null;
  }

  const now = Date.now();
  if (!forceRefresh && cachedRunningKeys && cachedRunningKeys.expiresAt > now) {
    return cachedRunningKeys.keys;
  }
  if (!forceRefresh && inFlightRunningKeys) {
    return inFlightRunningKeys;
  }

  inFlightRunningKeys = fetchJsonWithTimeout<{
    ok?: boolean;
    containers?: Array<{ accountKey?: string; status?: string }>;
  }>(`${orchestratorUrl}/containers/status`, { method: 'GET' }, 5000)
    .then((res) => {
      if (res.status < 200 || res.status >= 300 || !res.data?.ok) {
        return null;
      }
      const keys = new Set<string>();
      for (const c of res.data.containers || []) {
        if (c.accountKey && c.status === 'RUNNING') {
          keys.add(c.accountKey);
        }
      }
      cachedRunningKeys = { keys, expiresAt: Date.now() + RUNNING_KEYS_TTL_MS };
      return keys;
    })
    .catch(() => null)
    .finally(() => {
      inFlightRunningKeys = null;
    });

  return inFlightRunningKeys;
}

interface ProvisionableMasterDoc {
  _id: unknown;
  userId?: unknown;
  mt5Login: string;
  mt5Server: string;
  defaultSymbol?: string;
  ownershipChallenge?: { symbol?: string };
  fleetSyncKey?: string;
  encryptedInvestorPassword?: string;
  iv?: string;
  tag?: string;
}

interface ProvisionableCopierEntry {
  copierAccountId?: unknown;
  copierUserId: string;
  login: string;
  server: string;
  defaultSymbol?: string;
  fleetSyncKey?: string;
  encryptedPassword: string;
  iv: string;
  tag: string;
}

async function provisionMasterDocIfNeeded(
  doc: ProvisionableMasterDoc,
  runningKeys: Set<string>
): Promise<{ status: 'already_running' | 'provisioned' | 'skipped' | 'error'; error?: string }> {
  if (!doc.encryptedInvestorPassword || !doc.iv || !doc.tag || !doc.mt5Login || !doc.mt5Server) {
    return { status: 'skipped' };
  }
  const accountKey = buildFleetAccountKey('MASTER', doc.mt5Login, doc.mt5Server);
  if (runningKeys.has(accountKey)) {
    return { status: 'already_running' };
  }

  try {
    let syncKey = doc.fleetSyncKey;
    if (!syncKey) {
      syncKey = generateFleetSyncKey();
      await Strategy.findByIdAndUpdate(doc._id, { fleetSyncKey: syncKey });
    }
    const plainPw = decryptPassword(doc.encryptedInvestorPassword, doc.iv, doc.tag);
    const prov = await provisionMasterContainer({
      strategyId: String(doc._id),
      mt5Login: doc.mt5Login,
      mt5Server: doc.mt5Server,
      mt5InvestorPassword: plainPw,
      syncKey,
      traderUserId: doc.userId ? String(doc.userId) : undefined,
      startupSymbol: doc.defaultSymbol || doc.ownershipChallenge?.symbol,
    });

    if (prov.ok && !prov.skipped) {
      runningKeys.add(accountKey);
      await Strategy.findByIdAndUpdate(doc._id, {
        fleetNodeId: prov.nodeId,
        fleetContainerId: prov.containerId,
        fleetStatus: prov.status || 'RUNNING',
      });
      return { status: 'provisioned' };
    }
    return { status: 'error', error: prov.error || `Failed master #${doc.mt5Login}` };
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : `Failed master #${doc.mt5Login}`,
    };
  }
}

async function provisionCopierEntryIfNeeded(
  entry: ProvisionableCopierEntry,
  runningKeys: Set<string>
): Promise<{ status: 'already_running' | 'provisioned' | 'error'; error?: string }> {
  const accountKey = buildFleetAccountKey('COPIER', entry.login, entry.server);

  await syncFleetCopierConfig({
    accountKey,
    copierUserId: entry.copierUserId,
    mt5Login: entry.login,
    mt5Server: entry.server,
  }).catch(() => null);

  if (runningKeys.has(accountKey)) {
    return { status: 'already_running' };
  }

  try {
    let syncKey = entry.fleetSyncKey;
    if (!syncKey) {
      syncKey = generateFleetSyncKey();
      if (entry.copierAccountId) {
        await CopierAccount.findByIdAndUpdate(entry.copierAccountId, { fleetSyncKey: syncKey });
      }
    }
    const plainPw = decryptPassword(entry.encryptedPassword, entry.iv, entry.tag);
    const prov = await provisionCopierContainer({
      copierUserId: entry.copierUserId,
      mt5Login: entry.login,
      mt5Server: entry.server,
      mt5MasterPassword: plainPw,
      syncKey,
      accountKey,
      startupSymbol: entry.defaultSymbol,
    });

    if (prov.ok && !prov.skipped) {
      runningKeys.add(accountKey);
      const nextStatus = prov.status || 'RUNNING';
      if (entry.copierAccountId) {
        await CopierAccount.findByIdAndUpdate(entry.copierAccountId, {
          fleetNodeId: prov.nodeId,
          fleetContainerId: prov.containerId,
          fleetStatus: nextStatus,
        });
      }
      await Subscription.updateMany(
        {
          copierUserId: entry.copierUserId,
          mt5Login: entry.login,
          status: 'ACTIVE',
        },
        {
          $set: {
            fleetAccountKey: accountKey,
            fleetNodeId: prov.nodeId,
            fleetStatus: nextStatus,
          },
        }
      );
      return { status: 'provisioned' };
    }
    return { status: 'error', error: prov.error || `Failed copier #${entry.login}` };
  } catch (err: unknown) {
    return {
      status: 'error',
      error: err instanceof Error ? err.message : `Failed copier #${entry.login}`,
    };
  }
}

export async function bootstrapActiveFleetRooms(): Promise<FleetBootstrapSummary> {
  const summary: FleetBootstrapSummary = {
    ok: true,
    mastersRunning: 0,
    mastersProvisioned: 0,
    copiersRunning: 0,
    copiersProvisioned: 0,
    errors: [],
  };

  if (!isFleetExecutionEnabled() || !getFleetOrchestratorUrl()) {
    return summary;
  }

  const runningKeys = await getRunningFleetAccountKeys(true);
  if (!runningKeys) {
    return {
      ...summary,
      ok: false,
      errors: ['Fleet Orchestrator is unreachable'],
    };
  }

  const [masterDocs, copierAccountDocs, activeSubDocs] = await Promise.all([
    Strategy.find({
      verifiedStatus: { $in: ['VERIFIED', 'PENDING_REVIEW'] },
      encryptedInvestorPassword: { $exists: true, $ne: '' },
      iv: { $exists: true, $ne: '' },
      tag: { $exists: true, $ne: '' },
    })
      .select('userId mt5Login mt5Server defaultSymbol ownershipChallenge fleetSyncKey encryptedInvestorPassword iv tag')
      .lean(),
    CopierAccount.find({
      encryptedPassword: { $exists: true, $ne: '' },
      iv: { $exists: true, $ne: '' },
      tag: { $exists: true, $ne: '' },
    })
      .select('userId login server defaultSymbol fleetSyncKey encryptedPassword iv tag')
      .lean(),
    Subscription.find({
      status: 'ACTIVE',
      expiryDate: { $gt: new Date() },
      encryptedPassword: { $exists: true, $ne: '' },
      iv: { $exists: true, $ne: '' },
      tag: { $exists: true, $ne: '' },
    })
      .select('copierUserId mt5Login mt5Server defaultSymbol encryptedPassword iv tag')
      .lean(),
  ]);

  for (const m of masterDocs) {
    const res = await provisionMasterDocIfNeeded(m as ProvisionableMasterDoc, runningKeys);
    if (res.status === 'already_running') summary.mastersRunning += 1;
    else if (res.status === 'provisioned') summary.mastersProvisioned += 1;
    else if (res.status === 'error' && res.error) summary.errors.push(res.error);
  }

  const uniqueCopiers = new Map<string, ProvisionableCopierEntry>();
  for (const acc of copierAccountDocs) {
    if (!acc.encryptedPassword || !acc.iv || !acc.tag || !acc.login || !acc.server) continue;
    const key = buildFleetAccountKey('COPIER', acc.login, acc.server);
    uniqueCopiers.set(key, {
      copierAccountId: acc._id,
      copierUserId: String(acc.userId),
      login: acc.login,
      server: acc.server,
      defaultSymbol: acc.defaultSymbol,
      fleetSyncKey: acc.fleetSyncKey,
      encryptedPassword: acc.encryptedPassword,
      iv: acc.iv,
      tag: acc.tag,
    });
  }
  for (const sub of activeSubDocs) {
    if (!sub.encryptedPassword || !sub.iv || !sub.tag || !sub.mt5Login || !sub.mt5Server) continue;
    const key = buildFleetAccountKey('COPIER', sub.mt5Login, sub.mt5Server);
    const existing = uniqueCopiers.get(key);
    if (!existing) {
      uniqueCopiers.set(key, {
        copierUserId: String(sub.copierUserId),
        login: sub.mt5Login,
        server: sub.mt5Server,
        defaultSymbol: sub.defaultSymbol,
        encryptedPassword: sub.encryptedPassword,
        iv: sub.iv,
        tag: sub.tag,
      });
    } else if (!existing.defaultSymbol && sub.defaultSymbol) {
      existing.defaultSymbol = sub.defaultSymbol;
    }
  }

  for (const entry of uniqueCopiers.values()) {
    const res = await provisionCopierEntryIfNeeded(entry, runningKeys);
    if (res.status === 'already_running') summary.copiersRunning += 1;
    else if (res.status === 'provisioned') summary.copiersProvisioned += 1;
    else if (res.status === 'error' && res.error) summary.errors.push(res.error);
  }

  return summary;
}

const USER_ENSURE_TTL_MS = 45_000;
const userEnsureTimestamps = new Map<string, number>();
const userEnsureInFlight = new Map<string, Promise<void>>();

export async function ensureUserFleetRoomsRunning(
  userId: string,
  role: string
): Promise<void> {
  if (!userId || !isFleetExecutionEnabled() || !getFleetOrchestratorUrl()) {
    return;
  }

  const cacheKey = `${userId}:${role}`;
  const lastRun = userEnsureTimestamps.get(cacheKey) || 0;
  if (Date.now() - lastRun < USER_ENSURE_TTL_MS) {
    return;
  }
  const existingPromise = userEnsureInFlight.get(cacheKey);
  if (existingPromise) {
    return existingPromise;
  }

  const work = (async () => {
    const runningKeys = await getRunningFleetAccountKeys();
    if (!runningKeys) return;

    if (role === 'TRADER') {
      const strategies = await Strategy.find({
        userId,
        verifiedStatus: { $in: ['VERIFIED', 'PENDING_REVIEW'] },
        encryptedInvestorPassword: { $exists: true, $ne: '' },
        iv: { $exists: true, $ne: '' },
        tag: { $exists: true, $ne: '' },
      })
        .select('userId mt5Login mt5Server defaultSymbol ownershipChallenge fleetSyncKey encryptedInvestorPassword iv tag')
        .lean();

      for (const s of strategies) {
        await provisionMasterDocIfNeeded(s as ProvisionableMasterDoc, runningKeys);
      }
      return;
    }

    const [accounts, activeSubs] = await Promise.all([
      CopierAccount.find({
        userId,
        encryptedPassword: { $exists: true, $ne: '' },
        iv: { $exists: true, $ne: '' },
        tag: { $exists: true, $ne: '' },
      })
        .select('userId login server defaultSymbol fleetSyncKey encryptedPassword iv tag')
        .lean(),
      Subscription.find({
        copierUserId: userId,
        status: 'ACTIVE',
        expiryDate: { $gt: new Date() },
        encryptedPassword: { $exists: true, $ne: '' },
        iv: { $exists: true, $ne: '' },
        tag: { $exists: true, $ne: '' },
      })
        .select('copierUserId mt5Login mt5Server defaultSymbol encryptedPassword iv tag')
        .lean(),
    ]);

    const uniqueEntries = new Map<string, ProvisionableCopierEntry>();
    for (const acc of accounts) {
      if (!acc.encryptedPassword || !acc.iv || !acc.tag) continue;
      const k = buildFleetAccountKey('COPIER', acc.login, acc.server);
      uniqueEntries.set(k, {
        copierAccountId: acc._id,
        copierUserId: userId,
        login: acc.login,
        server: acc.server,
        defaultSymbol: acc.defaultSymbol,
        fleetSyncKey: acc.fleetSyncKey,
        encryptedPassword: acc.encryptedPassword,
        iv: acc.iv,
        tag: acc.tag,
      });
    }
    for (const sub of activeSubs) {
      if (!sub.encryptedPassword || !sub.iv || !sub.tag) continue;
      const k = buildFleetAccountKey('COPIER', sub.mt5Login, sub.mt5Server);
      const existing = uniqueEntries.get(k);
      if (!existing) {
        uniqueEntries.set(k, {
          copierUserId: userId,
          login: sub.mt5Login,
          server: sub.mt5Server,
          defaultSymbol: sub.defaultSymbol,
          encryptedPassword: sub.encryptedPassword,
          iv: sub.iv,
          tag: sub.tag,
        });
      } else if (!existing.defaultSymbol && sub.defaultSymbol) {
        existing.defaultSymbol = sub.defaultSymbol;
      }
    }

    for (const entry of uniqueEntries.values()) {
      await provisionCopierEntryIfNeeded(entry, runningKeys);
    }
  })()
    .catch(() => undefined)
    .finally(() => {
      userEnsureTimestamps.set(cacheKey, Date.now());
      userEnsureInFlight.delete(cacheKey);
    });

  userEnsureInFlight.set(cacheKey, work);
  return work;
}

export interface FleetServiceProbe {
  configured: boolean;
  reachable: boolean;
  statusCode: number;
  latencyMs: number;
  urlHost?: string;
  uptimeSec?: number;
  details?: Record<string, unknown>;
  error?: string;
}

export interface LiveFleetHealthSnapshot {
  executionMode: string;
  checkedAt: string;
  signalServer: FleetServiceProbe;
  orchestrator: FleetServiceProbe;
  runningContainerKeys: string[];
}

export async function pingFleetHealth(): Promise<LiveFleetHealthSnapshot> {
  const executionMode = process.env.EXECUTION_MODE?.trim() || 'legacy';
  const signalUrl = getSignalServerUrl();
  const orchUrl = getFleetOrchestratorUrl();

  const probeEndpoint = async (
    baseUrl: string | null,
    path: string
  ): Promise<FleetServiceProbe> => {
    if (!baseUrl) {
      return {
        configured: false,
        reachable: false,
        statusCode: 0,
        latencyMs: 0,
        error: 'Not configured in environment',
      };
    }
    let urlHost = baseUrl;
    try {
      urlHost = new URL(baseUrl).host;
    } catch {
      // keep raw
    }
    const res = await fetchJsonWithTimeout<Record<string, unknown>>(
      `${baseUrl}${path}`,
      { method: 'GET' },
      5000,
      { skipAudit: true }
    );
    const ok = res.status >= 200 && res.status < 300;
    return {
      configured: true,
      reachable: ok,
      statusCode: res.status,
      latencyMs: res.durationMs ?? 0,
      urlHost,
      uptimeSec:
        typeof res.data?.uptimeSec === 'number'
          ? res.data.uptimeSec
          : undefined,
      details: res.data ?? undefined,
      error: ok
        ? undefined
        : res.error ||
          (typeof res.data?.error === 'string'
            ? res.data.error
            : `HTTP ${res.status}`),
    };
  };

  const [signalServer, orchestrator, containersRes] = await Promise.all([
    probeEndpoint(signalUrl, '/health'),
    probeEndpoint(orchUrl, '/health'),
    orchUrl
      ? fetchJsonWithTimeout<{
          containers?: Array<{ accountKey?: string; status?: string }>;
          nodes?: Array<{
            containers?: Array<{ accountKey?: string; status?: string }>;
          }>;
        }>(`${orchUrl}/containers/status`, { method: 'GET' }, 5000, {
          skipAudit: true,
        })
      : Promise.resolve(null),
  ]);

  const runningKeys = new Set<string>();
  const statusData = containersRes?.data;
  if (statusData?.containers && Array.isArray(statusData.containers)) {
    for (const c of statusData.containers) {
      if (c.accountKey && (!c.status || c.status === 'RUNNING')) {
        runningKeys.add(c.accountKey);
      }
    }
  }
  if (statusData?.nodes && Array.isArray(statusData.nodes)) {
    for (const n of statusData.nodes) {
      if (Array.isArray(n.containers)) {
        for (const c of n.containers) {
          if (c.accountKey && (!c.status || c.status === 'RUNNING')) {
            runningKeys.add(c.accountKey);
          }
        }
      }
    }
  }

  return {
    executionMode,
    checkedAt: new Date().toISOString(),
    signalServer,
    orchestrator,
    runningContainerKeys: Array.from(runningKeys),
  };
}
