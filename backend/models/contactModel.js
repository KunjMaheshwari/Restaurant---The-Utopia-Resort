import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema(
  {
    userId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    subject: { type: String, required: true, trim: true, minlength: 2, maxlength: 140 },
    message: { type: String, required: true, trim: true, minlength: 5, maxlength: 2000 },
    adminNotes: { type: String, default: '', trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: ['new', 'in_progress', 'resolved', 'spam'],
      default: 'new',
      index: true,
    },
  },
  { timestamps: true }
);

contactSchema.index({ createdAt: -1 });
contactSchema.index({ email: 1, createdAt: -1 });

const contactModel = mongoose.models.contact || mongoose.model('contact', contactSchema);
export default contactModel;
