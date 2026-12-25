import mongoose from 'mongoose';

const statusHistorySubSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: String, default: 'system' },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderReference: { type: String, trim: true, uppercase: true, default: undefined },
    userId: { type: String, required: true, index: true },
    items: { type: Array, required: true },
    subtotal: { type: Number, default: 0, min: 0 },
    taxRate: { type: Number, default: 0, min: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    deliveryCharge: { type: Number, default: 50, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    address: { type: Object, required: true },
    specialInstructions: { type: String, default: '', trim: true, maxlength: 500 },
    adminNotes: { type: String, default: '', trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: [
        'Pending',
        'Confirmed',
        'Preparing',
        'Ready',
        'Out for Delivery',
        'Delivered',
        'Cancelled',
        // Legacy statuses preserved for backward compatibility
        'Food Processing',
        'Out for delivery',
      ],
      default: 'Food Processing',
      index: true,
    },
    statusHistory: { type: [statusHistorySubSchema], default: [] },
    date: { type: Date, default: Date.now, index: true },
    payment: { type: Boolean, default: false },
    paymentMethod: { type: String, enum: ['COD', 'UPI_QR', 'Stripe'], default: 'COD', index: true },
    paymentStatus: {
      type: String,
      enum: [
        'pending',
        'submitted',
        'verified',
        'rejected',
        'paid',
        'failed',
        'cancelled',
        'refunded',
        'Pending',
        'Submitted',
        'Verified',
        'Rejected',
        'Refunded',
      ],
      default: 'pending',
      index: true,
    },
    upiTransactionReference: { type: String, trim: true, uppercase: true, default: null },
    paymentSubmittedAt: { type: Date, default: null },
    paymentVerifiedAt: { type: Date, default: null },
    paymentVerifiedBy: { type: String, default: null },
    paymentVerifiedByEmail: { type: String, default: null },
    paymentRejectionReason: { type: String, default: '', maxlength: 300 },
    stripeSessionId: { type: String, sparse: true },
    idempotencyKey: { type: String, sparse: true },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, default: '', maxlength: 300 },
    cancelledBy: { type: String, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ userId: 1, date: -1 });
orderSchema.index({ status: 1, date: -1 });
orderSchema.index({ paymentMethod: 1, paymentStatus: 1, paymentSubmittedAt: -1 });
orderSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });
orderSchema.index(
  { orderReference: 1 },
  {
    unique: true,
    partialFilterExpression: { orderReference: { $type: 'string' } },
    name: 'uniq_order_reference',
  }
);
// Atomic duplicate-UTR guard across all active/verified UPI submissions
orderSchema.index(
  { upiTransactionReference: 1 },
  {
    unique: true,
    partialFilterExpression: {
      upiTransactionReference: { $type: 'string' },
      paymentStatus: { $in: ['submitted', 'verified'] },
    },
    name: 'uniq_active_upi_utr',
  }
);

const orderModel = mongoose.models.order || mongoose.model('order', orderSchema);
export default orderModel;
