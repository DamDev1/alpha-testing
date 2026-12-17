import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

/**
 * Writes an INI or EA preset file in MT5's native UTF-16LE with BOM + CRLF line endings.
 */
export function writeUtf16LeFile(filePath, content) {
  const normalized = String(content).replace(/\r?\n/g, '\r\n');
  const bom = Buffer.from([0xff, 0xfe]);
  const body = Buffer.from(normalized, 'utf16le');
  fs.writeFileSync(filePath, Buffer.concat([bom, body]), { mode: 0o600 });
}

function sanitizeRoomName(role, accountKey) {
  const safeRole = String(role || 'COPIER').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const safeKey = String(accountKey || 'unknown').replace(/[^a-zA-Z0-9_.-]/g, '_');
  return `alphasync-${safeRole}-${safeKey}`.slice(0, 64);
}

export function discoverMt5SourceDir(explicitDir) {
  const candidates = [];
  if (explicitDir && String(explicitDir).trim()) {
    candidates.push(String(explicitDir).trim());
  }
  if (process.env.MT5_SOURCE_DIR?.trim()) {
    candidates.push(process.env.MT5_SOURCE_DIR.trim());
  }

  candidates.push(
    'C:\\Program Files\\MetaTrader 5',
    'C:\\Program Files (x86)\\MetaTrader 5'
  );

  for (const base of ['C:\\Program Files', 'C:\\Program Files (x86)']) {
    try {
      const dirs = fs.readdirSync(base, { withFileTypes: true });
      for (const d of dirs) {
        if (d.isDirectory() && /MetaTrader|MT5/i.test(d.name)) {
          candidates.push(path.join(base, d.name));
        }
      }
    } catch {
      // ignore missing directory
    }
  }

  for (const dir of candidates) {
    try {
      if (fs.existsSync(path.join(dir, 'terminal64.exe'))) {
        return dir;
      }
    } catch {
      // skip invalid path
    }
  }

  throw new Error(
    'MetaTrader 5 installation (terminal64.exe) was not found. Set MT5_SOURCE_DIR to your MT5 folder.'
  );
}

export function findBestServersDat(mt5SourceDir) {
  const candidates = [];
  const appDataRoot = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const terminalRoot = path.join(appDataRoot, 'MetaQuotes', 'Terminal');

  try {
    const entries = fs.readdirSync(terminalRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const srvPath = path.join(terminalRoot, entry.name, 'config', 'servers.dat');
      if (fs.existsSync(srvPath)) {
        const stat = fs.statSync(srvPath);
        candidates.push({ file: srvPath, mtimeMs: stat.mtimeMs });
      }
    }
  } catch {
    // ignore missing AppData Terminal directory
  }

  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  if (candidates.length > 0) {
    return candidates[0].file;
  }

  for (const rel of ['Config/servers.dat', 'config/servers.dat']) {
    const fallback = path.join(mt5SourceDir, rel);
    if (fs.existsSync(fallback)) return fallback;
  }
  return null;
}

function readMetaEditorLog(logPath) {
  try {
    const raw = fs.readFileSync(logPath);
    if (raw.length >= 2 && raw[0] === 0xff && raw[1] === 0xfe) {
      return raw.subarray(2).toString('utf16le');
    }
    return raw.toString('utf8');
  } catch {
    return '';
  }
}

export async function ensureCompiledEas({
  mt5SourceDir,
  eaSourceDir,
  roomsRoot,
  skipCompile = false,
}) {
  const eaNames = [
    { role: 'MASTER', name: 'AlphaSync_Master' },
    { role: 'COPIER', name: 'AlphaSync_Copier' },
  ];

  const buildExpertsDir = path.join(roomsRoot, '_ea-build', 'MQL5', 'Experts', 'AlphaSync');
  fs.mkdirSync(buildExpertsDir, { recursive: true });
  const metaEditorExe = path.join(mt5SourceDir, 'MetaEditor64.exe');

  const compiled = {};

  for (const { role, name } of eaNames) {
    const srcMq5 = path.join(eaSourceDir, `${name}.mq5`);
    const prebuiltEx5 = path.join(eaSourceDir, `${name}.ex5`);
    const destMq5 = path.join(buildExpertsDir, `${name}.mq5`);
    const destEx5 = path.join(buildExpertsDir, `${name}.ex5`);
    const logPath = path.join(buildExpertsDir, `${name}.compile.log`);

    if (fs.existsSync(srcMq5)) {
      fs.copyFileSync(srcMq5, destMq5);
    }

    const srcMtime = fs.existsSync(srcMq5) ? fs.statSync(srcMq5).mtimeMs : 0;
    const preMtime = fs.existsSync(prebuiltEx5) ? fs.statSync(prebuiltEx5).mtimeMs : 0;
    const destMtime = fs.existsSync(destEx5) ? fs.statSync(destEx5).mtimeMs : 0;

    if (fs.existsSync(prebuiltEx5) && preMtime >= srcMtime) {
      fs.copyFileSync(prebuiltEx5, destEx5);
      compiled[role] = destEx5;
      continue;
    }

    if (fs.existsSync(destEx5) && destMtime >= srcMtime && fs.statSync(destEx5).size > 0) {
      compiled[role] = destEx5;
      continue;
    }

    if (skipCompile) {
      if (!fs.existsSync(destEx5)) {
        fs.writeFileSync(destEx5, Buffer.from('MOCK_EX5'));
      }
      compiled[role] = destEx5;
      continue;
    }

    if (!fs.existsSync(metaEditorExe)) {
      throw new Error(`MetaEditor64.exe not found at ${metaEditorExe} to compile ${name}.mq5`);
    }

    try {
      await execFileAsync(metaEditorExe, [`/compile:${destMq5}`, `/log:${logPath}`], {
        windowsHide: true,
        timeout: 60000,
      });
    } catch {
      // MetaEditor exits non-zero even on warnings or custom codes; inspect compiled .ex5 below
    }

    if (!fs.existsSync(destEx5) || fs.statSync(destEx5).size === 0) {
      const logText = readMetaEditorLog(logPath).slice(-600);
      throw new Error(`Failed to compile ${name}.mq5 via MetaEditor64.exe. ${logText}`);
    }

    compiled[role] = destEx5;
  }

  return compiled;
}

function buildCommonIni(signalServerUrl) {
  return [
    '[Common]',
    'NewsEnable=0',
    'MaxBars=5000',
    '',
    '[Experts]',
    'AllowLiveTrading=1',
    'AllowDllImport=1',
    'Enabled=1',
    'Account=0',
    'Profile=0',
    'WebRequest=1',
    `WebRequestUrl=${signalServerUrl}`,
    '',
  ].join('\r\n');
}

function buildPresetSet(spec, signalServerUrl, allowDemo) {
  return [
    '; Generated automatically by AlphaSync windows-local driver',
    `InpSignalServerUrl=${signalServerUrl}`,
    `InpSyncKey=${spec.syncKey}`,
    `InpStrategyId=${spec.strategyId || ''}`,
    `InpAccountKey=${spec.accountKey}`,
    `InpCopierUserId=${spec.copierUserId || ''}`,
    'InpFallbackStrategyIds=',
    'InpHeartbeatSec=5',
    'InpPollMs=250',
    'InpSnapshotSec=3',
    'InpMagicBase=999111',
    'InpMaxSlippagePoints=30',
    `InpAllowDemo=${allowDemo ? 'true' : 'false'}`,
    '',
  ].join('\r\n');
}

function parseSymbolFromStartIni(startIniPath) {
  try {
    if (!fs.existsSync(startIniPath)) return '';
    const buf = fs.readFileSync(startIniPath);
    const text =
      buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe
        ? buf.subarray(2).toString('utf16le')
        : buf.toString('utf8');
    const match = text.match(/^\s*Symbol\s*=\s*([^\r\n]+)/im);
    return match ? match[1].trim() : '';
  } catch {
    return '';
  }
}

function resolveStartupSymbol(spec, existing, startIniPath) {
  const specSym = spec.startupSymbol ? String(spec.startupSymbol).trim() : '';
  const existingSym = existing?.startupSymbol ? String(existing.startupSymbol).trim() : '';
  const diskSym = !specSym && !existingSym ? parseSymbolFromStartIni(startIniPath) : '';
  const candidate = specSym || existingSym || diskSym;
  const isExness = /exness/i.test(String(spec.mt5Server || ''));
  if ((!candidate || candidate.toUpperCase() === 'EURUSD') && isExness) {
    return 'EURUSDm';
  }
  return candidate || 'EURUSD';
}

function buildStartIni(spec, eaName, signalServerUrl) {
  const symbol = (spec.startupSymbol || 'EURUSD').trim() || 'EURUSD';
  return [
    '[Common]',
    `Login=${spec.mt5Login}`,
    `Password=${spec.mt5Password}`,
    `Server=${spec.mt5Server}`,
    'KeepPrivate=1',
    'NewsEnable=0',
    'CertInstall=1',
    'ProxyEnable=0',
    '',
    '[StartUp]',
    `Expert=AlphaSync\\${eaName}`,
    'ExpertParameters=alphasync.set',
    `Symbol=${symbol}`,
    'Period=M15',
    '',
    '[Experts]',
    'AllowLiveTrading=1',
    'AllowDllImport=1',
    'Enabled=1',
    'Account=0',
    'Profile=0',
    'WebRequest=1',
    `WebRequestUrl=${signalServerUrl}`,
    '',
  ].join('\r\n');
}

function scrubStartIni(roomDir) {
  try {
    const startIni = path.join(roomDir, 'mt5-start.ini');
    if (fs.existsSync(startIni)) {
      fs.unlinkSync(startIni);
    }
  } catch {
    // ignore cleanup failures
  }
}

async function stopChildProcess(child) {
  if (!child) return;
  const pid = child.pid;
  try {
    child.kill('SIGTERM');
  } catch {
    // ignore
  }

  if (process.platform === 'win32' && pid) {
    try {
      await execFileAsync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        windowsHide: true,
        timeout: 5000,
      });
    } catch {
      // process may already have exited
    }
  }
}

async function stopRoomProcessByExePath(destExe, skipCompile) {
  if (skipCompile || process.platform !== 'win32' || !destExe) return;
  const escaped = path.resolve(destExe).toLowerCase().replace(/'/g, "''");
  const psCmd = `Get-Process -Name terminal64 -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.ToLower() -eq '${escaped}' } | Stop-Process -Force -ErrorAction SilentlyContinue`;
  try {
    await execFileAsync('powershell.exe', ['-NoProfile', '-Command', psCmd], {
      windowsHide: true,
      timeout: 8000,
    });
  } catch {
    // ignore if no matching process or already exited
  }
}

async function findRunningRoomPid(destExe, skipCompile) {
  if (skipCompile || process.platform !== 'win32' || !destExe) return 0;
  const escaped = path.resolve(destExe).toLowerCase().replace(/'/g, "''");
  const psCmd = `(Get-Process -Name terminal64 -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.ToLower() -eq '${escaped}' } | Select-Object -First 1 -ExpandProperty Id)`;
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-Command', psCmd],
      {
        windowsHide: true,
        timeout: 5000,
      }
    );
    const pid = Number(String(stdout || '').trim());
    return Number.isFinite(pid) && pid > 0 ? pid : 0;
  } catch {
    return 0;
  }
}

function findBestTerminalExe(mt5SourceDir, roomsRoot) {
  const baseExe = path.join(mt5SourceDir, 'terminal64.exe');
  let bestPath = baseExe;
  let bestMtime = 0;

  try {
    if (fs.existsSync(baseExe)) {
      const st = fs.statSync(baseExe);
      if (st.size > 0) bestMtime = st.mtimeMs;
    }
  } catch {
    // ignore
  }

  try {
    const entries = fs.readdirSync(roomsRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
      const candExe = path.join(roomsRoot, entry.name, 'terminal64.exe');
      if (!fs.existsSync(candExe)) continue;
      const st = fs.statSync(candExe);
      if (st.size > 0 && st.mtimeMs > bestMtime) {
        bestMtime = st.mtimeMs;
        bestPath = candExe;
      }
    }
  } catch {
    // ignore missing or unreadable roomsRoot
  }

  return bestPath;
}

export function createWindowsLocalDriver(options = {}) {
  const roomsRoot = path.resolve(
    options.roomsDir ||
      process.env.WINDOWS_ROOMS_DIR?.trim() ||
      path.join(REPO_ROOT, 'fleet', '.local-rooms')
  );
  const eaSourceDir = path.resolve(
    options.eaSourceDir || path.join(REPO_ROOT, 'mt5-ea')
  );
  const defaultSignalUrl = (
    options.signalServerUrl ||
    process.env.SIGNAL_SERVER_URL ||
    'http://127.0.0.1:8010'
  ).trim();

  // Local laptop testing defaults to allowing demo accounts unless explicitly set to 'false'
  const rawAllowDemo = options.allowDemoMt5 ?? process.env.ALLOW_DEMO_MT5;
  const allowDemoMt5 =
    rawAllowDemo === undefined || rawAllowDemo === ''
      ? true
      : String(rawAllowDemo).toLowerCase() !== 'false';

  const maxRooms = Math.max(
    1,
    Number(options.maxRooms ?? process.env.WINDOWS_MAX_ROOMS ?? 20)
  );
  const hideWindows =
    String(options.hideWindows ?? process.env.WINDOWS_HIDE_TERMINALS ?? 'false').toLowerCase() ===
    'true';
  const nodeId = options.nodeId || 'windows-laptop';
  const skipCompile = Boolean(options.skipCompile);
  const spawnFn = options.spawnFn || spawn;

  let cachedMt5SourceDir = options.mt5SourceDir ? String(options.mt5SourceDir).trim() : '';
  const rooms = new Map();

  function getMt5SourceDir() {
    if (!cachedMt5SourceDir) {
      cachedMt5SourceDir = discoverMt5SourceDir(options.mt5SourceDir);
    }
    return cachedMt5SourceDir;
  }

  return {
    mode: 'windows-local',

    async getFleetStatus() {
      const list = Array.from(rooms.values()).map((r) => ({
        accountKey: r.accountKey,
        role: r.role,
        nodeId,
        containerId: r.containerId,
        name: r.name,
        pid: r.pid,
        status: r.status,
        createdAt: r.createdAt,
      }));
      const running = list.filter((c) => c.status === 'RUNNING').length;
      return {
        mode: 'windows-local',
        totalRunning: running,
        totalCapacity: maxRooms,
        nodes: [
          {
            nodeId,
            healthy: true,
            running,
            total: list.length,
            capacity: maxRooms,
          },
        ],
        containers: list,
      };
    },

    async findContainer(accountKey) {
      const r = rooms.get(String(accountKey).trim());
      if (!r) return null;
      return {
        accountKey: r.accountKey,
        role: r.role,
        nodeId,
        containerId: r.containerId,
        name: r.name,
        pid: r.pid,
        status: r.status,
      };
    },

    async provisionContainer(spec) {
      const accountKey = String(spec.accountKey).trim();
      const role = String(spec.role || 'COPIER').toUpperCase().trim() === 'MASTER'
        ? 'MASTER'
        : 'COPIER';

      const roomName = sanitizeRoomName(role, accountKey);
      const roomDir = path.join(roomsRoot, roomName);
      const configDir = path.join(roomDir, 'config');
      const expertsDir = path.join(roomDir, 'MQL5', 'Experts', 'AlphaSync');
      const presetsDir = path.join(roomDir, 'MQL5', 'Presets');
      const destExe = path.join(roomDir, 'terminal64.exe');

      const existing = rooms.get(accountKey);
      if (!existing) {
        const runningCount = Array.from(rooms.values()).filter(
          (r) => r.status === 'RUNNING'
        ).length;
        if (runningCount >= maxRooms) {
          throw new Error(`Windows local capacity (${maxRooms} rooms) reached.`);
        }
      } else {
        existing.stopping = true;
        for (const t of existing.exitTimers || []) clearTimeout(t);
        if (existing.child) {
          await stopChildProcess(existing.child);
        }
      }

      // Kill any orphaned or LiveUpdate-spawned terminal64.exe in this room directory
      await stopRoomProcessByExePath(destExe, skipCompile);

      const mt5SourceDir = getMt5SourceDir();
      fs.mkdirSync(roomsRoot, { recursive: true });

      const compiledEas = await ensureCompiledEas({
        mt5SourceDir,
        eaSourceDir,
        roomsRoot,
        skipCompile,
      });

      fs.mkdirSync(configDir, { recursive: true });
      fs.mkdirSync(expertsDir, { recursive: true });
      fs.mkdirSync(presetsDir, { recursive: true });

      // Copy newest terminal64.exe into the isolated room only when missing or older than source
      const srcExe = findBestTerminalExe(mt5SourceDir, roomsRoot);
      const srcStat = fs.statSync(srcExe);
      const destStat = fs.existsSync(destExe) ? fs.statSync(destExe) : null;
      const needsCopy =
        path.resolve(srcExe) !== path.resolve(destExe) &&
        (!destStat || (destStat.size !== srcStat.size && destStat.mtimeMs < srcStat.mtimeMs));
      if (needsCopy) {
        fs.copyFileSync(srcExe, destExe);
      }

      // Sync broker server registry (servers.dat ONLY — never accounts.dat).
      // Refresh whenever missing OR when desktop MT5 has a newer/larger servers.dat (newly added brokers).
      const destServers = path.join(configDir, 'servers.dat');
      const bestServers = findBestServersDat(mt5SourceDir);
      if (bestServers && path.resolve(bestServers) !== path.resolve(destServers)) {
        const srcSrvStat = fs.statSync(bestServers);
        const dstSrvStat = fs.existsSync(destServers) ? fs.statSync(destServers) : null;
        if (
          !dstSrvStat ||
          srcSrvStat.mtimeMs > dstSrvStat.mtimeMs + 1000 ||
          srcSrvStat.size > dstSrvStat.size
        ) {
          fs.copyFileSync(bestServers, destServers);
        }
      }

      // Copy compiled .ex5 EA binary for this room's role
      const eaName = role === 'MASTER' ? 'AlphaSync_Master' : 'AlphaSync_Copier';
      const compiledEx5 = compiledEas[role];
      if (!compiledEx5 || !fs.existsSync(compiledEx5)) {
        throw new Error(`Compiled EA binary missing for role ${role}`);
      }
      fs.copyFileSync(compiledEx5, path.join(expertsDir, `${eaName}.ex5`));

      const signalServerUrl = (spec.signalServerUrl || defaultSignalUrl).trim();
      const startIniPath = path.join(roomDir, 'mt5-start.ini');
      const startupSymbol = resolveStartupSymbol(spec, existing, startIniPath);

      writeUtf16LeFile(path.join(configDir, 'common.ini'), buildCommonIni(signalServerUrl));
      writeUtf16LeFile(
        path.join(presetsDir, 'alphasync.set'),
        buildPresetSet(spec, signalServerUrl, allowDemoMt5)
      );
      writeUtf16LeFile(startIniPath, buildStartIni({ ...spec, startupSymbol }, eaName, signalServerUrl));

      const child = spawnFn(destExe, ['/portable', `/config:${startIniPath}`], {
        cwd: roomDir,
        stdio: 'ignore',
        detached: false,
        windowsHide: hideWindows,
      });

      const containerId = existing?.containerId || `win_${crypto.randomBytes(6).toString('hex')}`;
      const record = {
        accountKey,
        role,
        nodeId,
        containerId,
        name: roomName,
        roomDir,
        destExe,
        startupSymbol,
        pid: child?.pid || 0,
        child,
        stopping: false,
        exitTimers: [],
        status: 'RUNNING',
        createdAt: new Date().toISOString(),
      };

      const scheduleLiveUpdateCheck = (delayMs) => {
        const timer = setTimeout(async () => {
          const liveCur = rooms.get(accountKey);
          if (!liveCur || liveCur.child !== child || liveCur.stopping) return;
          const respawnedPid = await findRunningRoomPid(destExe, skipCompile);
          if (respawnedPid > 0) {
            liveCur.pid = respawnedPid;
            liveCur.status = 'RUNNING';
          }
        }, delayMs);
        timer.unref?.();
        record.exitTimers.push(timer);
      };

      child?.on?.('exit', () => {
        const cur = rooms.get(accountKey);
        if (cur && cur.child === child) {
          cur.status = 'STOPPED';
          if (!cur.stopping && !skipCompile && process.platform === 'win32') {
            scheduleLiveUpdateCheck(4000);
            scheduleLiveUpdateCheck(12000);
          }
        }
      });
      child?.on?.('error', () => {
        const cur = rooms.get(accountKey);
        if (cur && cur.child === child) {
          cur.status = 'ERROR';
        }
      });

      rooms.set(accountKey, record);
      console.log(
        `[windows-local] Started ${role} MT5 room ${roomName} (login=${spec.mt5Login}, server=${spec.mt5Server}, pid=${record.pid})`
      );

      return {
        ok: true,
        accountKey,
        role,
        nodeId,
        containerId,
        name: roomName,
        pid: record.pid,
        status: 'RUNNING',
      };
    },

    async removeContainer(accountKey) {
      const key = String(accountKey).trim();
      const record = rooms.get(key);
      if (!record) {
        return { ok: true, removed: false };
      }
      record.stopping = true;
      for (const t of record.exitTimers || []) clearTimeout(t);
      if (record.child) {
        await stopChildProcess(record.child);
      }
      await stopRoomProcessByExePath(record.destExe, skipCompile);
      scrubStartIni(record.roomDir);
      rooms.delete(key);
      return { ok: true, removed: true };
    },

    async close() {
      const all = Array.from(rooms.values());
      for (const r of all) {
        r.stopping = true;
        for (const t of r.exitTimers || []) clearTimeout(t);
        if (r.child) {
          await stopChildProcess(r.child);
        }
        await stopRoomProcessByExePath(r.destExe, skipCompile);
        scrubStartIni(r.roomDir);
      }
      rooms.clear();
    },
  };
}
