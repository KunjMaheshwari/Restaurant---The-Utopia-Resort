import mongoose from 'mongoose';

const refreshTokenSubSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    username: {
      type: String,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 40,
      default: undefined,
    },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, default: null },
    authProvider: { type: String, enum: ['password', 'email_otp', 'hybrid'], default: 'password' },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    address: {
      street: { type: String, default: '', trim: true, maxlength: 200 },
      city: { type: String, default: '', trim: true, maxlength: 80 },
      state: { type: String, default: '', trim: true, maxlength: 80 },
      zipcode: { type: String, default: '', trim: true, maxlength: 20 },
      country: { type: String, default: 'India', trim: true, maxlength: 80 },
    },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    isActive: { type: Boolean, default: true, index: true },
    emailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: { type: String, default: null, select: false },
    emailVerificationExpires: { type: Date, default: null, select: false },
    passwordResetTokenHash: { type: String, default: null, select: false },
    passwordResetExpires: { type: Date, default: null, select: false },
    tokenVersion: { type: Number, default: 0 },
    refreshTokens: { type: [refreshTokenSubSchema], default: [], select: false },
    loginFailedAttempts: { type: Number, default: 0, min: 0, select: false },
    loginLockedUntil: { type: Date, default: null, select: false },
    lastLoginAt: { type: Date, default: null },
    cartData: { type: Object, default: {} },
  },
  { minimize: false, timestamps: true }
);

userSchema.index({ createdAt: -1 });
userSchema.index({ role: 1, isActive: 1 });
userSchema.index(
  { username: 1 },
  {
    unique: true,
    partialFilterExpression: { username: { $type: 'string' } },
    name: 'uniq_username_when_present',
  }
);

const userModel = mongoose.models.user || mongoose.model('user', userSchema);
export default userModel;
