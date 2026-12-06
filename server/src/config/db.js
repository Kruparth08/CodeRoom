import mongoose from 'mongoose';

/**
 * Connects to MongoDB if MONGODB_URI is configured.
 * Falls back to in-memory storage when no URI is provided so development
 * can proceed without an active database connection.
 */
export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();

  if (!uri) {
    console.log('[DB] MONGODB_URI not set — running with in-memory fallback storage.');
    return false;
  }

  try {
    await mongoose.connect(uri);
    console.log('[DB] Connected to MongoDB Atlas.');
    return true;
  } catch (error) {
    console.error('[DB] MongoDB connection failed:', error.message);
    console.warn('[DB] Falling back to in-memory storage.');
    return false;
  }
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}
