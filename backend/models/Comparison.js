import mongoose from 'mongoose';

const comparisonSchema = new mongoose.Schema(
  {
    comparisonId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    productIds: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2,
        message: 'At least two product IDs are required for a comparison.',
      },
    },
    criteria: {
      type: [String],
      default: ['price', 'ram', 'processor', 'storage', 'rating'],
    },
    products: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
    },
    highlights: {
      cheapestProductId: String,
      cheapestPrice: Number,
      bestSpecsProductId: String,
      bestSpecsScore: Number,
      bestValueProductId: String,
      highestRatedProductId: String,
    },
    summary: {
      type: String,
      required: true,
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

comparisonSchema.index({ userId: 1, createdAt: -1 });
comparisonSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

const Comparison = mongoose.model('Comparison', comparisonSchema);
export default Comparison;
