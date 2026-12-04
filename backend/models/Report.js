import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    reportId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    reportType: {
      type: String,
      enum: ['MONTHLY_SALES', 'CUSTOM_RANGE', 'PRODUCT_PERFORMANCE'],
      default: 'MONTHLY_SALES',
    },
    periodLabel: {
      type: String,
      required: true,
      trim: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    metrics: {
      totalRevenue: { type: Number, default: 0 },
      totalOrders: { type: Number, default: 0 },
      completedOrders: { type: Number, default: 0 },
      failedOrders: { type: Number, default: 0 },
      refundedOrders: { type: Number, default: 0 },
      averageOrderValue: { type: Number, default: 0 },
      topProductId: { type: String, default: null },
      topProductName: { type: String, default: null },
      topProductRevenue: { type: Number, default: 0 },
    },
    categoryBreakdown: [
      {
        category: String,
        revenue: Number,
        orders: Number,
        units: Number,
      },
    ],
    productBreakdown: [
      {
        productId: String,
        name: String,
        category: String,
        revenue: Number,
        units: Number,
        orders: Number,
      },
    ],
    dailyRevenue: [
      {
        date: String,
        revenue: Number,
        orders: Number,
      },
    ],
    exportCount: {
      type: Number,
      default: 0,
    },
    lastExportedAt: {
      type: Date,
      default: null,
    },
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

reportSchema.index({ userId: 1, createdAt: -1 });
reportSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

const Report = mongoose.model('Report', reportSchema);
export default Report;
