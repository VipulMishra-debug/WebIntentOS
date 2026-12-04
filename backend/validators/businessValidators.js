import { z } from 'zod';

export const compareProductsSchema = z.object({
  productIds: z
    .array(z.string().trim().toUpperCase().regex(/^P\d{3,}$/, 'Invalid product ID format'))
    .min(2, 'Provide at least two product IDs to compare')
    .max(6, 'Cannot compare more than 6 products at once'),
  criteria: z
    .array(z.enum(['price', 'ram', 'processor', 'storage', 'rating']))
    .optional()
    .default(['price', 'ram', 'processor', 'storage', 'rating']),
  save: z.boolean().optional().default(false),
  title: z.string().trim().max(120).optional(),
});

export const createProductSchema = z.object({
  productId: z.string().trim().toUpperCase().regex(/^P\d{3,}$/, 'Product ID must look like P117'),
  name: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(60),
  brand: z.string().trim().min(1).max(60),
  price: z.number().min(0).max(500000),
  ram: z.string().trim().min(1).max(60),
  ramGb: z.number().min(1).max(4096),
  processor: z.string().trim().min(2).max(120),
  benchmarkScore: z.number().min(100).max(100000).optional().default(8000),
  storage: z.string().trim().min(1).max(60),
  storageGb: z.number().min(1).max(1000000),
  rating: z.number().min(0).max(5).optional().default(4.5),
  stockCount: z.number().int().min(0).optional().default(20),
  description: z.string().trim().min(5).max(1000),
});

export const investigatePaymentSchema = z.object({
  transactionId: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^TXN\d{3,}$/, 'Transaction ID must match format TXN102'),
  save: z.boolean().optional().default(true),
});

export const generateReportSchema = z.object({
  periodLabel: z.string().trim().min(3).max(80).optional().default('November 2026'),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2020).max(2035).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  title: z.string().trim().max(160).optional(),
  reportType: z.enum(['MONTHLY_SALES', 'CUSTOM_RANGE', 'PRODUCT_PERFORMANCE']).optional().default('MONTHLY_SALES'),
});
