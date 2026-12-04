import Transaction from '../models/Transaction.js';
import Report from '../models/Report.js';
import { AppError } from '../utils/AppError.js';
import { escapeCsvCell } from '../utils/sanitize.js';
import { generatePublicId } from '../utils/ids.js';

const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

export function resolveReportWindow({ periodLabel, month, year, startDate, endDate } = {}) {
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      throw new AppError('Invalid startDate or endDate provided for report.', 400, {
        code: 'INVALID_DATE_RANGE',
      });
    }
    return {
      startDate: start,
      endDate: end,
      periodLabel: periodLabel || `${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`,
    };
  }

  let resolvedMonth = month;
  let resolvedYear = year;

  if ((!resolvedMonth || !resolvedYear) && periodLabel) {
    const lower = periodLabel.toLowerCase();
    const matchedMonthIdx = MONTH_NAMES.findIndex((m) => lower.includes(m));
    const matchedYear = lower.match(/\b(20\d{2})\b/);
    if (matchedMonthIdx !== -1) {
      resolvedMonth = matchedMonthIdx + 1;
    }
    if (matchedYear) {
      resolvedYear = Number(matchedYear[1]);
    }
  }

  if (!resolvedMonth) resolvedMonth = 11; // Default November
  if (!resolvedYear) resolvedYear = 2026;

  const start = new Date(Date.UTC(resolvedYear, resolvedMonth - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(resolvedYear, resolvedMonth, 0, 23, 59, 59, 999));
  const monthCapitalized =
    MONTH_NAMES[resolvedMonth - 1].charAt(0).toUpperCase() + MONTH_NAMES[resolvedMonth - 1].slice(1);

  return {
    startDate: start,
    endDate: end,
    periodLabel: periodLabel && periodLabel.trim() ? periodLabel.trim() : `${monthCapitalized} ${resolvedYear}`,
  };
}

export async function getSalesData({ periodLabel, month, year, startDate, endDate, category } = {}) {
  const window = resolveReportWindow({ periodLabel, month, year, startDate, endDate });
  const filter = {
    transactionDate: { $gte: window.startDate, $lte: window.endDate },
  };
  if (category && category !== 'ALL') {
    filter.category = category;
  }

  const transactions = await Transaction.find(filter).sort({ transactionDate: 1 }).lean();
  return {
    window,
    transactions,
  };
}

export function calculateRevenue({ transactions, periodLabel = 'Custom Period' }) {
  const completed = transactions.filter((t) => t.status === 'COMPLETED');
  const failed = transactions.filter((t) => t.status === 'FAILED');
  const refunded = transactions.filter((t) => t.status === 'REFUNDED');

  const totalRevenue = completed.reduce((sum, t) => sum + t.amount, 0);
  const averageOrderValue = completed.length ? Math.round(totalRevenue / completed.length) : 0;

  const categoryMap = new Map();
  const productMap = new Map();
  const dailyMap = new Map();

  for (const txn of completed) {
    // Category breakdown
    const cat = categoryMap.get(txn.category) || {
      category: txn.category,
      revenue: 0,
      orders: 0,
      units: 0,
    };
    cat.revenue += txn.amount;
    cat.orders += 1;
    cat.units += txn.quantity;
    categoryMap.set(txn.category, cat);

    // Product breakdown
    const prod = productMap.get(txn.productId) || {
      productId: txn.productId,
      name: txn.productName,
      category: txn.category,
      revenue: 0,
      units: 0,
      orders: 0,
    };
    prod.revenue += txn.amount;
    prod.units += txn.quantity;
    prod.orders += 1;
    productMap.set(txn.productId, prod);

    // Daily revenue
    const dateKey = new Date(txn.transactionDate).toISOString().slice(0, 10);
    const day = dailyMap.get(dateKey) || { date: dateKey, revenue: 0, orders: 0 };
    day.revenue += txn.amount;
    day.orders += 1;
    dailyMap.set(dateKey, day);
  }

  const categoryBreakdown = Array.from(categoryMap.values()).sort((a, b) => b.revenue - a.revenue);
  const productBreakdown = Array.from(productMap.values()).sort((a, b) => b.revenue - a.revenue);
  const dailyRevenue = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const topProduct = productBreakdown[0] || null;

  return {
    periodLabel,
    metrics: {
      totalRevenue,
      totalOrders: transactions.length,
      completedOrders: completed.length,
      failedOrders: failed.length,
      refundedOrders: refunded.length,
      averageOrderValue,
      topProductId: topProduct?.productId || null,
      topProductName: topProduct?.name || null,
      topProductRevenue: topProduct?.revenue || 0,
    },
    categoryBreakdown,
    productBreakdown,
    dailyRevenue,
  };
}

export async function generateReport({
  userId,
  periodLabel,
  month,
  year,
  startDate,
  endDate,
  title,
  reportType = 'MONTHLY_SALES',
  workflowId = null,
  idempotencyKey = null,
}) {
  if (idempotencyKey) {
    const existing = await Report.findOne({ userId, idempotencyKey }).lean();
    if (existing) {
      return { report: existing, alreadyExisted: true, verified: true };
    }
  }

  const { window, transactions } = await getSalesData({ periodLabel, month, year, startDate, endDate });
  if (transactions.length === 0) {
    throw new AppError(
      `No sales or transaction records found for period "${window.periodLabel}".`,
      404,
      {
        code: 'EMPTY_SALES_PERIOD',
        details: { periodLabel: window.periodLabel, startDate: window.startDate, endDate: window.endDate },
      }
    );
  }

  const analytics = calculateRevenue({ transactions, periodLabel: window.periodLabel });
  const reportId = generatePublicId('RPT');

  const created = await Report.create({
    reportId,
    title: title || `${window.periodLabel} Enterprise Sales Report`,
    reportType,
    periodLabel: window.periodLabel,
    startDate: window.startDate,
    endDate: window.endDate,
    metrics: analytics.metrics,
    categoryBreakdown: analytics.categoryBreakdown,
    productBreakdown: analytics.productBreakdown,
    dailyRevenue: analytics.dailyRevenue,
    workflowId,
    userId,
    idempotencyKey: idempotencyKey || null,
  });

  // State verification: verify report exists in MongoDB with calculated metrics
  const verifiedDoc = await Report.findById(created._id).lean();
  const verified =
    Boolean(verifiedDoc) &&
    verifiedDoc.reportId === reportId &&
    verifiedDoc.metrics?.totalRevenue === analytics.metrics.totalRevenue;

  if (!verified) {
    throw new AppError('Report state verification failed after database write.', 500, {
      code: 'STATE_VERIFICATION_FAILED',
    });
  }

  return { report: verifiedDoc, alreadyExisted: false, verified };
}

export async function listReports({ user, limit = 30 }) {
  // VIEWER and ANALYST can view their own reports plus baseline reference reports; ADMIN sees all
  const filter =
    user.role === 'ADMIN'
      ? {}
      : {
          $or: [{ userId: user._id }, { reportId: /^RPT-OCT2026-BASELINE$/ }],
        };
  return Report.find(filter).sort({ createdAt: -1 }).limit(Math.min(limit, 100)).lean();
}

export async function getReportById({ user, reportId }) {
  const report = await Report.findOne({ reportId }).lean();
  if (!report) {
    throw new AppError(`Report ${reportId} was not found.`, 404, {
      code: 'REPORT_NOT_FOUND',
    });
  }
  const isBaseline = report.reportId === 'RPT-OCT2026-BASELINE';
  if (user.role !== 'ADMIN' && !isBaseline && report.userId.toString() !== user._id.toString()) {
    throw new AppError('You do not have access to this scoped report.', 403, {
      code: 'REPORT_FORBIDDEN',
    });
  }
  return report;
}

export async function exportReportCsv({ user, reportId }) {
  let report;
  if (reportId) {
    report = await Report.findOne({ reportId });
  } else {
    // Export user's latest report (or baseline if none created yet)
    report =
      (await Report.findOne({ userId: user._id }).sort({ createdAt: -1 })) ||
      (await Report.findOne({}).sort({ createdAt: -1 }));
  }

  if (!report) {
    throw new AppError('No report available to export. Generate a sales report first.', 404, {
      code: 'REPORT_NOT_FOUND',
    });
  }

  const isBaseline = report.reportId === 'RPT-OCT2026-BASELINE';
  if (user.role !== 'ADMIN' && !isBaseline && report.userId.toString() !== user._id.toString()) {
    throw new AppError('Access denied for exporting this report.', 403, {
      code: 'REPORT_FORBIDDEN',
    });
  }

  report.exportCount = (report.exportCount || 0) + 1;
  report.lastExportedAt = new Date();
  await report.save();

  const lines = [];
  lines.push(['Report ID', 'Title', 'Period', 'Total Revenue (USD)', 'Completed Orders', 'Failed Orders', 'Average Order Value (USD)', 'Top Product'].map(escapeCsvCell).join(','));
  lines.push(
    [
      report.reportId,
      report.title,
      report.periodLabel,
      report.metrics.totalRevenue,
      report.metrics.completedOrders,
      report.metrics.failedOrders,
      report.metrics.averageOrderValue,
      `${report.metrics.topProductId || 'N/A'} - ${report.metrics.topProductName || 'N/A'}`,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  lines.push('');
  lines.push(['Section', 'Identifier', 'Name / Category', 'Revenue (USD)', 'Orders', 'Units Sold'].map(escapeCsvCell).join(','));

  for (const cat of report.categoryBreakdown || []) {
    lines.push(['CATEGORY', cat.category, cat.category, cat.revenue, cat.orders, cat.units].map(escapeCsvCell).join(','));
  }

  for (const prod of report.productBreakdown || []) {
    lines.push(['PRODUCT', prod.productId, prod.name, prod.revenue, prod.orders, prod.units].map(escapeCsvCell).join(','));
  }

  const csvContent = lines.join('\r\n');
  const filename = `${report.reportId.toLowerCase()}-${report.periodLabel.toLowerCase().replace(/\s+/g, '-')}.csv`;

  return {
    report: report.toObject(),
    filename,
    csvContent,
  };
}

export async function deleteReports({ user, reportId = null, deleteAll = false }) {
  if (user.role !== 'ADMIN') {
    throw new AppError('Only ADMIN role may delete reports.', 403, {
      code: 'PERMISSION_DENIED',
    });
  }

  if (deleteAll) {
    const result = await Report.deleteMany({});
    return { deletedCount: result.deletedCount, verified: true };
  }

  if (!reportId) {
    throw new AppError('Specify a reportId or deleteAll=true.', 400, {
      code: 'INVALID_DELETE_PARAMS',
    });
  }

  const deleted = await Report.findOneAndDelete({ reportId });
  if (!deleted) {
    throw new AppError(`Report ${reportId} was not found.`, 404, {
      code: 'REPORT_NOT_FOUND',
    });
  }

  const check = await Report.findOne({ reportId });
  return { deletedCount: 1, reportId, verified: !check };
}
