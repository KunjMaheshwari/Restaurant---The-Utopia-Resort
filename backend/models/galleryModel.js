import mongoose from 'mongoose';

const gallerySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: {
      type: String,
      required: true,
      enum: ['Resort', 'Rooms', 'Restaurant', 'Pool', 'Wedding', 'Banquet'],
      index: true,
    },
    imageUrl: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true, maxlength: 400 },
    sortOrder: { type: Number, default: 0 },
    published: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

const galleryModel = mongoose.models.gallery || mongoose.model('gallery', gallerySchema);
export default galleryModel;
