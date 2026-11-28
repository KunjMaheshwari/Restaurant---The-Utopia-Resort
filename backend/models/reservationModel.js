import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    userId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    date: { type: String, required: true, trim: true, index: true },
    time: { type: String, required: true, trim: true },
    guests: { type: Number, required: true, min: 1, max: 30 },
    specialRequests: { type: String, default: '', trim: true, maxlength: 500 },
    adminNotes: { type: String, default: '', trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'rejected', 'cancelled', 'completed'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

reservationSchema.index({ createdAt: -1 });
reservationSchema.index({ date: 1, status: 1 });
// Atomic concurrency guard: prevents duplicate active reservations for the same guest/slot
reservationSchema.index(
  { email: 1, date: 1, time: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } },
    name: 'uniq_active_reservation_slot',
  }
);

const reservationModel =
  mongoose.models.reservation || mongoose.model('reservation', reservationSchema);
export default reservationModel;
