import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { getPlatformSettings } from '@/models/PlatformSettings';

export async function GET() {
  try {
    await connectToDatabase();
    const settings = await getPlatformSettings();
    return NextResponse.json({ settings });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load platform settings';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
