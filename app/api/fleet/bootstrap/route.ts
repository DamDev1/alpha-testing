import { withAudit } from '@/lib/audit';
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { bootstrapActiveFleetRooms } from '@/lib/fleet';

export const dynamic = 'force-dynamic';

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isAuthorized(req: NextRequest): boolean {
  const authHeader = req.headers.get('authorization');
  const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const fleetKey = process.env.FLEET_API_KEY?.trim();
  const cronKey = process.env.CRON_SECRET?.trim();
  if (bearer && fleetKey && timingSafeEquals(bearer, fleetKey)) return true;
  if (bearer && cronKey && timingSafeEquals(bearer, cronKey)) return true;

  const cookieToken = req.cookies.get('token')?.value;
  const sessionToken = cookieToken || bearer || null;
  if (!sessionToken) return false;
  const user = verifyToken(sessionToken);
  return Boolean(user && user.role === 'ADMIN');
}

async function handleBootstrap(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectToDatabase();
  const result = await bootstrapActiveFleetRooms();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}

async function handleGET(req: NextRequest) {
  try {
    return await handleBootstrap(req);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Fleet bootstrap failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
  try {
    return await handleBootstrap(req);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Fleet bootstrap failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
