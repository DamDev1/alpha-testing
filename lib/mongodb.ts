import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache || { conn: null, promise: null };
if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (!MONGODB_URI || MONGODB_URI.includes('<username>')) {
    throw new Error(
      'Please define or complete the MONGODB_URI environment variable inside .env.local'
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const parsedMax = Number(process.env.MONGODB_MAX_POOL_SIZE || 50);
    const maxPoolSize = Number.isFinite(parsedMax)
      ? Math.min(500, Math.max(10, Math.round(parsedMax)))
      : 50;
    const parsedMin = Number(process.env.MONGODB_MIN_POOL_SIZE || 5);
    const minPoolSize = Number.isFinite(parsedMin)
      ? Math.min(50, Math.max(0, Math.round(parsedMin)))
      : 5;

    const opts: mongoose.ConnectOptions = {
      bufferCommands: false,
      maxPoolSize,
      minPoolSize: Math.min(minPoolSize, maxPoolSize),
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongooseInstance) => {
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default connectToDatabase;
