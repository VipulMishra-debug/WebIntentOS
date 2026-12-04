import mongoose from 'mongoose';

export const WORKFLOW_STATUSES = [
  'PLANNED',
  'NEEDS_CLARIFICATION',
  'AWAITING_APPROVAL',
  'EXECUTING',
  'COMPLETED',
  'FAILED',
  'BLOCKED',
  'REJECTED',
];

const workflowSchema = new mongoose.Schema(
  {
    workflowId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userRole: {
      type: String,
      required: true,
    },
    originalCommand: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    interpreterSource: {
      type: String,
      enum: ['gemini_ai', 'local_semantic_parser'],
      default: 'local_semantic_parser',
    },
    intent: {
      type: String,
      required: true,
      index: true,
    },
    confidence: {
      type: Number,
      default: 0.9,
      min: 0,
      max: 1,
    },
    entities: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    constraints: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    missingInformation: {
      type: [String],
      default: [],
    },
    clarificationQuestions: {
      type: [String],
      default: [],
    },
    explanation: {
      type: String,
      default: '',
    },
    toolsSelected: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: WORKFLOW_STATUSES,
      default: 'PLANNED',
      index: true,
    },
    permissionStatus: {
      type: String,
      enum: ['PENDING', 'GRANTED', 'DENIED'],
      default: 'PENDING',
    },
    permissionReason: {
      type: String,
      default: '',
    },
    approval: {
      required: { type: Boolean, default: false },
      status: {
        type: String,
        enum: ['NOT_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED'],
        default: 'NOT_REQUIRED',
      },
      actionHash: { type: String, default: null },
      proposedAction: { type: String, default: null },
      proposedParams: { type: mongoose.Schema.Types.Mixed, default: null },
      reason: { type: String, default: null },
      approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      approvedAt: { type: Date, default: null },
      rejectedAt: { type: Date, default: null },
      rejectionReason: { type: String, default: null },
    },
    verificationStatus: {
      type: String,
      enum: ['PENDING', 'VERIFIED', 'FAILED', 'NOT_APPLICABLE'],
      default: 'PENDING',
    },
    verificationDetails: {
      type: String,
      default: '',
    },
    resultType: {
      type: String,
      default: null,
    },
    resultPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    error: {
      code: { type: String, default: null },
      message: { type: String, default: null },
      failedStepId: { type: String, default: null },
      recoverable: { type: Boolean, default: false },
    },
    idempotencyKey: {
      type: String,
      default: null,
      index: true,
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

workflowSchema.index({ userId: 1, createdAt: -1 });
workflowSchema.index({ status: 1, createdAt: -1 });

const Workflow = mongoose.model('Workflow', workflowSchema);
export default Workflow;
