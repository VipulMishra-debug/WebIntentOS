import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateReportSchema } from '../validators/businessValidators.js';
import {
  listReports,
  getReportById,
  generateReport,
  exportReportCsv,
  deleteReports,
} from '../services/reportService.js';
import { recordActionLog } from '../services/auditService.js';

export const getReports = asyncHandler(async (req, res) => {
  const reports = await listReports({
    user: req.user,
    limit: Number(req.query.limit) || 30,
  });
  res.status(200).json({
    success: true,
    count: reports.length,
    reports,
  });
});

export const getReportDetails = asyncHandler(async (req, res) => {
  const report = await getReportById({
    user: req.user,
    reportId: req.params.id,
  });
  res.status(200).json({
    success: true,
    report,
  });
});

export const generateReportHandler = asyncHandler(async (req, res) => {
  const parsed = generateReportSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('Invalid report generation parameters.', 400, {
      code: 'VALIDATION_ERROR',
      details: parsed.error.issues,
    });
  }

  const idempotencyKey = req.headers['x-idempotency-key'] || null;
  const result = await generateReport({
    userId: req.user._id,
    ...parsed.data,
    idempotencyKey,
  });

  await recordActionLog({
    user: req.user,
    toolName: 'generateReport',
    action: 'GENERATE_REPORT',
    parameters: { periodLabel: result.report.periodLabel },
    outcome: 'SUCCESS',
    verificationStatus: result.verified ? 'VERIFIED' : 'FAILED',
    ipAddress: req.ip,
    details: `Generated report ${result.report.reportId} (${result.report.periodLabel}).`,
  });

  res.status(result.alreadyExisted ? 200 : 201).json({
    success: true,
    alreadyExisted: result.alreadyExisted,
    verified: result.verified,
    report: result.report,
  });
});

export const exportReportHandler = asyncHandler(async (req, res) => {
  const { report, filename, csvContent } = await exportReportCsv({
    user: req.user,
    reportId: req.params.id,
  });

  await recordActionLog({
    user: req.user,
    toolName: 'exportReport',
    action: 'EXPORT_CSV',
    parameters: { reportId: report.reportId },
    outcome: 'SUCCESS',
    verificationStatus: 'VERIFIED',
    ipAddress: req.ip,
    details: `Exported CSV for report ${report.reportId} (${filename}).`,
  });

  if (req.query.format === 'json') {
    return res.status(200).json({
      success: true,
      filename,
      csvContent,
      reportId: report.reportId,
    });
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csvContent);
});

export const deleteReportHandler = asyncHandler(async (req, res) => {
  const result = await deleteReports({
    user: req.user,
    reportId: req.params.id,
    deleteAll: req.params.id === 'all',
  });

  await recordActionLog({
    user: req.user,
    toolName: 'deleteReport',
    action: 'DELETE_REPORT',
    parameters: { reportId: req.params.id },
    outcome: 'SUCCESS',
    verificationStatus: result.verified ? 'VERIFIED' : 'FAILED',
    ipAddress: req.ip,
    details: `Deleted ${result.deletedCount} report(s).`,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
});
