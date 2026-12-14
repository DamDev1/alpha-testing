import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleGET(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid strategy ID' }, { status: 400 });
    }
    await connectToDatabase();

    const strategy = await Strategy.findById(id).select('reviews traderName strategyTitle').lean();
    if (!strategy) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    return NextResponse.json({
      reviews: strategy.reviews || [],
      traderName: strategy.traderName,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch reviews';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
    const user = actualToken ? verifyToken(actualToken) : null;

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in to leave a review.' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid strategy ID' }, { status: 400 });
    }

    const body = await req.json();
    const { rating, comment, verifiedDuration } = body;

    const cleanComment = String(comment || '').trim();
    const numericRating = Number(rating);
    if (!cleanComment || !Number.isFinite(numericRating)) {
      return NextResponse.json(
        { error: 'Comment and star rating (1-5) are required.' },
        { status: 400 }
      );
    }

    const newReview = {
      author: user.name || 'Verified Copier',
      verifiedDuration: String(verifiedDuration || 'Active Copier').slice(0, 60),
      rating: Math.max(1, Math.min(5, Math.round(numericRating))),
      date: 'Just now',
      comment: cleanComment.slice(0, 1000),
    };

    await connectToDatabase();
    const strategy = await Strategy.findByIdAndUpdate(
      id,
      { $push: { reviews: newReview } },
      { new: true }
    );

    if (!strategy) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Review posted successfully!',
      review: newReview,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to post review';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
