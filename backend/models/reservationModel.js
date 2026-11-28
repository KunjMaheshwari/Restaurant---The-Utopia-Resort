import mongoose from 'mongoose';

const reservationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    email: { type: String, required: true, trim: true, lowercase: true },
    date: { type: String, required: true, trim: true },
    time: { type: String, required: true, trim: true },
    guests: { type: Number, required: true, min: 1, max: 30 },
    specialRequests: { type: String, default: '', trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

reservationSchema.index({ createdAt: -1 });

const reservationModel =
  mongoose.models.reservation || mongoose.model('reservation', reservationSchema);
export default reservationModel;
