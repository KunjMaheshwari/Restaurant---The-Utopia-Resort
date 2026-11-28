import mongoose from 'mongoose';

const stayInquirySchema = new mongoose.Schema(
  {
    userId: { type: String, default: null, index: true },
    guestName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    roomCategory: {
      type: String,
      required: true,
      enum: [
        'Suite Room',
        'Premier Room',
        'Cottage Family Room',
        'Deluxe Room',
        'Interconnected Room',
      ],
      index: true,
    },
    checkIn: { type: String, required: true, trim: true },
    checkOut: { type: String, required: true, trim: true },
    nights: { type: Number, default: 1, min: 1, max: 90 },
    adults: { type: Number, default: 2, min: 1, max: 20 },
    children: { type: Number, default: 0, min: 0, max: 20 },
    specialRequests: { type: String, default: '', trim: true, maxlength: 600 },
    adminNotes: { type: String, default: '', trim: true, maxlength: 600 },
    bookingType: { type: String, default: 'inquiry_only', immutable: true },
    status: {
      type: String,
      enum: ['pending', 'contacted', 'confirmed', 'cancelled'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

stayInquirySchema.index({ createdAt: -1 });
stayInquirySchema.index({ roomCategory: 1, status: 1 });
// Atomic concurrency guard: prevents duplicate pending stay inquiries for identical guest/room/dates
stayInquirySchema.index(
  { email: 1, roomCategory: 1, checkIn: 1, checkOut: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
    name: 'uniq_pending_stay_inquiry',
  }
);

const stayInquiryModel =
  mongoose.models.stayInquiry || mongoose.model('stayInquiry', stayInquirySchema);
export default stayInquiryModel;
