import mongoose from 'mongoose';

const eventInquirySchema = new mongoose.Schema(
  {
    userId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    eventType: { type: String, required: true, trim: true, maxlength: 100 },
    eventDate: { type: String, required: true, trim: true, index: true },
    guestCount: { type: Number, required: true, min: 1, max: 5000 },
    venuePreference: { type: String, default: '', trim: true, maxlength: 120 },
    budgetRange: { type: String, default: '', trim: true, maxlength: 80 },
    requirements: { type: String, default: '', trim: true, maxlength: 1000 },
    adminNotes: { type: String, default: '', trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: ['new', 'contacted', 'confirmed', 'archived'],
      default: 'new',
      index: true,
    },
  },
  { timestamps: true }
);

eventInquirySchema.index({ createdAt: -1 });
eventInquirySchema.index({ eventDate: 1, status: 1 });

const eventInquiryModel =
  mongoose.models.eventInquiry || mongoose.model('eventInquiry', eventInquirySchema);
export default eventInquiryModel;
