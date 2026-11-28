import mongoose from 'mongoose';

const foodSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 600 },
    price: { type: Number, required: true, min: 1, max: 100000 },
    image: { type: String, required: true },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    isVegetarian: { type: Boolean, default: true, index: true },
    dietaryTags: { type: [String], default: ['Pure Veg'] },
    available: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

foodSchema.index({ category: 1, available: 1 });
foodSchema.index({ available: 1, featured: -1 });
foodSchema.index({ price: 1 });
foodSchema.index({ name: 'text', description: 'text' });

const foodModel = mongoose.models.food || mongoose.model('food', foodSchema);
export default foodModel;
