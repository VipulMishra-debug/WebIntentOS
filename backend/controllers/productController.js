import Product from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { compareProductsSchema, createProductSchema } from '../validators/businessValidators.js';
import {
  searchProducts,
  getProductDetails,
  compareProducts,
  saveComparison,
  listComparisons,
} from '../services/productService.js';
import { recordActionLog } from '../services/auditService.js';

export const getProducts = asyncHandler(async (req, res) => {
  const { q, category, brand, minPrice, maxPrice, minRamGb, sort, limit } = req.query;
  const products = await searchProducts({
    query: q,
    category,
    brand,
    minPrice,
    maxPrice,
    minRamGb,
    sort,
    limit,
  });

  res.status(200).json({
    success: true,
    count: products.length,
    products,
  });
});

export const getProductById = asyncHandler(async (req, res) => {
  const product = await getProductDetails(req.params.id);
  res.status(200).json({
    success: true,
    product,
  });
});

export const createProduct = asyncHandler(async (req, res) => {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid product data.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const existing = await Product.findOne({ productId: parsed.data.productId });
  if (existing) {
    throw new AppError(`Product ${parsed.data.productId} already exists.`, 409, {
      code: 'PRODUCT_EXISTS',
    });
  }

  const product = await Product.create({
    ...parsed.data,
    createdBy: req.user._id,
  });

  await recordActionLog({
    user: req.user,
    toolName: 'createProduct',
    action: 'CREATE_PRODUCT',
    parameters: { productId: product.productId },
    outcome: 'SUCCESS',
    verificationStatus: 'VERIFIED',
    ipAddress: req.ip,
    details: `Created product ${product.productId} (${product.name}).`,
  });

  res.status(201).json({
    success: true,
    product,
  });
});

export const compareProductsHandler = asyncHandler(async (req, res) => {
  const parsed = compareProductsSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid comparison request parameters.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const { productIds, criteria, save, title } = parsed.data;
  const idempotencyKey = req.headers['x-idempotency-key'] || null;

  if (save) {
    const saved = await saveComparison({
      userId: req.user._id,
      productIds,
      criteria,
      title,
      idempotencyKey,
    });

    await recordActionLog({
      user: req.user,
      toolName: 'saveComparison',
      action: 'COMPARE_AND_SAVE',
      parameters: { productIds, criteria },
      outcome: 'SUCCESS',
      verificationStatus: saved.verified ? 'VERIFIED' : 'FAILED',
      ipAddress: req.ip,
      details: `Saved comparison ${saved.comparison.comparisonId}.`,
    });

    return res.status(saved.alreadyExisted ? 200 : 201).json({
      success: true,
      saved: true,
      alreadyExisted: saved.alreadyExisted,
      verified: saved.verified,
      comparison: saved.comparison,
    });
  }

  const result = await compareProducts({ productIds, criteria });
  await recordActionLog({
    user: req.user,
    toolName: 'compareProducts',
    action: 'COMPARE_PRODUCTS',
    parameters: { productIds, criteria },
    outcome: 'SUCCESS',
    verificationStatus: 'VERIFIED',
    ipAddress: req.ip,
    details: `Compared products ${productIds.join(', ')}.`,
  });

  return res.status(200).json({
    success: true,
    saved: false,
    comparison: result,
  });
});

export const saveComparisonHandler = asyncHandler(async (req, res) => {
  const parsed = compareProductsSchema.safeParse({ ...req.body, save: true });
  if (!parsed.success) {
    throw new AppError('Invalid comparison save parameters.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const idempotencyKey = req.headers['x-idempotency-key'] || null;
  const saved = await saveComparison({
    userId: req.user._id,
    productIds: parsed.data.productIds,
    criteria: parsed.data.criteria,
    title: parsed.data.title,
    idempotencyKey,
  });

  await recordActionLog({
    user: req.user,
    toolName: 'saveComparison',
    action: 'SAVE_COMPARISON',
    parameters: { productIds: parsed.data.productIds },
    outcome: 'SUCCESS',
    verificationStatus: saved.verified ? 'VERIFIED' : 'FAILED',
    ipAddress: req.ip,
    details: `Saved comparison ${saved.comparison.comparisonId}.`,
  });

  res.status(saved.alreadyExisted ? 200 : 201).json({
    success: true,
    alreadyExisted: saved.alreadyExisted,
    verified: saved.verified,
    comparison: saved.comparison,
  });
});

export const getComparisonsHandler = asyncHandler(async (req, res) => {
  const comparisons = await listComparisons({
    user: req.user,
    limit: Number(req.query.limit) || 25,
  });
  res.status(200).json({
    success: true,
    count: comparisons.length,
    comparisons,
  });
});
