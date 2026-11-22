import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { getSignalServerUrl, isFleetExecutionEnabled } from '@/lib/fleet';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SSE_HEADERS = {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

function disconnectedStream() {
  return new Response('retry: 3000\ndata: {"type":"disconnected"}\n\n', {
    status: 200,
    headers: SSE_HEADERS,
  });
}

function shouldForwardEvent(rawFrame: string, userId: string, role: string): boolean {
  const dataLines = rawFrame
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).trim());

  if (dataLines.length === 0) {
    // Keepalive comments (`: keepalive`) are safe for all clients
    return true;
  }

  let parsed: { type?: string; data?: { copierUserId?: string } };
  try {
    parsed = JSON.parse(dataLines.join('\n'));
  } catch {
    return false;
  }

  if (parsed.type === 'copier_updated' || parsed.type === 'trade_event') {
    if (role === 'ADMIN') return true;
    const ownerId = parsed.data?.copierUserId;
    return Boolean(ownerId && ownerId === userId);
  }

  return true;
}

export async function GET(req: NextRequest) {
  const token = req.cookies.get('token')?.value;
  const authHeader = req.headers.get('authorization');
  const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
  const user = actualToken ? verifyToken(actualToken) : null;

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const signalServerUrl = getSignalServerUrl();
  const useFleetEvents = isFleetExecutionEnabled() && Boolean(signalServerUrl);
  const workerUrl = (process.env.MT5_WORKER_URL || 'http://localhost:8009').replace(/\/$/, '');
  const upstreamUrl = useFleetEvents
    ? `${signalServerUrl}/events?userId=${encodeURIComponent(user.userId)}&role=${encodeURIComponent(user.role)}`
    : `${workerUrl}/events`;
  const upstreamKey = useFleetEvents
    ? process.env.FLEET_API_KEY?.trim() || process.env.WORKER_API_KEY?.trim()
    : process.env.WORKER_API_KEY;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        Accept: 'text/event-stream',
        ...(upstreamKey ? { Authorization: `Bearer ${upstreamKey}` } : {}),
      },
      cache: 'no-store',
      signal: req.signal,
    });

    if (!upstream.ok || !upstream.body) {
      return disconnectedStream();
    }

    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let buffer = '';

    const filteredStream = upstream.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          buffer += decoder.decode(chunk, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            if (!frame.trim()) continue;
            if (shouldForwardEvent(frame, user.userId, user.role)) {
              controller.enqueue(encoder.encode(`${frame}\n\n`));
            }
          }
        },
        flush(controller) {
          if (buffer.trim() && shouldForwardEvent(buffer, user.userId, user.role)) {
            controller.enqueue(encoder.encode(`${buffer}\n\n`));
          }
        },
      })
    );

    return new Response(filteredStream, {
      status: 200,
      headers: SSE_HEADERS,
    });
  } catch {
    return disconnectedStream();
  }
}
