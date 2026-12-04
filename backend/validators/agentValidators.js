import { z } from 'zod';

export const SUPPORTED_INTENTS = [
  'compare_products',
  'search_products',
  'investigate_payment',
  'generate_sales_report',
  'export_report',
  'search_history',
  'show_analytics',
  'save_comparison',
  'create_investigation',
  'delete_reports',
  'unknown_intent',
];

export const parsedIntentSchema = z.object({
  intent: z.enum(SUPPORTED_INTENTS),
  entities: z
    .object({
      productIds: z.array(z.string().trim().toUpperCase()).default([]),
      transactionId: z.string().trim().toUpperCase().nullable().default(null),
      reportId: z.string().trim().nullable().default(null),
      searchQuery: z.string().trim().nullable().default(null),
      category: z.string().trim().nullable().default(null),
      periodLabel: z.string().trim().nullable().default(null),
      month: z.number().int().min(1).max(12).nullable().default(null),
      year: z.number().int().min(2020).max(2035).nullable().default(null),
      historyType: z
        .enum(['comparisons', 'investigations', 'reports', 'activities', 'workflows'])
        .nullable()
        .default(null),
      metricFocus: z
        .enum(['highest_revenue', 'revenue_summary', 'product_performance', 'general'])
        .nullable()
        .default(null),
    })
    .default({}),
  constraints: z
    .object({
      criteria: z.array(z.string().trim().toLowerCase()).default([]),
      saveResult: z.boolean().default(false),
      exportCsv: z.boolean().default(false),
      deleteAll: z.boolean().default(false),
      maxPrice: z.number().nullable().default(null),
      minRamGb: z.number().nullable().default(null),
    })
    .default({}),
  missingInformation: z.array(z.string()).default([]),
  clarificationQuestions: z.array(z.string()).default([]),
  requiresApproval: z.boolean().default(false),
  confidence: z.number().min(0).max(1).default(0.9),
  explanation: z.string().default(''),
});

export const interpretRequestSchema = z.object({
  command: z.string().trim().min(2, 'Please enter a command or objective.').max(1000),
  clarificationAnswers: z.record(z.any()).optional(),
});

export const planRequestSchema = z.object({
  command: z.string().trim().min(2).max(1000),
  parsedIntent: parsedIntentSchema.optional(),
  clarificationAnswers: z.record(z.any()).optional(),
});

export const executeRequestSchema = z.object({
  command: z.string().trim().min(2).max(1000).optional(),
  workflowId: z.string().trim().optional(),
  clarificationAnswers: z.record(z.any()).optional(),
  requireExplicitApproval: z.boolean().optional(),
});
