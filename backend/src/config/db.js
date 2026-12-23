import mongoose from 'mongoose';

/**
 * Connect to MongoDB using the MONGO_URI environment variable.
 * Fails fast with a clear message if MONGO_URI is missing or unreachable.
 */
export async function connectDB() {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    throw new Error('MONGO_URI is missing. Add it to backend/.env before starting the server.');
  }

  const conn = await mongoose.connect(mongoUri);
  console.log(`MongoDB connected (database: ${conn.connection.name})`);
  return conn;
}
