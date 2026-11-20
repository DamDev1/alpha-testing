import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createFleetDriver } from './dockerClient.js';

const MAX_BODY_BYTES = 256 * 1024;

function extractBearerToken(req) {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const xKey = req.headers['x-api-key'];
  if (typeof xKey === 'string') return xKey.trim();
  return '';
}

function safeEqual(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) throw new Error('Payload too large');
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

export async function createOrchestratorServer(config = {}) {
  const apiKey =
    config.apiKey ??
    process.env.FLEET_API_KEY?.trim() ??
    process.env.WORKER_API_KEY?.trim() ??
    '';

  const driver = createFleetDriver(config);
  const startedAt = Date.now();

  const isAuthorized = (req) => {
    if (!apiKey) return true;
    return safeEqual(extractBearerToken(req), apiKey);
  };

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const method = (req.method || 'GET').toUpperCase();

    try {
      if (method === 'GET' && pathname === '/health') {
        const status = await driver.getFleetStatus();
        return sendJson(res, 200, {
          ok: true,
          service: 'alphasync-fleet-orchestrator',
          driverMode: driver.mode,
          totalRunning: status.totalRunning,
          totalCapacity: status.totalCapacity,
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        });
      }

      if (!isAuthorized(req)) {
        return sendJson(res, 401, { error: 'Unauthorized' });
      }

      if (method === 'GET' && pathname === '/containers/status') {
        const status = await driver.getFleetStatus();
        return sendJson(res, 200, { ok: true, ...status });
      }

      if (method === 'POST' && pathname === '/containers/provision') {
        const body = await readJsonBody(req);
        const role = String(body.role || '').toUpperCase().trim();
        const accountKey = String(body.accountKey || '').trim();
        const mt5Login = String(body.mt5Login || '').trim();
        const mt5Server = String(body.mt5Server || '').trim();
        const mt5Password = String(body.mt5Password || '');
        const syncKey = String(body.syncKey || '').trim();

        if (!['MASTER', 'COPIER'].includes(role) || !accountKey || !mt5Login || !mt5Server || !mt5Password || !syncKey) {
          return sendJson(res, 400, {
            error: 'role (MASTER|COPIER), accountKey, mt5Login, mt5Server, mt5Password, and syncKey are required.',
          });
        }
        if (role === 'MASTER' && !body.strategyId) {
          return sendJson(res, 400, { error: 'strategyId is required for MASTER containers.' });
        }

        const provisioned = await driver.provisionContainer({
          role,
          accountKey,
          mt5Login,
          mt5Server,
          mt5Password,
          syncKey,
          strategyId: body.strategyId ? String(body.strategyId) : '',
          copierUserId: body.copierUserId ? String(body.copierUserId) : '',
          signalServerUrl: body.signalServerUrl ? String(body.signalServerUrl) : '',
          startupSymbol: body.startupSymbol ? String(body.startupSymbol).trim() : '',
        });

        return sendJson(res, 200, provisioned);
      }

      if (pathname.startsWith('/containers/')) {
        const accountKey = decodeURIComponent(pathname.slice('/containers/'.length)).trim();
        if (!accountKey || accountKey.includes('/')) {
          return sendJson(res, 404, { error: 'Not found' });
        }

        if (method === 'GET') {
          const found = await driver.findContainer(accountKey);
          if (!found) return sendJson(res, 404, { error: 'Container not found' });
          return sendJson(res, 200, { ok: true, container: found });
        }

        if (method === 'DELETE') {
          const result = await driver.removeContainer(accountKey);
          return sendJson(res, 200, result);
        }
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Orchestrator error';
      return sendJson(res, 500, { error: message });
    }
  });

  async function start(port = Number(process.env.PORT || 8011), host = process.env.HOST || '0.0.0.0') {
    await new Promise((resolve) => {
      server.listen(port, host, resolve);
    });
    const addr = server.address();
    return {
      port: typeof addr === 'object' && addr ? addr.port : port,
      host,
    };
  }

  async function stop() {
    await driver.close?.();
    await new Promise((resolve) => server.close(resolve));
  }

  return {
    server,
    driver,
    start,
    stop,
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  createOrchestratorServer()
    .then(async (srv) => {
      const { port, host } = await srv.start();
      console.log(
        `AlphaSync Fleet Orchestrator listening on http://${host}:${port} (driver=${srv.driver.mode})`
      );
      const shutdown = async () => {
        await srv.stop();
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start Fleet Orchestrator:', err);
      process.exit(1);
    });
}
