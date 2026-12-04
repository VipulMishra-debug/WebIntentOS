import mongoose from 'mongoose';

export const TRANSACTION_STATUSES = ['COMPLETED', 'FAILED', 'PENDING', 'REFUNDED'];
export const PAYMENT_METHODS = ['CORPORATE_CARD', 'ACH_WIRE', 'STRIPE_INVOICE', 'ENTERPRISE_PO'];

const transactionSchema = new mongoose.Schema(
  {
    transactionId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^TXN\d{3,}$/, 'Transaction ID must match format TXN101'],
    },
    orderId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    productId: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    productRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
    },
    customerAlias: {
      type: String,
      required: true,
      trim: true,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'CORPORATE_CARD',
    },
    gateway: {
      type: String,
      default: 'Stripe Enterprise',
      trim: true,
    },
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      required: true,
      index: true,
    },
    failureCode: {
      type: String,
      default: null,
      trim: true,
    },
    failureReason: {
      type: String,
      default: null,
      trim: true,
    },
    gatewayLatencyMs: {
      type: Number,
      default: 240,
      min: 0,
    },
    riskScore: {
      type: Number,
      default: 12,
      min: 0,
      max: 100,
    },
    transactionDate: {
      type: Date,
      required: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ status: 1, transactionDate: -1 });
transactionSchema.index({ transactionDate: -1, category: 1 });

const Transaction = mongoose.model('Transaction', transactionSchema);
export default Transaction;
