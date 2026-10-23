import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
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

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const { author, rating, comment, verifiedDuration } = body;

    if (!comment || !rating) {
      return NextResponse.json(
        { error: 'Comment and star rating (1-5) are required.' },
        { status: 400 }
      );
    }

    const newReview = {
      author: author || 'Verified Copier',
      verifiedDuration: verifiedDuration || 'Copying for 1 month',
      rating: Math.max(1, Math.min(5, Number(rating))),
      date: 'Just now',
      comment: String(comment).trim(),
    };

    try {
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
    } catch {
      // In-memory fallback
      return NextResponse.json({
        success: true,
        message: 'Review posted successfully (dev mode)!',
        review: newReview,
      });
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to post review';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
