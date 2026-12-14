import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import AuditLog, {
  AuditActorRole,
  AuditCategory,
  AuditLevel,
} from '@/models/AuditLog';

const SENSITIVE_KEY_PATTERN =
  /pass|secret|token|cookie|authorization|jwt|otp|encrypted|^(iv|tag)$|pin|cvv|card|apikey|synckey|private|credential/i;

const SLOW_REQUEST_MS = 2000;
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function truncateString(val: string, maxLen = 400): string {
  if (val.length <= maxLen) return val;
  return `${val.slice(0, maxLen)}…`;
}

export function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 4) return '[Truncated]';

  if (typeof value === 'string') {
    return truncateString(value);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 15).map((item) => sanitizeAuditValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 25);
    for (const [key, val] of entries) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeAuditValue(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export interface RecordAuditInput {
  category: AuditCategory;
  level?: AuditLevel;
  method: string;
  route: string;
  statusCode: number;
  durationMs?: number;
  actorId?: string;
  actorEmail?: string;
  actorRole?: AuditActorRole;
  ip?: string;
  summary: string;
  errorMessage?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Non-blocking audit writer. Never throws into calling routes or fleet tasks.
 */
export async function recordAuditEvent(input: RecordAuditInput): Promise<void> {
  try {
    await connectToDatabase();

    const level: AuditLevel =
      input.level ??
      (input.statusCode >= 500 || input.statusCode === 0
        ? 'ERROR'
        : input.statusCode >= 400 || (input.durationMs ?? 0) >= SLOW_REQUEST_MS
          ? 'WARN'
          : 'INFO');

    await AuditLog.create({
      category: input.category,
      level,
      method: input.method.toUpperCase(),
      route: truncateString(input.route, 200),
      statusCode: input.statusCode,
      durationMs: Math.max(0, Math.round(input.durationMs ?? 0)),
      actorId: input.actorId,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole ?? 'GUEST',
      ip: input.ip,
      summary: truncateString(input.summary, 280),
      errorMessage: input.errorMessage
        ? truncateString(input.errorMessage, 500)
        : undefined,
      metadata: input.metadata
        ? (sanitizeAuditValue(input.metadata) as Record<string, unknown>)
        : undefined,
    });
  } catch {
    // Never interrupt live user traffic if audit DB write fails
  }
}

function inferCategory(pathname: string): AuditCategory {
  if (pathname.startsWith('/api/admin')) return 'ADMIN';
  if (pathname.startsWith('/api/auth')) return 'AUTH';
  if (
    pathname.startsWith('/api/wallet') ||
    pathname.startsWith('/api/payments') ||
    pathname.startsWith('/api/webhooks')
  ) {
    return 'PAYMENT';
  }
  if (
    pathname.startsWith('/api/fleet') ||
    pathname.startsWith('/api/copier/connect-mt5') ||
    pathname.startsWith('/api/strategies/connect') ||
    pathname.startsWith('/api/strategies/sync')
  ) {
    return 'FLEET';
  }
  if (pathname.startsWith('/api/cron')) return 'SYSTEM';
  return 'API';
}

function extractActor(req: NextRequest): {
  actorId?: string;
  actorEmail?: string;
  actorRole: AuditActorRole;
} {
  const cookieToken = req.cookies.get('token')?.value;
  const authHeader = req.headers.get('authorization');
  const token =
    cookieToken ||
    (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

  if (!token) {
    return { actorRole: 'GUEST' };
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    return { actorRole: 'GUEST' };
  }

  const role: AuditActorRole =
    decoded.role === 'ADMIN' ||
    decoded.role === 'TRADER' ||
    decoded.role === 'COPIER'
      ? decoded.role
      : 'GUEST';

  return {
    actorId: decoded.userId,
    actorEmail: decoded.email,
    actorRole: role,
  };
}

function extractIp(req: NextRequest): string | undefined {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip');
  return realIp?.trim() || undefined;
}

export interface WithAuditOptions {
  category?: AuditCategory;
  routeLabel?: string;
  /** Default false: Option A logs all mutations + all 4xx/5xx + slow requests (>2s). */
  logSuccessReads?: boolean;
}

type RouteHandlerNoCtx = (
  req: NextRequest
) => Promise<Response | NextResponse> | Response | NextResponse;

type RouteHandlerWithCtx<TCtx> = (
  req: NextRequest,
  context: TCtx
) => Promise<Response | NextResponse> | Response | NextResponse;

export function withAudit(
  handler: RouteHandlerNoCtx,
  options?: WithAuditOptions
): RouteHandlerNoCtx;
export function withAudit<TCtx>(
  handler: RouteHandlerWithCtx<TCtx>,
  options?: WithAuditOptions
): RouteHandlerWithCtx<TCtx>;
export function withAudit<TCtx>(
  handler: RouteHandlerWithCtx<TCtx>,
  options: WithAuditOptions = {}
): RouteHandlerWithCtx<TCtx> {
  return async (req: NextRequest, context: TCtx) => {
    const startMs = Date.now();
    const method = (req.method || 'GET').toUpperCase();
    const pathname = req.nextUrl?.pathname || options.routeLabel || '/api';
    const route = options.routeLabel || pathname;
    const category = options.category || inferCategory(pathname);
    const actor = extractActor(req);
    const ip = extractIp(req);

    // Safely peek small JSON request bodies on mutations (redacted) without consuming req body
    let reqSummary: Record<string, unknown> | undefined;
    if (MUTATION_METHODS.has(method)) {
      try {
        const contentType = req.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const cloned = req.clone();
          const rawBody: unknown = await cloned.json();
          if (rawBody && typeof rawBody === 'object') {
            reqSummary = sanitizeAuditValue(rawBody) as Record<string, unknown>;
          }
        }
      } catch {
        // ignore non-json or empty body
      }
    }

    try {
      const response = await handler(req, context);
      const durationMs = Date.now() - startMs;
      const statusCode = response.status;

      const isMutation = MUTATION_METHODS.has(method);
      const isErrorOrWarn = statusCode >= 400;
      const isSlow = durationMs >= SLOW_REQUEST_MS;
      const shouldLog =
        isErrorOrWarn || isSlow || isMutation || Boolean(options.logSuccessReads);

      if (shouldLog) {
        let errorMessage: string | undefined;
        let responseMessage: string | undefined;

        try {
          const ct = response.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const payload = (await response.clone().json()) as Record<
              string,
              unknown
            >;
            if (typeof payload?.error === 'string') {
              errorMessage = payload.error;
            }
            if (typeof payload?.message === 'string') {
              responseMessage = payload.message;
            }
          }
        } catch {
          // ignore unparseable response
        }

        const summary = errorMessage
          ? `${method} ${route} failed (${statusCode}): ${errorMessage}`
          : responseMessage
            ? `${method} ${route} (${statusCode}): ${responseMessage}`
            : isSlow
              ? `Slow response on ${method} ${route} (${durationMs}ms)`
              : `${method} ${route} completed (${statusCode})`;

        void recordAuditEvent({
          category,
          method,
          route,
          statusCode,
          durationMs,
          actorId: actor.actorId,
          actorEmail:
            actor.actorEmail ||
            (typeof reqSummary?.email === 'string'
              ? reqSummary.email
              : undefined),
          actorRole: actor.actorRole,
          ip,
          summary,
          errorMessage,
          metadata: {
            query: req.nextUrl?.search || undefined,
            request: reqSummary,
            slow: isSlow || undefined,
          },
        });
      }

      return response;
    } catch (err: unknown) {
      const durationMs = Date.now() - startMs;
      const errorMessage =
        err instanceof Error ? err.message : 'Unhandled API error';

      void recordAuditEvent({
        category,
        level: 'ERROR',
        method,
        route,
        statusCode: 500,
        durationMs,
        actorId: actor.actorId,
        actorEmail:
          actor.actorEmail ||
          (typeof reqSummary?.email === 'string'
            ? reqSummary.email
            : undefined),
        actorRole: actor.actorRole,
        ip,
        summary: `Unhandled exception on ${method} ${route}`,
        errorMessage,
        metadata: {
          query: req.nextUrl?.search || undefined,
          request: reqSummary,
        },
      });

      throw err;
    }
  };
}
