import mongoose from 'mongoose';
import { resolveMongoDbName, resolveMongoUri } from './env.js';

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1500;
let listenersBound = false;

const bindConnectionListeners = () => {
  if (listenersBound) return;
  listenersBound = true;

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
};

export const connectDB = async (uriOverride, options = {}) => {
  const { maxRetries = MAX_RETRIES, baseDelayMs = BASE_DELAY_MS } = options;
  const { uri: mongoUri, source } = resolveMongoUri(uriOverride);

  if (!mongoUri) {
    throw new Error(
      'MONGODB_URI environment variable is required. Refusing to start without database configuration.'
    );
  }

  if (source && source !== 'MONGODB_URI' && source !== 'override' && process.env.NODE_ENV !== 'test') {
    console.warn(`[MongoDB] Using connection string from ${source}; prefer canonical MONGODB_URI.`);
  }

  bindConnectionListeners();

  const fallbackDbName = resolveMongoDbName(mongoUri);
  const connectOptions = {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 20,
    ...(fallbackDbName ? { dbName: fallbackDbName } : {}),
  };

  let lastError;
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await mongoose.connect(mongoUri, connectOptions);
      if (process.env.NODE_ENV !== 'test') {
        const scheme = mongoUri.startsWith('mongodb+srv://') ? 'mongodb+srv' : 'mongodb';
        console.log(
          `MongoDB connected successfully (database="${mongoose.connection.name}", scheme="${scheme}")`
        );
      }
      return mongoose.connection;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const delay = baseDelayMs * attempt;
        if (process.env.NODE_ENV !== 'test') {
          console.warn(
            `[MongoDB] Attempt ${attempt}/${maxRetries} failed (${err.name || 'Error'}). Retrying in ${delay}ms...`
          );
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};
