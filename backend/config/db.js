import mongoose from 'mongoose';

export const connectDB = async (uriOverride) => {
  const mongoUri = uriOverride || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error(
      'MONGODB_URI environment variable is required. Refusing to start without database configuration.'
    );
  }
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });
  if (process.env.NODE_ENV !== 'test') {
    console.log('MongoDB connected successfully');
  }
};
