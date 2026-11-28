import mongoose from 'mongoose';

const eventInquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    eventType: { type: String, required: true, trim: true, maxlength: 100 },
    eventDate: { type: String, required: true, trim: true },
    guestCount: { type: Number, required: true, min: 1, max: 5000 },
    requirements: { type: String, default: '', trim: true, maxlength: 1000 },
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

const eventInquiryModel =
  mongoose.models.eventInquiry || mongoose.model('eventInquiry', eventInquirySchema);
export default eventInquiryModel;
