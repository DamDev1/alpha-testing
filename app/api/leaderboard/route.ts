import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import {
  buildLeaderboardResponse,
  parseLeaderboardPeriod,
} from '@/lib/leaderboardEngine';

export async function GET(req: NextRequest) {
  try {
    const cookieToken = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const actualToken = cookieToken || bearerToken;

    const currentUser = actualToken ? verifyToken(actualToken) : null;
    if (!currentUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(req.url);
    const period = parseLeaderboardPeriod(url.searchParams.get('period'));

    await connectToDatabase();
    const payload = await buildLeaderboardResponse(currentUser.userId, period);

    return NextResponse.json(payload);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load leaderboard';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
