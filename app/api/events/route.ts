import { NextRequest } from 'next/server';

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

export async function GET(req: NextRequest) {
  const workerUrl = (process.env.MT5_WORKER_URL || 'http://localhost:8009').replace(/\/$/, '');
  const workerKey = process.env.WORKER_API_KEY;

  try {
    const upstream = await fetch(`${workerUrl}/events`, {
      headers: {
        Accept: 'text/event-stream',
        ...(workerKey ? { Authorization: `Bearer ${workerKey}` } : {}),
      },
      cache: 'no-store',
      signal: req.signal,
    });

    if (!upstream.ok || !upstream.body) {
      return disconnectedStream();
    }

    return new Response(upstream.body, {
      status: 200,
      headers: SSE_HEADERS,
    });
  } catch {
    return disconnectedStream();
  }
}
