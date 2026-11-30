import http from 'node:http';
import https from 'node:https';
import crypto from 'node:crypto';
import { createWindowsLocalDriver } from './windowsLocalDriver.js';

/**
 * Parses FLEET_NODES strings like:
 *   "vps-1=unix:///var/run/docker.sock|capacity=120,vps-2=http://10.0.0.12:2375|capacity=120"
 */
export function parseFleetNodes(raw = '') {
  const input = String(raw || '').trim() || 'local=unix:///var/run/docker.sock|capacity=120';
  const nodes = [];

  for (const chunk of input.split(',')) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    const eqIdx = trimmed.indexOf('=');
    const id = eqIdx > 0 ? trimmed.slice(0, eqIdx).trim() : `node-${nodes.length + 1}`;
    const rhs = eqIdx > 0 ? trimmed.slice(eqIdx + 1).trim() : trimmed;
    const parts = rhs.split('|').map((p) => p.trim());
    const endpoint = parts[0] || 'unix:///var/run/docker.sock';

    let capacity = 120;
    for (const part of parts.slice(1)) {
      if (part.startsWith('capacity=')) {
        const parsedCap = Number(part.slice('capacity='.length));
        if (Number.isFinite(parsedCap) && parsedCap >= 1) {
          capacity = Math.floor(parsedCap);
        }
      }
    }

    nodes.push({ id, endpoint, capacity });
  }

  return nodes;
}

function sanitizeContainerName(role, accountKey) {
  const safeRole = String(role || 'COPIER').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const safeKey = String(accountKey || 'unknown').replace(/[^a-zA-Z0-9_.-]/g, '_');
  return `alphasync-${safeRole}-${safeKey}`.slice(0, 60);
}

function resolveStartupSymbol(spec) {
  const candidate = spec.startupSymbol ? String(spec.startupSymbol).trim() : '';
  const isExness = /exness/i.test(String(spec.mt5Server || ''));
  if ((!candidate || candidate.toUpperCase() === 'EURUSD') && isExness) {
    return 'EURUSDm';
  }
  return candidate || 'EURUSD';
}

function dockerHttpRequest(endpoint, method, path, bodyObj = null, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const payload = bodyObj ? JSON.stringify(bodyObj) : null;
    const headers = {
      Accept: 'application/json',
      ...(payload
        ? {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          }
        : {}),
    };

    let transport = http;
    const reqOpts = { method, path, headers, timeout: timeoutMs };

    if (endpoint.startsWith('unix://')) {
      reqOpts.socketPath = endpoint.slice('unix://'.length);
    } else if (endpoint.startsWith('npipe://')) {
      reqOpts.socketPath = endpoint.slice('npipe://'.length);
    } else {
      const parsed = new URL(endpoint);
      transport = parsed.protocol === 'https:' ? https : http;
      reqOpts.hostname = parsed.hostname;
      reqOpts.port = parsed.port || (parsed.protocol === 'https:' ? 443 : 2375);
    }

    const req = transport.request(reqOpts, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        if (text) {
          try {
            json = JSON.parse(text);
          } catch {
            json = { raw: text };
          }
        }
        resolve({ status: res.statusCode || 500, data: json });
      });
    });

    req.on('timeout', () => {
      req.destroy(new Error(`Docker Engine request timed out (${method} ${path})`));
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

export function createFleetDriver(options = {}) {
  const dryRun =
    options.dryRun === true ||
    String(options.dryRun ?? process.env.DRY_RUN ?? '').toLowerCase() === 'true';

  const driverName = String(options.driver ?? process.env.FLEET_DRIVER ?? '')
    .trim()
    .toLowerCase();

  if (!dryRun && driverName === 'windows-local') {
    return createWindowsLocalDriver(options);
  }

  const nodes = parseFleetNodes(options.fleetNodes ?? process.env.FLEET_NODES);
  const image = (options.mt5Image || process.env.MT5_IMAGE || 'alphasync-mt5-terminal:latest').trim();
  const dockerNetwork = (
    options.dockerNetwork ||
    process.env.MT5_DOCKER_NETWORK ||
    'alphasync-fleet'
  ).trim();
  const defaultSignalUrl = (
    options.signalServerUrl ||
    process.env.INTERNAL_SIGNAL_SERVER_URL ||
    process.env.SIGNAL_SERVER_URL ||
    'http://signal-server:8010'
  ).trim();
  const internalSignalUrl = (process.env.INTERNAL_SIGNAL_SERVER_URL || '').trim();
  const allowDemoMt5 =
    String(options.allowDemoMt5 ?? process.env.ALLOW_DEMO_MT5 ?? 'false').toLowerCase() === 'true';

  const memMb = Math.max(192, Number(options.memoryMb ?? process.env.CONTAINER_MEMORY_MB ?? 320));
  const cpus = Math.max(0.1, Number(options.cpus ?? process.env.CONTAINER_CPUS ?? 0.25));

  if (dryRun) {
    const mockContainers = new Map();

    return {
      mode: 'dry-run',

      async getFleetStatus() {
        const nodeStats = nodes.map((n) => {
          const owned = Array.from(mockContainers.values()).filter((c) => c.nodeId === n.id);
          return {
            nodeId: n.id,
            healthy: true,
            running: owned.filter((c) => c.status === 'RUNNING').length,
            total: owned.length,
            capacity: n.capacity,
          };
        });
        return {
          mode: 'dry-run',
          totalRunning: nodeStats.reduce((s, n) => s + n.running, 0),
          totalCapacity: nodeStats.reduce((s, n) => s + n.capacity, 0),
          nodes: nodeStats,
          containers: Array.from(mockContainers.values()).map((c) => ({
            accountKey: c.accountKey,
            role: c.role,
            nodeId: c.nodeId,
            containerId: c.containerId,
            name: c.name,
            status: c.status,
            createdAt: c.createdAt,
          })),
        };
      },

      async findContainer(accountKey) {
        const c = mockContainers.get(String(accountKey));
        if (!c) return null;
        return {
          accountKey: c.accountKey,
          role: c.role,
          nodeId: c.nodeId,
          containerId: c.containerId,
          name: c.name,
          status: c.status,
        };
      },

      async provisionContainer(spec) {
        const existing = mockContainers.get(spec.accountKey);
        let chosen = existing ? nodes.find((n) => n.id === existing.nodeId) : null;
        if (!chosen) {
          let bestRatio = Infinity;
          for (const n of nodes) {
            const count = Array.from(mockContainers.values()).filter((c) => c.nodeId === n.id).length;
            const ratio = count / Math.max(1, n.capacity);
            if (count < n.capacity && ratio < bestRatio) {
              bestRatio = ratio;
              chosen = n;
            }
          }
        }
        if (!chosen) {
          throw new Error('All MT5 fleet nodes are at full container capacity.');
        }

        const record = {
          accountKey: spec.accountKey,
          role: spec.role,
          nodeId: chosen.id,
          containerId: existing?.containerId || `dry_${crypto.randomBytes(6).toString('hex')}`,
          name: sanitizeContainerName(spec.role, spec.accountKey),
          status: 'RUNNING',
          createdAt: new Date().toISOString(),
        };
        mockContainers.set(spec.accountKey, record);
        return { ok: true, ...record };
      },

      async removeContainer(accountKey) {
        const existed = mockContainers.delete(String(accountKey));
        return { ok: true, removed: existed };
      },

      async close() {},
    };
  }

  async function listNodeContainers(node) {
    const filter = encodeURIComponent(JSON.stringify({ label: ['alphasync.managed=true'] }));
    const res = await dockerHttpRequest(
      node.endpoint,
      'GET',
      `/containers/json?all=true&filters=${filter}`
    );
    if (res.status < 200 || res.status >= 300 || !Array.isArray(res.data)) {
      throw new Error(`Node ${node.id} returned HTTP ${res.status}`);
    }
    return res.data.map((c) => ({
      containerId: c.Id,
      name: Array.isArray(c.Names) && c.Names[0] ? c.Names[0].replace(/^\//, '') : c.Id.slice(0, 12),
      accountKey: c.Labels?.['alphasync.accountKey'] || '',
      role: c.Labels?.['alphasync.role'] || '',
      nodeId: node.id,
      state: c.State || 'unknown',
      status: c.State === 'running' ? 'RUNNING' : 'STOPPED',
    }));
  }

  return {
    mode: 'docker',

    async getFleetStatus() {
      const results = await Promise.all(
        nodes.map(async (node) => {
          try {
            const list = await listNodeContainers(node);
            return {
              nodeId: node.id,
              healthy: true,
              running: list.filter((c) => c.status === 'RUNNING').length,
              total: list.length,
              capacity: node.capacity,
              containers: list,
            };
          } catch (err) {
            return {
              nodeId: node.id,
              healthy: false,
              running: 0,
              total: 0,
              capacity: node.capacity,
              error: err instanceof Error ? err.message : 'Unreachable',
              containers: [],
            };
          }
        })
      );

      return {
        mode: 'docker',
        totalRunning: results.reduce((s, n) => s + n.running, 0),
        totalCapacity: results.reduce((s, n) => s + (n.healthy ? n.capacity : 0), 0),
        nodes: results.map(({ containers: _c, ...rest }) => rest),
        containers: results.flatMap((n) => n.containers),
      };
    },

    async findContainer(accountKey) {
      const target = String(accountKey).trim();
      for (const node of nodes) {
        try {
          const list = await listNodeContainers(node);
          const found = list.find((c) => c.accountKey === target);
          if (found) return found;
        } catch {
          // continue checking remaining nodes
        }
      }
      return null;
    },

    async provisionContainer(spec) {
      // Remove existing container with same accountKey before re-creating with fresh creds
      let preferredNodeId = '';
      for (const node of nodes) {
        try {
          const list = await listNodeContainers(node);
          const match = list.find((c) => c.accountKey === spec.accountKey);
          if (match) {
            preferredNodeId = node.id;
            await dockerHttpRequest(
              node.endpoint,
              'DELETE',
              `/containers/${encodeURIComponent(match.containerId)}?force=true`
            );
          }
        } catch {
          // ignore unreachable node here; capacity pick checks health below
        }
      }

      // Select preferred node if healthy and below capacity, else least-loaded healthy node
      let targetNode = null;
      let bestRatio = Infinity;

      for (const node of nodes) {
        try {
          const list = await listNodeContainers(node);
          if (node.id === preferredNodeId && list.length < node.capacity) {
            targetNode = node;
            break;
          }
          const ratio = list.length / Math.max(1, node.capacity);
          if (list.length < node.capacity && ratio < bestRatio) {
            bestRatio = ratio;
            targetNode = node;
          }
        } catch {
          // skip unhealthy node
        }
      }

      if (!targetNode) {
        throw new Error('No healthy Docker fleet nodes with available capacity.');
      }

      const containerName = sanitizeContainerName(spec.role, spec.accountKey);
      const resolvedSignalUrl = internalSignalUrl || spec.signalServerUrl || defaultSignalUrl;
      const startupSymbol = resolveStartupSymbol(spec);
      const envList = [
        `ALPHASYNC_ROLE=${spec.role}`,
        `MT5_LOGIN=${spec.mt5Login}`,
        `MT5_SERVER=${spec.mt5Server}`,
        `MT5_PASSWORD=${spec.mt5Password}`,
        `SIGNAL_SERVER_URL=${resolvedSignalUrl}`,
        `SYNC_KEY=${spec.syncKey}`,
        `STRATEGY_ID=${spec.strategyId || ''}`,
        `ACCOUNT_KEY=${spec.accountKey}`,
        `COPIER_USER_ID=${spec.copierUserId || ''}`,
        `DEFAULT_SYMBOL=${startupSymbol}`,
        `ALLOW_DEMO_MT5=${allowDemoMt5 ? 'true' : 'false'}`,
      ];

      const createPayload = {
        Image: image,
        Env: envList,
        Labels: {
          'alphasync.managed': 'true',
          'alphasync.role': String(spec.role),
          'alphasync.accountKey': String(spec.accountKey),
          'alphasync.nodeId': targetNode.id,
        },
        HostConfig: {
          Memory: memMb * 1024 * 1024,
          NanoCpus: Math.round(cpus * 1e9),
          RestartPolicy: { Name: 'unless-stopped' },
          ...(dockerNetwork ? { NetworkMode: dockerNetwork } : {}),
        },
      };

      const createRes = await dockerHttpRequest(
        targetNode.endpoint,
        'POST',
        `/containers/create?name=${encodeURIComponent(containerName)}`,
        createPayload
      );

      if (createRes.status < 200 || createRes.status >= 300 || !createRes.data?.Id) {
        throw new Error(
          createRes.data?.message || `Failed to create container on ${targetNode.id} (HTTP ${createRes.status})`
        );
      }

      const containerId = createRes.data.Id;
      const startRes = await dockerHttpRequest(
        targetNode.endpoint,
        'POST',
        `/containers/${encodeURIComponent(containerId)}/start`
      );

      if (startRes.status !== 204 && startRes.status !== 304 && (startRes.status < 200 || startRes.status >= 300)) {
        throw new Error(
          startRes.data?.message || `Failed to start container ${containerId.slice(0, 12)} (HTTP ${startRes.status})`
        );
      }

      return {
        ok: true,
        accountKey: spec.accountKey,
        role: spec.role,
        nodeId: targetNode.id,
        containerId,
        name: containerName,
        status: 'RUNNING',
      };
    },

    async removeContainer(accountKey) {
      const target = String(accountKey).trim();
      let removed = false;
      for (const node of nodes) {
        try {
          const list = await listNodeContainers(node);
          const match = list.find((c) => c.accountKey === target);
          if (match) {
            const delRes = await dockerHttpRequest(
              node.endpoint,
              'DELETE',
              `/containers/${encodeURIComponent(match.containerId)}?force=true`
            );
            if (delRes.status === 204 || delRes.status === 404 || (delRes.status >= 200 && delRes.status < 300)) {
              removed = true;
            }
          }
        } catch {
          // ignore unreachable node during cleanup
        }
      }
      return { ok: true, removed };
    },

    async close() {},
  };
}
