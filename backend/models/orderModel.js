import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    items: { type: Array, required: true },
    amount: { type: Number, required: true, min: 0 },
    deliveryCharge: { type: Number, default: 50, min: 0 },
    address: { type: Object, required: true },
    status: {
      type: String,
      enum: ['Food Processing', 'Out for delivery', 'Delivered', 'Cancelled'],
      default: 'Food Processing',
      index: true,
    },
    date: { type: Date, default: Date.now, index: true },
    payment: { type: Boolean, default: false },
    paymentMethod: { type: String, enum: ['COD', 'Stripe'], default: 'COD' },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'cancelled'],
      default: 'pending',
    },
    stripeSessionId: { type: String, sparse: true },
    idempotencyKey: { type: String, sparse: true },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, date: -1 });
orderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

const orderModel = mongoose.models.order || mongoose.model('order', orderSchema);
export default orderModel;
