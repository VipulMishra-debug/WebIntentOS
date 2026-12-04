import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^P\d{3,}$/, 'Product ID must match format P101'],
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    ram: {
      type: String,
      required: true,
      trim: true,
    },
    ramGb: {
      type: Number,
      required: true,
      min: 1,
    },
    processor: {
      type: String,
      required: true,
      trim: true,
    },
    benchmarkScore: {
      type: Number,
      required: true,
      min: 1,
      default: 1000,
    },
    storage: {
      type: String,
      required: true,
      trim: true,
    },
    storageGb: {
      type: Number,
      required: true,
      min: 1,
    },
    rating: {
      type: Number,
      required: true,
      min: 0,
      max: 5,
    },
    stockCount: {
      type: Number,
      default: 20,
      min: 0,
    },
    unitsSold: {
      type: Number,
      default: 0,
      min: 0,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ category: 1, price: 1 });
productSchema.index({ name: 'text', brand: 'text', category: 'text', processor: 'text' });

const Product = mongoose.model('Product', productSchema);
export default Product;
