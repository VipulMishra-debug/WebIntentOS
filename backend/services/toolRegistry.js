import { z } from 'zod';
import { AppError } from '../utils/AppError.js';
import {
  searchProducts,
  getProductDetails,
  compareProducts,
  saveComparison,
  listComparisons,
} from './productService.js';
import {
  getTransaction,
  investigatePayment,
  createInvestigation,
  listInvestigations,
} from './paymentService.js';
import {
  getSalesData,
  calculateRevenue,
  generateReport,
  exportReportCsv,
  listReports,
  deleteReports,
} from './reportService.js';
import ActionLog from '../models/ActionLog.js';
import Workflow from '../models/Workflow.js';

/**
 * Strict Allowlisted Tool Registry.
 * The AI agent may ONLY select tools registered here.
 * Every tool enforces: Zod input validation, RBAC permission, execution handler, and state verification.
 */
export const TOOL_REGISTRY = {
  searchProducts: {
    name: 'searchProducts',
    description: 'Search enterprise product catalog using safe parameterized filters.',
    requiredPermission: 'products:read',
    requiresApproval: false,
    inputSchema: z.object({
      query: z.string().max(120).nullable().optional(),
      category: z.string().max(60).nullable().optional(),
      brand: z.string().max(60).nullable().optional(),
      maxPrice: z.number().min(0).nullable().optional(),
      minRamGb: z.number().min(1).nullable().optional(),
      limit: z.number().int().min(1).max(50).optional().default(20),
    }),
    async handler(params) {
      const products = await searchProducts({
        query: params.query || '',
        category: params.category || '',
        brand: params.brand || '',
        maxPrice: params.maxPrice ?? undefined,
        minRamGb: params.minRamGb ?? undefined,
        limit: params.limit,
      });
      return {
        resultType: 'ProductSearchResult',
        count: products.length,
        products,
      };
    },
    async verify(output) {
      return {
        verified: Array.isArray(output?.products),
        details: `Verified ${output?.count ?? 0} product record(s) retrieved from MongoDB.`,
      };
    },
  },

  getProductDetails: {
    name: 'getProductDetails',
    description: 'Fetch a single product specification record by Product ID.',
    requiredPermission: 'products:read',
    requiresApproval: false,
    inputSchema: z.object({
      productId: z.string().trim().toUpperCase().regex(/^P\d{3,}$/),
    }),
    async handler(params) {
      const product = await getProductDetails(params.productId);
      return {
        resultType: 'ProductDetailResult',
        product,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.product?.productId),
        details: `Verified product ${output?.product?.productId} exists in MongoDB.`,
      };
    },
  },

  compareProducts: {
    name: 'compareProducts',
    description: 'Compare 2-6 products on price, RAM, processor, storage, and rating.',
    requiredPermission: 'products:compare',
    requiresApproval: false,
    inputSchema: z.object({
      productIds: z.array(z.string().trim().toUpperCase().regex(/^P\d{3,}$/)).min(2).max(6),
      criteria: z.array(z.string()).optional().default(['price', 'ram', 'processor', 'storage', 'rating']),
    }),
    async handler(params) {
      const comparison = await compareProducts(params);
      return {
        resultType: 'ProductComparisonResult',
        saved: false,
        comparison,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.comparison?.products?.length >= 2),
        details: `Verified ${output?.comparison?.products?.length || 0} products compared using live MongoDB records.`,
      };
    },
  },

  saveComparison: {
    name: 'saveComparison',
    description: 'Persist a computed product comparison into MongoDB with idempotency protection.',
    requiredPermission: 'comparisons:write',
    requiresApproval: false,
    inputSchema: z.object({
      productIds: z.array(z.string().trim().toUpperCase().regex(/^P\d{3,}$/)).min(2).max(6),
      criteria: z.array(z.string()).optional().default(['price', 'ram', 'processor', 'storage', 'rating']),
      title: z.string().max(120).optional(),
    }),
    async handler(params, context) {
      const saved = await saveComparison({
        userId: context.user._id,
        productIds: params.productIds,
        criteria: params.criteria,
        title: params.title,
        workflowId: context.workflow._id,
        idempotencyKey: context.stepIdempotencyKey,
      });
      return {
        resultType: 'ProductComparisonResult',
        saved: true,
        alreadyExisted: saved.alreadyExisted,
        comparison: saved.comparison,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.comparison?.comparisonId),
        details: `Verified saved comparison ${output?.comparison?.comparisonId} in MongoDB.`,
      };
    },
  },

  getTransaction: {
    name: 'getTransaction',
    description: 'Retrieve a payment transaction record by Transaction ID.',
    requiredPermission: 'transactions:read',
    requiresApproval: false,
    inputSchema: z.object({
      transactionId: z.string().trim().toUpperCase().regex(/^TXN\d{3,}$/),
    }),
    async handler(params) {
      const transaction = await getTransaction(params.transactionId);
      return {
        resultType: 'TransactionDetailResult',
        transaction,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.transaction?.transactionId),
        details: `Verified transaction ${output?.transaction?.transactionId} retrieved from MongoDB.`,
      };
    },
  },

  investigatePayment: {
    name: 'investigatePayment',
    description: 'Analyze a transaction status and failure code from MongoDB.',
    requiredPermission: 'transactions:read',
    requiresApproval: false,
    inputSchema: z.object({
      transactionId: z.string().trim().toUpperCase().regex(/^TXN\d{3,}$/),
    }),
    async handler(params) {
      const finding = await investigatePayment({ transactionId: params.transactionId });
      return {
        resultType: 'PaymentInvestigationResult',
        saved: false,
        ...finding,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.transaction?.transactionId && output?.rootCauseCategory),
        details: `Verified payment diagnostic grounded in ${output?.transaction?.transactionId}.`,
      };
    },
  },

  createInvestigation: {
    name: 'createInvestigation',
    description: 'Persist an auditable payment investigation report in MongoDB.',
    requiredPermission: 'investigations:write',
    requiresApproval: false,
    inputSchema: z.object({
      transactionId: z.string().trim().toUpperCase().regex(/^TXN\d{3,}$/),
    }),
    async handler(params, context) {
      const saved = await createInvestigation({
        userId: context.user._id,
        transactionId: params.transactionId,
        workflowId: context.workflow._id,
        idempotencyKey: context.stepIdempotencyKey,
      });
      return {
        resultType: 'PaymentInvestigationResult',
        saved: true,
        alreadyExisted: saved.alreadyExisted,
        investigation: saved.investigation,
        transaction: saved.transaction,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.investigation?.investigationId),
        details: `Verified investigation ${output?.investigation?.investigationId} persisted in MongoDB.`,
      };
    },
  },

  getSalesData: {
    name: 'getSalesData',
    description: 'Fetch real transaction records for a target sales period.',
    requiredPermission: 'reports:read',
    requiresApproval: false,
    inputSchema: z.object({
      periodLabel: z.string().nullable().optional(),
      month: z.number().int().min(1).max(12).nullable().optional(),
      year: z.number().int().min(2020).max(2035).nullable().optional(),
    }),
    async handler(params) {
      const startDate = !params.periodLabel && !params.month ? '2026-01-01T00:00:00Z' : undefined;
      const endDate = !params.periodLabel && !params.month ? '2026-12-31T23:59:59Z' : undefined;
      const sales = await getSalesData({
        periodLabel: params.periodLabel || (startDate ? 'Full Year 2026' : undefined),
        month: params.month || undefined,
        year: params.year || undefined,
        startDate,
        endDate,
      });
      return {
        resultType: 'SalesDataSnapshot',
        periodLabel: sales.window.periodLabel,
        count: sales.transactions.length,
        transactions: sales.transactions,
      };
    },
    async verify(output) {
      return {
        verified: Array.isArray(output?.transactions),
        details: `Verified ${output?.count ?? 0} transaction record(s) fetched for ${output?.periodLabel}.`,
      };
    },
  },

  calculateRevenue: {
    name: 'calculateRevenue',
    description: 'Compute revenue, category breakdown, and highest-revenue products.',
    requiredPermission: 'reports:read',
    requiresApproval: false,
    inputSchema: z.object({
      periodLabel: z.string().nullable().optional(),
      month: z.number().int().min(1).max(12).nullable().optional(),
      year: z.number().int().min(2020).max(2035).nullable().optional(),
      metricFocus: z.string().nullable().optional(),
    }),
    async handler(params, context) {
      const priorStepResult = context.sharedState?.lastSalesSnapshot;
      let transactions = priorStepResult?.transactions;
      let periodLabel = priorStepResult?.periodLabel || params.periodLabel || 'All Recorded 2026 Periods';

      if (!transactions) {
        const hasPeriod = Boolean(params.periodLabel || (params.month && params.year));
        const sales = await getSalesData({
          periodLabel: hasPeriod ? params.periodLabel : 'Full Year 2026',
          month: params.month || undefined,
          year: params.year || undefined,
          startDate: hasPeriod ? undefined : '2026-01-01T00:00:00Z',
          endDate: hasPeriod ? undefined : '2026-12-31T23:59:59Z',
        });
        transactions = sales.transactions;
        periodLabel = sales.window.periodLabel;
      }

      const analytics = calculateRevenue({ transactions, periodLabel });
      return {
        resultType: 'AnalyticsResult',
        metricFocus: params.metricFocus || 'revenue_summary',
        ...analytics,
      };
    },
    async verify(output) {
      return {
        verified: typeof output?.metrics?.totalRevenue === 'number',
        details: `Verified revenue calculation ($${(output?.metrics?.totalRevenue || 0).toLocaleString()} across ${output?.metrics?.completedOrders || 0} completed orders).`,
      };
    },
  },

  generateReport: {
    name: 'generateReport',
    description: 'Generate and persist a full sales analytics report in MongoDB.',
    requiredPermission: 'reports:generate',
    requiresApproval: false,
    inputSchema: z.object({
      periodLabel: z.string().nullable().optional(),
      month: z.number().int().min(1).max(12).nullable().optional(),
      year: z.number().int().min(2020).max(2035).nullable().optional(),
      title: z.string().nullable().optional(),
    }),
    async handler(params, context) {
      const saved = await generateReport({
        userId: context.user._id,
        periodLabel: params.periodLabel || undefined,
        month: params.month || undefined,
        year: params.year || undefined,
        title: params.title || undefined,
        workflowId: context.workflow._id,
        idempotencyKey: context.stepIdempotencyKey,
      });
      context.sharedState.generatedReportId = saved.report.reportId;
      return {
        resultType: 'SalesReportResult',
        alreadyExisted: saved.alreadyExisted,
        report: saved.report,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.report?.reportId),
        details: `Verified report ${output?.report?.reportId} saved with $${(output?.report?.metrics?.totalRevenue || 0).toLocaleString()} total revenue.`,
      };
    },
  },

  exportReport: {
    name: 'exportReport',
    description: 'Export a generated or latest sales report as a downloadable CSV payload.',
    requiredPermission: 'reports:export',
    requiresApproval: false,
    inputSchema: z.object({
      reportId: z.string().nullable().optional(),
    }),
    async handler(params, context) {
      const targetReportId = params.reportId || context.sharedState?.generatedReportId || null;
      const exported = await exportReportCsv({
        user: context.user,
        reportId: targetReportId,
      });
      return {
        resultType: 'SalesReportResult',
        exported: true,
        filename: exported.filename,
        csvContent: exported.csvContent,
        report: exported.report,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.csvContent && output?.filename),
        details: `Verified CSV export payload (${output?.filename}) generated from report ${output?.report?.reportId}.`,
      };
    },
  },

  getActionHistory: {
    name: 'getActionHistory',
    description: 'Retrieve user-scoped activity, workflow, comparison, or report history.',
    requiredPermission: 'history:read_own',
    requiresApproval: false,
    inputSchema: z.object({
      historyType: z
        .enum(['comparisons', 'investigations', 'reports', 'activities', 'workflows'])
        .nullable()
        .optional()
        .default('activities'),
      limit: z.number().int().min(1).max(50).optional().default(15),
    }),
    async handler(params, context) {
      const type = params.historyType || 'activities';
      const userFilter = context.user.role === 'ADMIN' ? {} : { userId: context.user._id };

      if (type === 'comparisons') {
        const comparisons = await listComparisons({ user: context.user, limit: params.limit });
        return { resultType: 'HistoryResult', historyType: 'comparisons', items: comparisons };
      }
      if (type === 'investigations') {
        const investigations = await listInvestigations({ user: context.user, limit: params.limit });
        return { resultType: 'HistoryResult', historyType: 'investigations', items: investigations };
      }
      if (type === 'reports') {
        const reports = await listReports({ user: context.user, limit: params.limit });
        return { resultType: 'HistoryResult', historyType: 'reports', items: reports };
      }
      if (type === 'workflows') {
        const workflows = await Workflow.find(userFilter).sort({ createdAt: -1 }).limit(params.limit).lean();
        return { resultType: 'HistoryResult', historyType: 'workflows', items: workflows };
      }

      const logs = await ActionLog.find(userFilter).sort({ createdAt: -1 }).limit(params.limit).lean();
      return { resultType: 'HistoryResult', historyType: 'activities', items: logs };
    },
    async verify(output) {
      return {
        verified: Array.isArray(output?.items),
        details: `Verified ${output?.items?.length || 0} user-scoped ${output?.historyType} record(s).`,
      };
    },
  },

  deleteReport: {
    name: 'deleteReport',
    description: 'Destructive operation: delete specific or all sales reports (ADMIN + approval required).',
    requiredPermission: 'reports:delete',
    requiresApproval: true,
    inputSchema: z.object({
      reportId: z.string().nullable().optional(),
      deleteAll: z.boolean().optional().default(false),
    }),
    async handler(params, context) {
      const result = await deleteReports({
        user: context.user,
        reportId: params.reportId || null,
        deleteAll: Boolean(params.deleteAll),
      });
      return {
        resultType: 'ReportDeletionResult',
        ...result,
      };
    },
    async verify(output) {
      return {
        verified: Boolean(output?.verified),
        details: `Verified deletion of ${output?.deletedCount ?? 0} report record(s).`,
      };
    },
  },
};

export function getRegisteredTool(toolName) {
  const tool = TOOL_REGISTRY[toolName];
  if (!tool) {
    throw new AppError(
      `Security block: tool "${toolName}" is not in the WebIntentOS allowlisted Tool Registry.`,
      403,
      { code: 'DISALLOWED_TOOL' }
    );
  }
  return tool;
}

export function listAllowedToolNames() {
  return Object.keys(TOOL_REGISTRY);
}
