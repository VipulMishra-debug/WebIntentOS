import Product from '../models/Product.js';
import Comparison from '../models/Comparison.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/sanitize.js';
import { generatePublicId } from '../utils/ids.js';

export async function searchProducts({
  query = '',
  category = '',
  brand = '',
  minPrice,
  maxPrice,
  minRamGb,
  sort = 'productId',
  limit = 50,
} = {}) {
  const filter = {};

  if (query && query.trim()) {
    const safeRegex = new RegExp(escapeRegex(query.trim()), 'i');
    filter.$or = [
      { productId: safeRegex },
      { name: safeRegex },
      { brand: safeRegex },
      { category: safeRegex },
      { processor: safeRegex },
      { description: safeRegex },
    ];
  }

  if (category && category !== 'ALL') {
    filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
  }
  if (brand && brand !== 'ALL') {
    filter.brand = new RegExp(`^${escapeRegex(brand.trim())}$`, 'i');
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined && !Number.isNaN(Number(minPrice))) filter.price.$gte = Number(minPrice);
    if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) filter.price.$lte = Number(maxPrice);
  }
  if (minRamGb !== undefined && !Number.isNaN(Number(minRamGb))) {
    filter.ramGb = { $gte: Number(minRamGb) };
  }

  const sortMap = {
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    rating: { rating: -1 },
    benchmark: { benchmarkScore: -1 },
    productId: { productId: 1 },
  };
  const sortClause = sortMap[sort] || sortMap.productId;

  const products = await Product.find(filter)
    .sort(sortClause)
    .limit(Math.min(Number(limit) || 50, 100))
    .lean();

  return products;
}

export async function getProductDetails(productId) {
  const normalized = String(productId || '').trim().toUpperCase();
  if (!/^P\d{3,}$/.test(normalized)) {
    throw new AppError(`Invalid product ID "${productId}". Expected format like P101.`, 400, {
      code: 'INVALID_PRODUCT_ID',
    });
  }

  const product = await Product.findOne({ productId: normalized }).lean();
  if (!product) {
    throw new AppError(`Product ${normalized} was not found in the catalog.`, 404, {
      code: 'PRODUCT_NOT_FOUND',
      details: { productId: normalized },
    });
  }
  return product;
}

export async function compareProducts({ productIds, criteria = ['price', 'ram', 'processor', 'storage', 'rating'] }) {
  const uniqueIds = [...new Set((productIds || []).map((id) => String(id).trim().toUpperCase()))];
  if (uniqueIds.length < 2) {
    throw new AppError('At least two distinct product IDs are required for comparison.', 400, {
      code: 'INSUFFICIENT_PRODUCTS',
    });
  }

  const found = await Product.find({ productId: { $in: uniqueIds } }).lean();
  const foundMap = new Map(found.map((p) => [p.productId, p]));
  const missingIds = uniqueIds.filter((id) => !foundMap.has(id));

  if (missingIds.length > 0) {
    throw new AppError(
      `Cannot compare: the following product ID(s) do not exist: ${missingIds.join(', ')}.`,
      404,
      {
        code: 'PRODUCT_NOT_FOUND',
        details: { missingIds, foundIds: found.map((f) => f.productId) },
      }
    );
  }

  const orderedProducts = uniqueIds.map((id) => foundMap.get(id));

  // Normalize metrics using real MongoDB fields
  const scoredProducts = orderedProducts.map((p) => {
    const specScore = Math.round(
      p.benchmarkScore * 0.55 + p.ramGb * 45 + Math.min(p.storageGb, 4096) * 0.4 + p.rating * 350
    );
    const valueIndex = Number(((specScore / Math.max(p.price, 1)) * 100).toFixed(1));
    return {
      productId: p.productId,
      name: p.name,
      brand: p.brand,
      category: p.category,
      price: p.price,
      ram: p.ram,
      ramGb: p.ramGb,
      processor: p.processor,
      benchmarkScore: p.benchmarkScore,
      storage: p.storage,
      storageGb: p.storageGb,
      rating: p.rating,
      specScore,
      valueIndex,
    };
  });

  const cheapest = [...scoredProducts].sort((a, b) => a.price - b.price)[0];
  const bestSpecs = [...scoredProducts].sort((a, b) => b.specScore - a.specScore)[0];
  const highestRated = [...scoredProducts].sort((a, b) => b.rating - a.rating)[0];
  const bestValue = [...scoredProducts].sort((a, b) => b.valueIndex - a.valueIndex)[0];

  const highlights = {
    cheapestProductId: cheapest.productId,
    cheapestPrice: cheapest.price,
    bestSpecsProductId: bestSpecs.productId,
    bestSpecsScore: bestSpecs.specScore,
    bestValueProductId: bestValue.productId,
    highestRatedProductId: highestRated.productId,
  };

  const summary = `Compared ${scoredProducts.map((p) => `${p.productId} (${p.name})`).join(', ')} across ${criteria.join(', ')}. ${cheapest.productId} is the lowest cost ($${cheapest.price.toLocaleString()}), ${bestSpecs.productId} leads in raw specifications (spec score ${bestSpecs.specScore}, ${bestSpecs.ram}), and ${bestValue.productId} delivers the strongest overall value index (${bestValue.valueIndex}).`;

  return {
    productIds: uniqueIds,
    criteria,
    products: scoredProducts,
    highlights,
    summary,
  };
}

export async function saveComparison({
  userId,
  productIds,
  criteria,
  title,
  workflowId = null,
  idempotencyKey = null,
}) {
  if (idempotencyKey) {
    const existing = await Comparison.findOne({ userId, idempotencyKey }).lean();
    if (existing) {
      return { comparison: existing, alreadyExisted: true, verified: true };
    }
  }

  const result = await compareProducts({ productIds, criteria });
  const comparisonId = generatePublicId('CMP');
  const computedTitle =
    title || `Comparison: ${result.productIds.join(' vs ')}`;

  const created = await Comparison.create({
    comparisonId,
    title: computedTitle,
    productIds: result.productIds,
    criteria: result.criteria,
    products: result.products,
    highlights: result.highlights,
    summary: result.summary,
    workflowId,
    userId,
    idempotencyKey: idempotencyKey || null,
  });

  // State verification: verify saved document directly from MongoDB
  const verifiedDoc = await Comparison.findById(created._id).lean();
  const verified =
    Boolean(verifiedDoc) &&
    verifiedDoc.comparisonId === comparisonId &&
    Array.isArray(verifiedDoc.products) &&
    verifiedDoc.products.length === result.products.length;

  if (!verified) {
    throw new AppError('Comparison state verification failed after database write.', 500, {
      code: 'STATE_VERIFICATION_FAILED',
    });
  }

  return { comparison: verifiedDoc, alreadyExisted: false, verified };
}

export async function listComparisons({ user, limit = 25 }) {
  const filter = user.role === 'ADMIN' ? {} : { userId: user._id };
  return Comparison.find(filter).sort({ createdAt: -1 }).limit(Math.min(limit, 100)).lean();
}
