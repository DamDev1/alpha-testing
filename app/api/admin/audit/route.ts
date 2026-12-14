import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import AuditLog from '@/models/AuditLog';
import Strategy from '@/models/Strategy';
import CopierAccount from '@/models/CopierAccount';
import User from '@/models/User';
import { buildFleetAccountKey, pingFleetHealth } from '@/lib/fleet';
import { recordAuditEvent } from '@/lib/audit';

function requireAdmin(req: NextRequest) {
  const cookieToken = req.cookies.get('token')?.value;
  const authHeader = req.headers.get('authorization');
  const token =
    cookieToken ||
    (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

  if (!token) return { error: 'Unauthorized', status: 401 as const };
  const user = verifyToken(token);
  if (!user) return { error: 'Unauthorized', status: 401 as const };
  if (user.role !== 'ADMIN') return { error: 'Forbidden', status: 403 as const };
  return { user };
}

function getRangeStart(range: string): Date {
  const now = Date.now();
  switch (range) {
    case '1h':
      return new Date(now - 60 * 60 * 1000);
    case '7d':
      return new Date(now - 7 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now - 30 * 24 * 60 * 60 * 1000);
    case '24h':
    default:
      return new Date(now - 24 * 60 * 60 * 1000);
  }
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await connectToDatabase();

    const params = req.nextUrl.searchParams;
    const category = (params.get('category') || 'ALL').toUpperCase();
    const level = (params.get('level') || 'ALL').toUpperCase();
    const statusGroup = (params.get('statusGroup') || 'ALL').toUpperCase();
    const range = params.get('range') || '24h';
    const search = (params.get('search') || '').trim();
    const includeFleet = params.get('pingFleet') !== '0';
    const limitRaw = Number(params.get('limit') || 100);
    const limit = Math.min(200, Math.max(10, Number.isFinite(limitRaw) ? limitRaw : 100));

    const since = getRangeStart(range);
    const baseTimeFilter: Record<string, unknown> = {
      createdAt: { $gte: since },
    };

    const query: Record<string, unknown> = { ...baseTimeFilter };

    if (
      category !== 'ALL' &&
      ['API', 'FLEET', 'PAYMENT', 'ADMIN', 'AUTH', 'SYSTEM'].includes(category)
    ) {
      query.category = category;
    }

    if (level !== 'ALL' && ['INFO', 'WARN', 'ERROR'].includes(level)) {
      query.level = level;
    }

    if (statusGroup === '2XX') {
      query.statusCode = { $gte: 200, $lt: 300 };
    } else if (statusGroup === '4XX') {
      query.statusCode = { $gte: 400, $lt: 500 };
    } else if (statusGroup === '5XX') {
      query.$or = [{ statusCode: { $gte: 500 } }, { statusCode: 0 }];
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      const searchCond = {
        $or: [
          { route: rx },
          { summary: rx },
          { errorMessage: rx },
          { actorEmail: rx },
          { method: rx },
        ],
      };
      if (query.$or) {
        query.$and = [{ $or: query.$or }, searchCond];
        delete query.$or;
      } else {
        query.$or = searchCond.$or;
      }
    }

    const [logs, summaryAgg] = await Promise.all([
      AuditLog.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
      AuditLog.aggregate<{
        _id: null;
        total: number;
        errors: number;
        warnings: number;
        slow: number;
        avgDurationMs: number;
      }>([
        { $match: baseTimeFilter },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            errors: {
              $sum: {
                $cond: [
                  {
                    $or: [
                      { $eq: ['$level', 'ERROR'] },
                      { $gte: ['$statusCode', 500] },
                      { $eq: ['$statusCode', 0] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            warnings: {
              $sum: {
                $cond: [{ $eq: ['$level', 'WARN'] }, 1, 0],
              },
            },
            slow: {
              $sum: {
                $cond: [{ $gte: ['$durationMs', 2000] }, 1, 0],
              },
            },
            avgDurationMs: { $avg: '$durationMs' },
          },
        },
      ]),
    ]);

    const agg = summaryAgg[0] || {
      total: 0,
      errors: 0,
      warnings: 0,
      slow: 0,
      avgDurationMs: 0,
    };

    const errorRatePercent =
      agg.total > 0 ? Number(((agg.errors / agg.total) * 100).toFixed(1)) : 0;

    let fleetHealth = null;
    if (includeFleet) {
      const [liveProbe, strategies, copierAccounts, users] = await Promise.all([
        pingFleetHealth(),
        Strategy.find({})
          .select(
            'traderName strategyTitle mt5Login mt5Server verifiedStatus fleetStatus fleetLastHeartbeatAt balance equity'
          )
          .sort({ updatedAt: -1 })
          .lean(),
        CopierAccount.find({})
          .select(
            'userId accountName login server status fleetStatus fleetLastHeartbeatAt lastSyncTime connectedTraderName balance equity'
          )
          .sort({ updatedAt: -1 })
          .lean(),
        User.find({ role: 'COPIER' }).select('name email').lean(),
      ]);

      const userMap = new Map(
        users.map((u) => [String(u._id), { name: u.name, email: u.email }])
      );
      const runningSet = new Set(liveProbe.runningContainerKeys);
      const nowMs = Date.now();
      const FRESH_HEARTBEAT_MS = 3 * 60 * 1000;

      const masterAccounts = strategies.map((s) => {
        const key = buildFleetAccountKey('MASTER', s.mt5Login, s.mt5Server);
        const hbMs = s.fleetLastHeartbeatAt
          ? new Date(s.fleetLastHeartbeatAt).getTime()
          : 0;
        const freshHeartbeat = hbMs > 0 && nowMs - hbMs <= FRESH_HEARTBEAT_MS;
        const running =
          runningSet.has(key) ||
          s.fleetStatus === 'RUNNING' ||
          freshHeartbeat;
        const errored = s.fleetStatus === 'ERROR';
        return {
          id: String(s._id),
          role: 'MASTER' as const,
          label: s.traderName,
          subLabel: s.strategyTitle,
          login: s.mt5Login,
          server: s.mt5Server,
          verifiedStatus: s.verifiedStatus,
          fleetStatus: s.fleetStatus || 'NONE',
          health: errored
            ? ('ERROR' as const)
            : running
              ? ('ONLINE' as const)
              : ('OFFLINE' as const),
          lastHeartbeatAt: s.fleetLastHeartbeatAt
            ? new Date(s.fleetLastHeartbeatAt).toISOString()
            : null,
          equity: s.equity ?? s.balance ?? 0,
        };
      });

      const copierNodes = copierAccounts.map((acc) => {
        const owner = userMap.get(String(acc.userId));
        const key = buildFleetAccountKey('COPIER', acc.login, acc.server);
        const hbMs = acc.fleetLastHeartbeatAt
          ? new Date(acc.fleetLastHeartbeatAt).getTime()
          : acc.lastSyncTime
            ? new Date(acc.lastSyncTime).getTime()
            : 0;
        const freshHeartbeat = hbMs > 0 && nowMs - hbMs <= FRESH_HEARTBEAT_MS;
        const errored =
          acc.status === 'AUTH_ERROR' || acc.fleetStatus === 'ERROR';
        const running =
          !errored &&
          (runningSet.has(key) ||
            acc.fleetStatus === 'RUNNING' ||
            acc.status === 'ONLINE' ||
            freshHeartbeat);

        return {
          id: String(acc._id),
          userId: String(acc.userId),
          role: 'COPIER' as const,
          label: owner?.name || acc.accountName || `MT5 #${acc.login}`,
          subLabel: owner?.email || acc.connectedTraderName || '',
          connectedTraderName: acc.connectedTraderName || null,
          login: acc.login,
          server: acc.server,
          accountStatus: acc.status,
          fleetStatus: acc.fleetStatus || 'NONE',
          health: errored
            ? ('ERROR' as const)
            : running
              ? ('ONLINE' as const)
              : ('OFFLINE' as const),
          lastHeartbeatAt: hbMs > 0 ? new Date(hbMs).toISOString() : null,
          equity: acc.equity ?? acc.balance ?? 0,
        };
      });

      const allAgents = [...masterAccounts, ...copierNodes];
      fleetHealth = {
        ...liveProbe,
        counts: {
          total: allAgents.length,
          online: allAgents.filter((a) => a.health === 'ONLINE').length,
          offline: allAgents.filter((a) => a.health === 'OFFLINE').length,
          errored: allAgents.filter((a) => a.health === 'ERROR').length,
          masters: masterAccounts.length,
          copiers: copierNodes.length,
        },
        masters: masterAccounts,
        copiers: copierNodes,
      };
    }

    return NextResponse.json({
      range,
      summary: {
        total: agg.total,
        errors: agg.errors,
        warnings: agg.warnings,
        slow: agg.slow,
        avgDurationMs: Math.round(agg.avgDurationMs || 0),
        errorRatePercent,
      },
      logs: logs.map((l) => ({
        id: String(l._id),
        category: l.category,
        level: l.level,
        method: l.method,
        route: l.route,
        statusCode: l.statusCode,
        durationMs: l.durationMs,
        actorId: l.actorId || null,
        actorEmail: l.actorEmail || null,
        actorRole: l.actorRole,
        ip: l.ip || null,
        summary: l.summary,
        errorMessage: l.errorMessage || null,
        metadata: l.metadata || null,
        createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : new Date().toISOString(),
      })),
      fleetHealth,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to load audit logs.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAdmin(req);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await connectToDatabase();
    const mode = req.nextUrl.searchParams.get('mode') || 'info';

    const filter = mode === 'all' ? {} : { level: 'INFO' as const };
    const result = await AuditLog.deleteMany(filter);

    await recordAuditEvent({
      category: 'ADMIN',
      level: 'INFO',
      method: 'DELETE',
      route: '/api/admin/audit',
      statusCode: 200,
      actorId: auth.user.userId,
      actorEmail: auth.user.email,
      actorRole: 'ADMIN',
      summary: `Admin cleared ${result.deletedCount} ${mode === 'all' ? 'audit' : 'routine INFO'} logs`,
    });

    return NextResponse.json({
      ok: true,
      deletedCount: result.deletedCount,
      message: `Cleared ${result.deletedCount} log ${result.deletedCount === 1 ? 'entry' : 'entries'}.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Failed to clear audit logs.',
      },
      { status: 500 }
    );
  }
}
