import mongoose from 'mongoose';

const otpChallengeSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
      min: 1,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    invalidatedAt: {
      type: Date,
      default: null,
    },
    requestIp: {
      type: String,
      default: '',
      maxlength: 100,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { minimize: false }
);

// Automatic TTL cleanup once the challenge expires
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Fast lookup for latest/active challenge per email
otpChallengeSchema.index({ email: 1, createdAt: -1 });

// Enforce at most one active (unconsumed & non-invalidated) OTP challenge per normalized email
otpChallengeSchema.index(
  { email: 1 },
  {
    unique: true,
    name: 'uniq_active_otp_per_email',
    partialFilterExpression: {
      consumedAt: null,
      invalidatedAt: null,
    },
  }
);

const otpChallengeModel =
  mongoose.models.otpChallenge || mongoose.model('otpChallenge', otpChallengeSchema);

export default otpChallengeModel;
