import Workflow from '../models/Workflow.js';
import WorkflowStep from '../models/WorkflowStep.js';
import { getRegisteredTool } from './toolRegistry.js';
import { hasPermission } from '../middleware/rbacMiddleware.js';
import { generatePublicId, generateActionHash } from '../utils/ids.js';

/**
 * Maps a validated AI intent into ordered, explainable workflow steps
 * backed strictly by allowlisted backend tools.
 */
export function buildPlanSteps(parsedIntent) {
  const { intent, entities = {}, constraints = {} } = parsedIntent;

  if (parsedIntent.needsClarification) {
    return [];
  }

  switch (intent) {
    case 'compare_products':
    case 'save_comparison': {
      const shouldSave = intent === 'save_comparison' || Boolean(constraints.saveResult);
      const steps = [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: `Retrieve and compare ${entities.productIds.join(', ')} from MongoDB`,
          toolName: 'compareProducts',
          parameters: {
            productIds: entities.productIds,
            criteria: constraints.criteria?.length ? constraints.criteria : ['price', 'ram', 'processor', 'storage', 'rating'],
          },
        },
      ];
      if (shouldSave) {
        steps.push({
          stepId: 'STEP-2',
          order: 2,
          actionName: 'Persist comparison record and verify database state',
          toolName: 'saveComparison',
          parameters: {
            productIds: entities.productIds,
            criteria: constraints.criteria?.length ? constraints.criteria : ['price', 'ram', 'processor', 'storage', 'rating'],
            title: `AI Comparison: ${entities.productIds.join(' vs ')}`,
          },
        });
      }
      return steps;
    }

    case 'search_products':
      return [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: 'Search enterprise product catalog with validated filters',
          toolName: 'searchProducts',
          parameters: {
            query: entities.searchQuery || null,
            category: entities.category || null,
            maxPrice: constraints.maxPrice ?? null,
            minRamGb: constraints.minRamGb ?? null,
            limit: 20,
          },
        },
      ];

    case 'investigate_payment':
    case 'create_investigation':
      return [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: `Fetch transaction ${entities.transactionId} and diagnose failure reason`,
          toolName: 'investigatePayment',
          parameters: {
            transactionId: entities.transactionId,
          },
        },
        {
          stepId: 'STEP-2',
          order: 2,
          actionName: 'Save payment investigation audit record and verify persistence',
          toolName: 'createInvestigation',
          parameters: {
            transactionId: entities.transactionId,
          },
        },
      ];

    case 'generate_sales_report': {
      const steps = [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: `Fetch transaction records for ${entities.periodLabel || 'target period'}`,
          toolName: 'getSalesData',
          parameters: {
            periodLabel: entities.periodLabel || null,
            month: entities.month || null,
            year: entities.year || null,
          },
        },
        {
          stepId: 'STEP-2',
          order: 2,
          actionName: 'Calculate revenue, product breakdown, and save sales report',
          toolName: 'generateReport',
          parameters: {
            periodLabel: entities.periodLabel || null,
            month: entities.month || null,
            year: entities.year || null,
          },
        },
      ];
      if (constraints.exportCsv) {
        steps.push({
          stepId: 'STEP-3',
          order: 3,
          actionName: 'Generate downloadable CSV export from verified sales report',
          toolName: 'exportReport',
          parameters: {
            reportId: null,
          },
        });
      }
      return steps;
    }

    case 'export_report':
      return [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: 'Export latest or specified sales report to CSV',
          toolName: 'exportReport',
          parameters: {
            reportId: entities.reportId || null,
          },
        },
      ];

    case 'show_analytics':
      return [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: 'Fetch completed sales transactions from MongoDB',
          toolName: 'getSalesData',
          parameters: {
            periodLabel: entities.periodLabel || null,
            month: entities.month || null,
            year: entities.year || null,
          },
        },
        {
          stepId: 'STEP-2',
          order: 2,
          actionName: 'Compute revenue metrics and rank highest-revenue products',
          toolName: 'calculateRevenue',
          parameters: {
            periodLabel: entities.periodLabel || null,
            month: entities.month || null,
            year: entities.year || null,
            metricFocus: entities.metricFocus || 'highest_revenue',
          },
        },
      ];

    case 'search_history':
      return [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: `Retrieve user-scoped ${entities.historyType || 'activities'} history`,
          toolName: 'getActionHistory',
          parameters: {
            historyType: entities.historyType || 'activities',
            limit: 15,
          },
        },
      ];

    case 'delete_reports':
      return [
        {
          stepId: 'STEP-1',
          order: 1,
          actionName: constraints.deleteAll
            ? 'Delete all stored sales reports'
            : `Delete report ${entities.reportId}`,
          toolName: 'deleteReport',
          parameters: {
            reportId: entities.reportId || null,
            deleteAll: Boolean(constraints.deleteAll),
          },
        },
      ];

    default:
      return [];
  }
}

/**
 * Evaluates RBAC permissions & approval requirements for every step in a plan
 * and persists the Workflow + WorkflowStep documents to MongoDB.
 */
export async function createPlannedWorkflow({
  user,
  command,
  parsedIntent,
  interpreterSource,
  idempotencyKey = null,
  requireExplicitApproval = false,
}) {
  const stepsBlueprint = buildPlanSteps(parsedIntent);
  const toolsSelected = stepsBlueprint.map((s) => s.toolName);

  // Permission Engine pre-check
  let permissionStatus = 'GRANTED';
  let permissionReason = `All selected tools authorized for role ${user.role}.`;
  let deniedTool = null;
  let requiredPermission = null;

  for (const step of stepsBlueprint) {
    const tool = getRegisteredTool(step.toolName);
    if (!hasPermission(user.role, tool.requiredPermission)) {
      permissionStatus = 'DENIED';
      deniedTool = tool.name;
      requiredPermission = tool.requiredPermission;
      permissionReason = `Role ${user.role} lacks "${tool.requiredPermission}" permission required by tool "${tool.name}".`;
      break;
    }
  }

  // Approval Gate evaluation
  const anyToolRequiresApproval = stepsBlueprint.some((s) => getRegisteredTool(s.toolName).requiresApproval);
  const needsApproval =
    permissionStatus === 'GRANTED' &&
    !parsedIntent.needsClarification &&
    (anyToolRequiresApproval || parsedIntent.requiresApproval || requireExplicitApproval) &&
    stepsBlueprint.length > 0;

  let initialStatus = 'PLANNED';
  if (parsedIntent.needsClarification) {
    initialStatus = 'NEEDS_CLARIFICATION';
  } else if (permissionStatus === 'DENIED') {
    initialStatus = 'BLOCKED';
  } else if (needsApproval) {
    initialStatus = 'AWAITING_APPROVAL';
  }

  const approvalStep = needsApproval
    ? stepsBlueprint.find((s) => getRegisteredTool(s.toolName).requiresApproval) || stepsBlueprint[stepsBlueprint.length - 1]
    : null;

  const workflowId = generatePublicId('WF');

  const workflow = await Workflow.create({
    workflowId,
    userId: user._id,
    userRole: user.role,
    originalCommand: command,
    interpreterSource,
    intent: parsedIntent.intent,
    confidence: parsedIntent.confidence,
    entities: parsedIntent.entities,
    constraints: parsedIntent.constraints,
    missingInformation: parsedIntent.missingInformation || [],
    clarificationQuestions: parsedIntent.clarificationQuestions || [],
    explanation: parsedIntent.explanation || '',
    toolsSelected,
    status: initialStatus,
    permissionStatus,
    permissionReason,
    approval: needsApproval
      ? {
          required: true,
          status: 'PENDING',
          proposedAction: approvalStep.toolName,
          proposedParams: approvalStep.parameters,
          actionHash: generateActionHash(approvalStep.toolName, approvalStep.parameters),
          reason: anyToolRequiresApproval
            ? `Destructive action (${approvalStep.toolName}) requires explicit human approval.`
            : 'Explicit human-in-the-loop approval requested prior to execution.',
        }
      : {
          required: false,
          status: 'NOT_REQUIRED',
        },
    verificationStatus: parsedIntent.needsClarification ? 'NOT_APPLICABLE' : 'PENDING',
    idempotencyKey,
    error:
      permissionStatus === 'DENIED'
        ? {
            code: 'PERMISSION_DENIED',
            message: permissionReason,
            recoverable: false,
          }
        : undefined,
  });

  const stepDocs = await Promise.all(
    stepsBlueprint.map((s) =>
      WorkflowStep.create({
        workflowId: workflow._id,
        workflowPublicId: workflow.workflowId,
        stepId: s.stepId,
        order: s.order,
        actionName: s.actionName,
        toolName: s.toolName,
        parameters: s.parameters,
        status: permissionStatus === 'DENIED' ? 'BLOCKED' : 'PENDING',
      })
    )
  );

  return {
    workflow,
    steps: stepDocs,
    deniedInfo: deniedTool ? { deniedTool, requiredPermission } : null,
  };
}
