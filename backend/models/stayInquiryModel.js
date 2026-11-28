import mongoose from 'mongoose';

const stayInquirySchema = new mongoose.Schema(
  {
    guestName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true },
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
    },
    checkIn: { type: String, required: true, trim: true },
    checkOut: { type: String, required: true, trim: true },
    adults: { type: Number, default: 2, min: 1, max: 20 },
    children: { type: Number, default: 0, min: 0, max: 20 },
    specialRequests: { type: String, default: '', trim: true, maxlength: 600 },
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

const stayInquiryModel =
  mongoose.models.stayInquiry || mongoose.model('stayInquiry', stayInquirySchema);
export default stayInquiryModel;
