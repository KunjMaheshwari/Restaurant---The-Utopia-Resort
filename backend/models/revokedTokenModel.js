import mongoose from 'mongoose';

const revokedTokenSchema = new mongoose.Schema(
  {
    jti: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Automatically purge expired revoked tokens from MongoDB
revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const revokedTokenModel =
  mongoose.models.revokedToken || mongoose.model('revokedToken', revokedTokenSchema);
export default revokedTokenModel;
