import mongoose from 'mongoose';

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1500;

export const connectDB = async (uriOverride) => {
  const mongoUri = uriOverride || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error(
      'MONGODB_URI environment variable is required. Refusing to start without database configuration.'
    );
  }

  mongoose.connection.on('error', (err) => {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[MongoDB] Connection error:', err.message);
    }
  });
  mongoose.connection.on('disconnected', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[MongoDB] Disconnected from database');
    }
  });

  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: 20,
      });
      if (process.env.NODE_ENV !== 'test') {
        console.log('MongoDB connected successfully');
      }
      return;
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        const delay = BASE_DELAY_MS * attempt;
        if (process.env.NODE_ENV !== 'test') {
          console.warn(`[MongoDB] Attempt ${attempt}/${MAX_RETRIES} failed. Retrying in ${delay}ms...`);
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
};
